import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { GUARDS_METADATA } from '@nestjs/common/constants.js';
import { createHash } from 'node:crypto';
import { Prisma } from '../generated/prisma/client.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { GoogleAuthService } from './google-auth.service.js';
import type { GoogleTokenVerifier } from './google-token-verifier.js';
import { JwtAuthGuard } from './guards/jwt-auth.guard.js';
import type { SmtpMailService } from './smtp-mail.service.js';

describe('Google sign-in and explicit linking', () => {
  const email = 'member@example.test';
  const user = { id: 'member', email, displayName: null, avatarUrl: null };
  const subject = 'provider-id';
  const key = { provider: 'GOOGLE', providerAccountId: subject };
  const tx = {
    user: {
      create: vi.fn(),
      findUnique: vi.fn(),
      updateManyAndReturn: vi.fn(),
    },
    authIdentity: { findUnique: vi.fn(), create: vi.fn() },
    authSession: { create: vi.fn() },
  };
  const transaction = vi.fn((op: (db: typeof tx) => unknown) => op(tx));
  const prisma = {
    ...tx,
    $transaction: transaction,
  } as unknown as PrismaService;
  const auth = new AuthService(
    prisma,
    new ConfigService({ AUTH_OTP_SECRET: 'fixture' }),
    new JwtService({ secret: 'unit-test-only' }),
    {} as SmtpMailService,
  );
  const verify = vi.fn();
  const service = new GoogleAuthService(prisma, auth, {
    verify,
  } as unknown as GoogleTokenVerifier);
  const conflict = new Prisma.PrismaClientKnownRequestError('fixture', {
    code: 'P2002',
    clientVersion: 'test',
  });

  beforeEach(() => {
    vi.clearAllMocks();
    tx.user.create.mockReset().mockResolvedValue(user);
    tx.user.findUnique.mockReset().mockResolvedValue(null);
    tx.user.updateManyAndReturn.mockReset().mockResolvedValue([user]);
    tx.authIdentity.findUnique.mockReset().mockResolvedValue(null);
    verify.mockResolvedValue({ sub: subject, email });
  });

  it('creates a verified user and subject atomically with a normal session', async () => {
    const result = await service.signIn('id-token');
    expect(transaction).toHaveBeenCalledOnce();
    expect(tx.user.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          email,
          emailVerifiedAt: expect.any(Date),
          authIdentities: { create: { ...key, providerEmail: email } },
        }),
      }),
    );
    expect(result.user).toEqual(user);
    expect(result.tokens).toMatchObject({
      expiresIn: 900,
      tokenType: 'Bearer',
    });
    expect(tx.authSession.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        userId: user.id,
        refreshTokenHash: createHash('sha256')
          .update(result.tokens.refreshToken)
          .digest('hex'),
      }),
    });
  });

  it('uses the subject even if the provider email now matches a different account', async () => {
    tx.user.findUnique.mockResolvedValue({ isActive: false });
    tx.authIdentity.findUnique.mockResolvedValue({ userId: 'original' });
    await service.signIn('id-token');
    expect(tx.authIdentity.findUnique).toHaveBeenCalledWith(
      expect.objectContaining({ where: { provider_providerAccountId: key } }),
    );
    expect(tx.user.updateManyAndReturn).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 'original', isActive: true } }),
    );
    expect(tx.user.create).not.toHaveBeenCalled();
  });

  it('requires explicit linking when OTP signup wins the email race', async () => {
    tx.user.create.mockRejectedValueOnce(conflict);
    tx.user.findUnique
      .mockResolvedValueOnce(null)
      .mockResolvedValue({ isActive: true });
    await expect(service.signIn('id-token')).rejects.toMatchObject({
      status: 409,
      response: { code: 'GOOGLE_LINK_REQUIRED' },
    });
    expect(tx.authSession.create).not.toHaveBeenCalled();
    expect(tx.authIdentity.create).not.toHaveBeenCalled();
  });

  it.each([false, true])(
    'refuses inactive accounts (linked: %s)',
    async (linked) => {
      tx.user.findUnique.mockResolvedValue({ isActive: false });
      if (linked)
        tx.authIdentity.findUnique.mockResolvedValue({ userId: user.id });
      tx.user.updateManyAndReturn.mockResolvedValue([]);
      await expect(service.signIn('id-token')).rejects.toMatchObject({
        status: 401,
      });
      expect(tx.authSession.create).not.toHaveBeenCalled();
    },
  );

  it('requires the bearer guard and links only the current user with matching email', async () => {
    expect(
      Reflect.getMetadata(GUARDS_METADATA, AuthController.prototype.linkGoogle),
    ).toContain(JwtAuthGuard);
    tx.user.findUnique.mockResolvedValue({ email, isActive: true });
    await new AuthController(auth, service).linkGoogle(user.id, {
      idToken: 'fixture',
    });
    expect(tx.authIdentity.create).toHaveBeenCalledWith({
      data: { ...key, userId: user.id, providerEmail: email },
    });
    expect(tx.authSession.create).not.toHaveBeenCalled();
  });

  it.each([
    [{ email, isActive: false }, null, null, 401],
    [{ email: 'other@example.test', isActive: true }, null, null, 409],
    [{ email, isActive: true }, { providerAccountId: 'different' }, null, 409],
    [{ email, isActive: true }, null, { userId: 'different' }, 409],
  ] as const)(
    'refuses an ineligible link',
    async (account, owned, claimed, status) => {
      tx.user.findUnique.mockResolvedValue(account);
      tx.authIdentity.findUnique
        .mockResolvedValueOnce(owned)
        .mockResolvedValueOnce(claimed);
      await expect(service.link(user.id, 'fixture')).rejects.toMatchObject({
        status,
      });
      expect(tx.authIdentity.create).not.toHaveBeenCalled();
    },
  );

  it('treats a concurrent identical link as success without replacing anything', async () => {
    tx.user.findUnique.mockResolvedValue({ email, isActive: true });
    tx.authIdentity.create.mockRejectedValueOnce(conflict);
    tx.authIdentity.findUnique
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ providerAccountId: subject });
    await expect(service.link(user.id, 'fixture')).resolves.toEqual({
      message: 'Google account linked.',
    });
    expect(tx.authIdentity.create).toHaveBeenCalledOnce();
  });
});
