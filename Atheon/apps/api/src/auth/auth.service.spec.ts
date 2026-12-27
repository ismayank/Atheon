import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { createHash } from 'node:crypto';
import type { PrismaService } from '../prisma/prisma.service.js';
import { AuthService } from './auth.service.js';
import { SmtpMailService } from './smtp-mail.service.js';
import { Prisma } from '../generated/prisma/client.js';
import nodemailer from 'nodemailer';

const { send } = vi.hoisted(() => ({ send: vi.fn() }));
vi.mock('nodemailer', () => ({
  default: { createTransport: vi.fn(() => ({ sendMail: send })) },
}));

const smtpConfig = {
  SMTP_HOST: 'smtp.example.test',
  SMTP_PORT: '465',
  SMTP_SECURE: 'true',
  SMTP_USER: 'test@example.test',
  SMTP_APP_PASSWORD: 'fixture',
  AUTH_EMAIL_FROM: 'test@example.test',
};

describe('SMTP configuration', () => {
  it('configures implicit TLS and SMTP authentication', () => {
    new SmtpMailService(new ConfigService(smtpConfig));
    expect(nodemailer.createTransport).toHaveBeenCalledWith(
      expect.objectContaining({
        host: smtpConfig.SMTP_HOST,
        port: 465,
        secure: true,
        auth: {
          user: smtpConfig.SMTP_USER,
          pass: smtpConfig.SMTP_APP_PASSWORD,
        },
      }),
    );
  });

  it.each([
    { SMTP_PORT: 'not-a-port' },
    { SMTP_SECURE: 'false' },
    { SMTP_APP_PASSWORD: ' ' },
    { AUTH_EMAIL_FROM: 'invalid' },
  ])('rejects invalid mail configuration before sending', (override) => {
    expect(
      () =>
        new SmtpMailService(new ConfigService({ ...smtpConfig, ...override })),
    ).toThrow();
  });
});

