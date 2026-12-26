import { ValidationPipe, type INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { createHash, randomBytes } from 'node:crypto';
import request from 'supertest';
import { PrismaService } from '../prisma/prisma.service.js';
import { ProfileController } from '../profile/profile.controller.js';
import { ProfileService } from '../profile/profile.service.js';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { GoogleAuthService } from './google-auth.service.js';

import { SmtpMailService } from './smtp-mail.service.js';

describe('authenticated session routes', () => {
  const user = {
    id: 'member',
    email: 'member@example.test',
    displayName: null,
    avatarUrl: null,
    isActive: true,
  };
  const jwt = new JwtService({
    secret: randomBytes(32),
    signOptions: { expiresIn: '15m' },
  });
  const sessionStore = { findUnique: vi.fn(), updateMany: vi.fn() };
  const users = { findUnique: vi.fn() };
  let app: INestApplication;
  let access: string;

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [AuthController, ProfileController],
      providers: [
        AuthService,
        { provide: GoogleAuthService, useValue: { link: vi.fn(), signIn: vi.fn() } },
        { provide: SmtpMailService, useValue: { send: vi.fn() } },
        ProfileService,
        { provide: JwtService, useValue: jwt },
        {
          provide: ConfigService,
          useValue: { getOrThrow: () => 'unit-test-only' },
        },
        {
          provide: PrismaService,
          useValue: { authSession: sessionStore, user: users },
        },
      ],
    }).compile();
    access = await jwt.signAsync({ sub: user.id });
    app = module.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();
  });

  beforeEach(() => {
    vi.resetAllMocks();
    users.findUnique.mockResolvedValue({ ...user, profile: null });
  });
  afterAll(async () => {
    await app.close();
  });

  it('requires a valid bearer token for profile and logout-all', async () => {
    await request(app.getHttpServer()).get('/profile').expect(401);
    await request(app.getHttpServer())
      .put('/profile')
      .set('Authorization', 'Bearer invalid')
      .send({})
      .expect(401);
    await request(app.getHttpServer()).post('/auth/logout-all').expect(401);
    expect(users.findUnique).not.toHaveBeenCalled();
    expect(sessionStore.updateMany).not.toHaveBeenCalled();
  });

  it.each([
    { avatarUrl: 'http://example.org/avatar.png' },
    { avatarUrl: 'not a URL' },
    { dateOfBirth: '2001-02-29' },
    { dateOfBirth: '2001-05-01T12:00:00Z' },
  ])('rejects invalid profile values before writing: %j', async (body) => {
    await request(app.getHttpServer())
      .put('/profile')
      .set('Authorization', `Bearer ${access}`)
      .send(body)
      .expect(400);
  });

  it('rotates the refresh token, authorizes a profile read, and revokes the replacement at logout', async () => {
    const digest = (token: string) =>
      createHash('sha256').update(token).digest('hex');
    const session = {
      id: 'session',
      userId: user.id,
      user,
      expiresAt: new Date(Date.now() + 86_400_000),
      revokedAt: null,
      refreshTokenHash: digest('old-token'),
    };
    sessionStore.findUnique.mockImplementation(({ where }) =>
      where.refreshTokenHash === session.refreshTokenHash ? session : null,
    );
    sessionStore.updateMany.mockImplementation(({ where, data }) => {
      if (
        where.refreshTokenHash !== session.refreshTokenHash ||
        session.revokedAt
      )
        return { count: 0 };
      Object.assign(session, data);
      return { count: 1 };
    });
    const http = request(app.getHttpServer());
    const refresh = (refreshToken: string) =>
      http.post('/auth/refresh').send({ refreshToken });
    const { body } = await refresh('old-token').expect(201);
    const { accessToken, refreshToken } = body.tokens;
    expect(refreshToken).not.toBe('old-token');
    expect(session.refreshTokenHash).toBe(digest(refreshToken));
    await refresh('old-token').expect(401);
    const profile = await http
      .get('/profile')
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(200);
    expect(profile.body).toEqual({
      user: {
        id: user.id,
        email: user.email,
        displayName: null,
        avatarUrl: null,
      },
      profile: null,
    });
    expect(users.findUnique).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: user.id } }),
    );
    await http.post('/auth/logout').send({ refreshToken }).expect(201);
    expect(session.revokedAt).toBeInstanceOf(Date);
    await refresh(refreshToken).expect(401);
  });

  it('limits logout-all revocation to active sessions owned by the bearer', async () => {
    sessionStore.updateMany.mockResolvedValue({ count: 2 });
    const { body } = await request(app.getHttpServer())
      .post('/auth/logout-all')
      .set('Authorization', `Bearer ${access}`)
      .expect(201);
    expect(body.sessionsRevoked).toBe(2);
    expect(sessionStore.updateMany).toHaveBeenCalledWith({
      where: { userId: user.id, revokedAt: null },
      data: { revokedAt: expect.any(Date) },
    });
  });
});
