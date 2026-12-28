import { ValidationPipe, type INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { randomBytes, randomUUID } from 'node:crypto';
import request from 'supertest';
import { disposableDatabase } from '../../test/disposable-database.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { ProfileController } from './profile.controller.js';
import { ProfileService } from './profile.service.js';

// Generated black 1×1 JPEG.
const jpeg =
  'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEAYABgAAD/2wBDAAMCAgMCAgMDAwMEAwMEBQgFBQQEBQoHBwYIDAoMDAsKCwsNDhIQDQ4RDgsLEBYQERMUFRUVDA8XGBYUGBIUFRT/2wBDAQMEBAUEBQkFBQkUDQsNFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBT/wAARCAABAAEDASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwD8qqKKKAP/2Q==';

describe('profile actions on a migrated disposable database', () => {
  let db: Awaited<ReturnType<typeof disposableDatabase>>;
  let app: INestApplication;
  let owner: string;
  let other: string;
  const jwt = new JwtService({ secret: randomBytes(32) });
  const bearer = (sub: string) =>
    `Bearer ${jwt.sign({ sub, jti: randomUUID() })}`;

  beforeAll(async () => {
    db = await disposableDatabase();
    owner = (
      await db.client.user.create({ data: { email: 'owner@example.test' } })
    ).id;
    other = (
      await db.client.user.create({ data: { email: 'other@example.test' } })
    ).id;
    const module = await Test.createTestingModule({
      controllers: [ProfileController],
      providers: [
        ProfileService,
        { provide: PrismaService, useValue: db.client },
        { provide: JwtService, useValue: jwt },
      ],
    }).compile();
    app = module.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();
  }, 60000);

  afterAll(async () => {
    await app?.close();
    await db?.close();
  });

  it('uploads, rereads in a fresh client, isolates accounts, and removes', async () => {
    const endpoint = () => request(app.getHttpServer());
    const write = (sub: string, avatarUrl: string | null) =>
      endpoint()
        .put('/profile')
        .set('Authorization', bearer(sub))
        .send({ avatarUrl });
    const read = async (sub: string) =>
      (
        await endpoint()
          .get('/profile')
          .set('Authorization', bearer(sub))
          .expect(200)
      ).body.user.avatarUrl;
    await endpoint().put('/profile').send({ avatarUrl: jpeg }).expect(401);
    await write(owner, jpeg).expect(200);
    expect(await read(owner)).toBe(jpeg);
    expect(await read(other)).toBeNull();
    await write(other, null).expect(200);
    const prefix = 'data:image/jpeg;base64,';
    const tooWide = Buffer.from(jpeg.slice(prefix.length), 'base64');
    const frame = tooWide.indexOf(Buffer.from([0xff, 0xc0]));
    tooWide.writeUInt16BE(257, frame + 7);
    for (const bad of [
      'blob:local',
      'file:///avatar.jpg',
      'data:image/jpeg;base64,SGVsbG8=',
      jpeg.replace('image/jpeg', 'image/svg+xml'),
      prefix + tooWide.toString('base64'),
      'data:image/jpeg;base64,' + Buffer.alloc(65537).toString('base64'),
    ]) {
      await write(owner, bad).expect(400);
    }
    expect(await read(owner)).toBe(jpeg);
    await write(owner, null).expect(200);
    expect(await read(owner)).toBeNull();
  }, 30000);

  it('requires explicit confirmation, blocks cloud voices, then cascades only the caller’s records', async () => {
    const email = 'erase@example.test';
    const sessionId = randomUUID();
    const dbClient = db.client;
    const { id } = await dbClient.user.create({ data: {
      email,
      nutritionEntries: { create: { name: 'Synthetic meal', mealType: 'LUNCH', consumedAt: new Date() } },
      aiConversations: { create: { title: 'Synthetic', messages: { create: { role: 'USER', content: 'example' } } } },
      authSessions: { create: { id: sessionId, refreshTokenHash: 'mock-value', tokenFamilyId: randomUUID(), expiresAt: new Date(Date.now() + 86_400_000) } },
    } });
    const exercise = await dbClient.exercise.create({ data: {
      createdById: id, name: 'Test exercise', isCustom: true, type: 'STRENGTH', primaryMuscleGroup: 'ABS',
    } });
    await dbClient.workoutPlan.create({ data: {
      userId: id, name: 'Plan', exercises: { create: { exerciseId: exercise.id, order: 1 } },
    } });
    await dbClient.authOtpChallenge.createMany({ data: [email, 'other@example.test'].map(address => ({
      email: address, purpose: 'SIGNUP', codeHash: 'fixture', expiresAt: new Date(),
    })) });
    const api = () => request(app.getHttpServer());
    const token = `Bearer ${jwt.sign({ sub: id, sid: sessionId })}`;
    const erase = (body: object) => api().delete('/profile/account').set('Authorization', token).send(body);
    await api().delete('/profile/account').send({ confirmation: 'DELETE' }).expect(401);
    await erase({ confirmation: 'delete' }).expect(400);
    await erase({ confirmation: 'DELETE', userId: other }).expect(400);
    await api().delete('/profile/account').set('Authorization', bearer(id)).send({ confirmation: 'DELETE' }).expect(403);
    await dbClient.authSession.update({ where: { id: sessionId }, data: { createdAt: new Date(Date.now() - 60 * 60_000) } });
    await erase({ confirmation: 'DELETE' }).expect(403);
    await dbClient.authSession.update({ where: { id: sessionId }, data: { createdAt: new Date() } });
    const voice = await dbClient.voiceClone.create({ data: { userId: id, providerVoiceId: 'fixture-only' } });
    await erase({ confirmation: 'DELETE' }).expect(409);
    expect(await dbClient.nutritionEntry.count({ where: { userId: id } })).toBe(1);
    await dbClient.voiceClone.delete({ where: { id: voice.id } });
    const pending = await dbClient.voiceClone.create({ data: { userId: id, providerVoiceId: null } });
    await erase({ confirmation: 'DELETE' }).expect(409);
    await dbClient.voiceClone.delete({ where: { id: pending.id } });
    await erase({ confirmation: 'DELETE' }).expect(200, { deleted: true });
    await api().get('/profile/export').set('Authorization', token).expect(401);
    expect(await dbClient.authSession.count({ where: { userId: id } })).toBe(0);
    expect(await dbClient.nutritionEntry.count({ where: { userId: id } })).toBe(0);
    expect(await dbClient.aIMessage.count({ where: { content: 'example' } })).toBe(0);
    expect(await dbClient.exercise.count({ where: { createdById: id } })).toBe(0);
    expect(await dbClient.authOtpChallenge.count({ where: { email } })).toBe(0);
    expect(await dbClient.authOtpChallenge.count({ where: { email: 'other@example.test' } })).toBe(1);
    await api().get('/profile').set('Authorization', bearer(other)).expect(200);
  }, 30000);
});