describe('email OTP', () => {
  const email = 'member@example.test';
  const user = { id: 'member', email, displayName: null, avatarUrl: null };
  const challenges = {
    findFirst: vi.fn(),
    create: vi.fn(),
    updateMany: vi.fn(),
    update: vi.fn(),
  };
  const users = { findUnique: vi.fn(), create: vi.fn(), update: vi.fn() };
  const sessions = { create: vi.fn() };
  const tx = {
    authOtpChallenge: challenges,
    user: users,
    authSession: sessions,
  };
  const transact = vi.fn((callback: (db: typeof tx) => unknown) =>
    callback(tx),
  );
  const jwt = new JwtService();
  const signAsync = vi.spyOn(jwt, 'signAsync');
  const service = new AuthService(
    { ...tx, $transaction: transact } as unknown as PrismaService,
    new ConfigService({
      AUTH_OTP_SECRET: 'unit-test-only',
    }),
    jwt,
    new SmtpMailService(new ConfigService(smtpConfig)),
  );

  beforeEach(() => {
    vi.clearAllMocks();
    send.mockResolvedValue({ accepted: [email] });
    challenges.findFirst.mockResolvedValue(null);
    challenges.create.mockImplementation(({ data }) => ({
      id: 'challenge',
      ...data,
    }));
    challenges.updateMany.mockResolvedValue({ count: 1 });
    users.create.mockResolvedValue(user);
    users.update.mockResolvedValue(user);
    signAsync.mockResolvedValue('issued-access-token');
  });

  async function issue(purpose: 'LOGIN' | 'SIGNUP') {
    users.findUnique.mockResolvedValue(
      purpose === 'LOGIN' ? { ...user, isActive: true } : null,
    );
    await service.requestOtp({ email: ` ${email.toUpperCase()} `, purpose });
    expect(send).toHaveBeenCalledWith(
      expect.objectContaining({
        to: email,
        from: { name: 'Atheon', address: 'test@example.test' },
      }),
    );
    const otp = String(send.mock.calls[0][0].text).match(/\b\d{6}\b/)![0];
    expect(send.mock.calls[0][0].html).toContain(otp);
    const data = challenges.create.mock.calls[0][0].data;
    const challenge = { id: 'challenge', ...data, attempts: 0, maxAttempts: 5 };
    challenges.findFirst.mockResolvedValue(challenge);
    return { otp, challenge };
  }

  const closed = new Prisma.PrismaClientKnownRequestError('Connection closed', {
    code: 'P1017',
    clientVersion: 'test',
  });

  it('directs an unregistered email to signup without issuing a login code', async () => {
    users.findUnique.mockResolvedValue(null);
    await expect(service.requestOtp({ email, purpose: 'LOGIN' })).rejects.toMatchObject({
      status: 404,
      message: expect.stringContaining('Create Account'),
    });
    expect(challenges.create).not.toHaveBeenCalled();
    expect(send).not.toHaveBeenCalled();
  });

  it('retries a pre-delivery SMTP timeout with the same OTP challenge', async () => {
    send.mockRejectedValueOnce(
      Object.assign(new Error('Greeting timeout'), {
        code: 'ETIMEDOUT',
        timeoutType: 'GREETING_TIMEOUT',
      }),
    );
    await issue('LOGIN');
    expect(send).toHaveBeenCalledTimes(2);
    expect(send.mock.calls[0]).toEqual(send.mock.calls[1]);
    expect(challenges.create).toHaveBeenCalledOnce();
  });

  it('recovers from a closed initial connection without creating or sending two codes', async () => {
    users.findUnique.mockRejectedValueOnce(closed);
    await issue('LOGIN');
    expect(users.findUnique).toHaveBeenCalledTimes(2);
    expect(challenges.create).toHaveBeenCalledOnce();
    expect(send).toHaveBeenCalledOnce();
  });

  it('reports database unavailability after the second disconnect without sending a code', async () => {
    users.findUnique
      .mockRejectedValueOnce(closed)
      .mockRejectedValueOnce(closed);
    await expect(
      service.requestOtp({ email, purpose: 'LOGIN' }),
    ).rejects.toMatchObject({ status: 503 });
    expect(users.findUnique).toHaveBeenCalledTimes(2);
    expect(challenges.create).not.toHaveBeenCalled();
    expect(send).not.toHaveBeenCalled();
  });

  it.each(['SIGNUP', 'LOGIN'] as const)(
    'verifies the delivered %s code and stores only a session digest',
    async (purpose) => {
      const { otp } = await issue(purpose);
      const result = await service.verifyOtp({ email, purpose, otp });
      expect(result.user).toEqual(user);
      expect(
        purpose === 'SIGNUP' ? users.create : users.update,
      ).toHaveBeenCalledOnce();
      expect(transact).toHaveBeenCalledOnce();
      expect(signAsync).toHaveBeenCalledWith({ sub: user.id, sid: sessions.create.mock.calls[0][0].data.id });
      expect(result.tokens).toMatchObject({
        accessToken: 'issued-access-token',
        tokenType: 'Bearer',
        expiresIn: 900,
      });
      expect(sessions.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          userId: user.id,
          refreshTokenHash: createHash('sha256')
            .update(result.tokens.refreshToken)
            .digest('hex'),
        }),
      });
      expect(challenges.updateMany).toHaveBeenCalledWith({
        where: expect.objectContaining({ id: 'challenge', consumedAt: null }),
        data: { consumedAt: expect.any(Date) },
      });
    },
  );

  it('rejects a signup OTP if Google signup already claimed the address', async () => {
    const { otp } = await issue('SIGNUP');
    users.create.mockRejectedValueOnce(new Prisma.PrismaClientKnownRequestError(
      'fixture', { code: 'P2002', clientVersion: 'test' },
    ));
    await expect(service.verifyOtp({ email, purpose: 'SIGNUP', otp }))
      .rejects.toMatchObject({ status: 400 });
    expect(sessions.create).not.toHaveBeenCalled();
    expect(signAsync).not.toHaveBeenCalled();
  });

  it('rejects a wrong code without issuing a session and counts the attempt', async () => {
    await issue('LOGIN');
    await expect(
      service.verifyOtp({ email, purpose: 'LOGIN', otp: '000000' }),
    ).rejects.toMatchObject({ status: 400 });
    expect(challenges.updateMany).toHaveBeenCalledWith({
      where: expect.objectContaining({
        id: 'challenge',
        attempts: { lt: 5 },
        consumedAt: null,
      }),
      data: { attempts: { increment: 1 } },
    });
    expect(sessions.create).not.toHaveBeenCalled();
  });

  it.each(['expired', 'exhausted', 'already consumed'])(
    'does not exchange an %s challenge for tokens',
    async (state) => {
      const { otp, challenge } = await issue('LOGIN');
      if (state === 'expired') challenge.expiresAt = new Date(0);
      if (state === 'exhausted') challenge.attempts = challenge.maxAttempts;
      if (state === 'already consumed')
        challenges.updateMany.mockResolvedValue({ count: 0 });
      await expect(
        service.verifyOtp({ email, purpose: 'LOGIN', otp }),
      ).rejects.toMatchObject({ status: 400 });
      expect(sessions.create).not.toHaveBeenCalled();
      expect(signAsync).not.toHaveBeenCalled();
    },
  );

  it.each(['EAUTH', 'ECONNECTION', 'NO_RECIPIENT'])(
    'invalidates only the new challenge on %s',
    async (code) => {
      users.findUnique.mockResolvedValue(null);
      if (code === 'NO_RECIPIENT') send.mockResolvedValue({ accepted: [] });
      else
        send.mockRejectedValue(
          Object.assign(new Error('SMTP failure'), { code }),
        );
      await expect(
        service.requestOtp({ email, purpose: 'SIGNUP' }),
      ).rejects.toMatchObject({
        status: 500,
        message: 'Unable to send verification email.',
      });
      expect(challenges.update).toHaveBeenCalledWith({
        where: { id: 'challenge' },
        data: { consumedAt: expect.any(Date) },
      });
      expect(challenges.updateMany).not.toHaveBeenCalled();
      expect(send).toHaveBeenCalledOnce();
    },
  );
});
