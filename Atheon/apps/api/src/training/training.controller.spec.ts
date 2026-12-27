import 'reflect-metadata';
import { randomBytes, randomUUID } from 'node:crypto';
import { ValidationPipe, type INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { TrainingProgressService } from './training-progress.service.js';
import { TrainingController } from './training.controller.js';
import { TrainingService } from './training.service.js';
import { PrismaService } from '../prisma/prisma.service.js';

describe('training HTTP contract', () => {
  const training = { history: vi.fn().mockResolvedValue([]), start: vi.fn() };
  const user = randomUUID();
  let app: INestApplication;
  let token: string;

  beforeAll(async () => {
    const jwt = new JwtService({ secret: randomBytes(32) });
    const module = await Test.createTestingModule({
      controllers: [TrainingController],
      providers: [
        { provide: JwtService, useValue: jwt },
        { provide: PrismaService, useValue: { user: { findUnique: async () => ({ isActive: true }) } } },
        { provide: TrainingService, useValue: training },
        { provide: TrainingProgressService, useValue: {} },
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
    token = `Bearer ${await jwt.signAsync({ sub: user })}`;
  });
  afterAll(async () => {
    await app?.close();
  });

  it('requires a bearer token on catalog, routine, logging and history routes', async () => {
    const http = request(app.getHttpServer());
    await http.get('/exercises').expect(401);
    await http.post('/workout-plans').expect(401);
    await http.post(`/workouts/${randomUUID()}/sets`).expect(401);
    await http
      .get('/workouts/history')
      .set('Authorization', 'Bearer invalid')
      .expect(401);
  });

  it('reads the owner from the verified token and dispatches static paths before :id', async () => {
    const http = request(app.getHttpServer());
    await http
      .get('/workouts/history?limit=3')
      .set('Authorization', token)
      .expect(200, []);
    expect(training.history).toHaveBeenCalledWith(
      user,
      expect.objectContaining({ limit: 3, offset: 0 }),
    );
    await http
      .post('/workouts')
      .set('Authorization', token)
      .send({ userId: randomUUID() })
      .expect(400);
    await http
      .post('/workouts/not-a-uuid/finish')
      .set('Authorization', token)
      .expect(400);
    expect(training.start).not.toHaveBeenCalled();
  });
});
