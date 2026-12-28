import 'reflect-metadata';
import { ValidationPipe, type INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { Test } from '@nestjs/testing';
import { randomBytes, randomUUID } from 'node:crypto';
import request from 'supertest';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { NutritionController } from './nutrition.controller.js';
import { NutritionService } from './nutrition.service.js';

describe('nutrition HTTP contract', () => {
  const userId = randomUUID();
  const id = randomUUID();
  const jwt = new JwtService({ secret: randomBytes(32) });
  const auth = `Bearer ${jwt.sign({ sub: userId })}`;
  const entries = {
    create: vi.fn(),
    findUnique: vi.fn(),
    findMany: vi.fn(),
    deleteMany: vi.fn(),
    updateManyAndReturn: vi.fn(),
    aggregate: vi.fn(),
  };
  const settings = { findUnique: vi.fn() };
  const targets = { findUnique: vi.fn() };
  const row = {
    id,
    userId,
    consumedAt: new Date('2026-01-04T15:00Z'),
    name: 'Roti (chapati)',
    mealType: 'LUNCH',
    quantity: new Prisma.Decimal(1.5),
    calories: new Prisma.Decimal(180),
    proteinGrams: new Prisma.Decimal(6),
    carbsGrams: new Prisma.Decimal(33),
    fatGrams: new Prisma.Decimal(3),
    fiberGrams: new Prisma.Decimal(4.5),
    quantityUnit: '1 piece',
  };
  let app: INestApplication;
  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [NutritionController],
      providers: [
        NutritionService,
        { provide: JwtService, useValue: jwt },
        {
          provide: PrismaService,
          useValue: {
            user: { findUnique: async () => ({ isActive: true }) },
            nutritionEntry: entries,
            userSettings: settings,
            nutritionTargets: targets,
          },
        },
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
  }, 90000);
  beforeEach(() => {
    vi.resetAllMocks();
  });
  afterAll(async () => {
    await app.close();
  });
  const http = () => request(app.getHttpServer());

  it('publishes the authenticated catalog, meal and daily response contracts', () => {
    const doc = SwaggerModule.createDocument(
      app,
      new DocumentBuilder().addBearerAuth().build(),
    );
    expect(doc.paths['/food/search'].get?.security).toContainEqual({
      bearer: [],
    });
    expect(doc.paths['/meals/{id}']).toHaveProperty('patch');
    expect(doc.components?.schemas?.DailyResultDto).toMatchObject({
      properties: {
        targets: expect.anything(),
        totals: expect.anything(),
      },
    });
  });

  it('requires authentication for the catalog, personal history, writes, and daily summaries', async () => {
    await http().get('/food/search').expect(401);
    await http().get('/meals').expect(401);
    await http().post('/meals').expect(401);
    await http().get('/nutrition/daily').expect(401);
  });

  it('searches estimated servings and logs fractional portions with server-computed totals', async () => {
    const search = await http()
      .get('/food/search?q=CHAPATI')
      .set('Authorization', auth)
      .expect(200);
    expect(search.body).toEqual([
      expect.objectContaining({
        id: 'roti',
        estimated: true,
        quantityUnit: '1 piece',
      }),
    ]);
    entries.create.mockResolvedValue(row);
    const res = await http()
      .post('/meals')
      .set('Authorization', auth)
      .send({
        mealType: 'LUNCH',
        foodId: 'roti',
        quantity: 1.5,
        consumedAt: '2026-01-04T20:30:00+05:30',
      })
      .expect(201);
    expect(entries.create).toHaveBeenCalledWith({
      data: {
        userId,
        mealType: 'LUNCH',
        consumedAt: row.consumedAt,
        quantity: 1.5,
        quantityUnit: '1 piece',
        name: row.name,
        calories: 180,
        proteinGrams: 6,
        carbsGrams: 33,
        fatGrams: 3,
        fiberGrams: 4.5,
      },
    });
    expect(res.body).toMatchObject({ id, calories: 180, fiberGrams: 4.5 });
    expect(res.body).not.toHaveProperty('userId');
  });

  it.each([
    { foodId: 'missing' },
    { foodId: 'rice', calories: 7 },
    { foodId: 'roti', quantity: 999999 },
    { name: 'Rice' },
    { calories: 0 },
    { name: ' ', calories: 0 },
    { foodId: 'dal', quantity: 0 },
    { foodId: 'dal', quantity: '2' },
    { name: 'Rice', calories: -1 },
    { foodId: 'dal', userId },
    { foodId: 'dal', consumedAt: '2026-12-10T12:45:00' },
    { foodId: 'dal', consumedAt: '2026-W12-4T12:45:00Z' },
    { name: 'dal\u0000', calories: 14 },
    { foodId: 'dal', quantity: 1.234 },
    { foodId: 'dal', quantity: 1e-8 },
  ])(
    'rejects invalid or ambiguous entries before writing: %j',
    async (body) => {
      await http()
        .post('/meals')
        .set('Authorization', auth)
        .send({ mealType: 'DINNER', ...body })
        .expect(400);
      expect(entries.create).not.toHaveBeenCalled();
    },
  );

  it('keeps confirmed manual totals rather than multiplying them again', async () => {
    entries.create.mockResolvedValue(row);
    await http()
      .post('/meals')
      .set('Authorization', auth)
      .send({
        name: 'My paratha',
        quantity: 2,
        mealType: 'SNACK',
        calories: 400,
      })
      .expect(201);
    expect(entries.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        name: 'My paratha',
        quantity: 2,
        calories: 400,
        userId,
      }),
    });
  });

  it('scopes history, detail, edit and delete to the bearer, including not-found responses', async () => {
    entries.findMany.mockResolvedValue([row]);
    const res = await http()
      .get('/meals?limit=3&offset=1')
      .set('Authorization', auth)
      .expect(200);
    expect(res.body).toEqual([expect.objectContaining({ id, calories: 180 })]);
    expect(entries.findMany).toHaveBeenCalledWith({
      where: { userId },
      take: 3,
      skip: 1,
      orderBy: [{ consumedAt: 'desc' }, { id: 'desc' }],
    });
    const url = `/meals/${id}`;
    entries.findUnique.mockResolvedValueOnce(row).mockResolvedValueOnce(null);
    await http().get(url).set('Authorization', auth).expect(200);
    await http().get(url).set('Authorization', auth).expect(404);
    expect(entries.findUnique).toHaveBeenCalledWith({ where: { id, userId } });
    entries.updateManyAndReturn
      .mockResolvedValueOnce([{ ...row, mealType: 'DINNER' }])
      .mockResolvedValueOnce([]);
    const edit = () =>
      http().patch(url).set('Authorization', auth).send({ mealType: 'DINNER' });
    expect((await edit().expect(200)).body.mealType).toBe('DINNER');
    await edit().expect(404);
    expect(entries.updateManyAndReturn).toHaveBeenCalledWith({
      where: { id, userId },
      data: expect.objectContaining({ mealType: 'DINNER' }),
    });
    entries.deleteMany
      .mockResolvedValueOnce({ count: 0 })
      .mockResolvedValueOnce({ count: 1 });
    await http().delete(url).set('Authorization', auth).expect(404);
    await http().delete(url).set('Authorization', auth).expect(204);
    expect(entries.deleteMany).toHaveBeenCalledWith({ where: { id, userId } });
  });

  it('validates edits, page bounds, ID format and calendar dates', async () => {
    for (const body of [{}, { mealType: null }, { userId }]) {
      await http()
        .patch(`/meals/${id}`)
        .set('Authorization', auth)
        .send(body)
        .expect(400);
    }
    await http().get('/meals?limit=101').set('Authorization', auth).expect(400);
    await http()
      .get('/meals/not-a-uuid')
      .set('Authorization', auth)
      .expect(400);
    await http()
      .get('/nutrition/daily?date=2026-02-30')
      .set('Authorization', auth)
      .expect(400);
  });

  it('sums only the bearer’s local calendar day and preserves missing targets', async () => {
    settings.findUnique.mockResolvedValue({ timezone: 'Asia/Kolkata' });
    entries.aggregate.mockResolvedValue({
      _sum: {
        calories: new Prisma.Decimal(123.45),
        proteinGrams: new Prisma.Decimal(9.5),
      },
    });
    targets.findUnique.mockResolvedValue({
      calorieTarget: 2100,
      proteinTarget: new Prisma.Decimal(105.5),
      carbTarget: null,
      fatTarget: null,
    });
    const res = await http()
      .get('/nutrition/daily?date=2026-01-05')
      .set('Authorization', auth)
      .expect(200);
    expect(settings.findUnique).toHaveBeenCalledWith({
      where: { userId },
      select: { timezone: true },
    });
    expect(entries.aggregate).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          userId,
          consumedAt: {
            gte: new Date('2026-01-04T18:30Z'),
            lt: new Date('2026-01-05T18:30Z'),
          },
        },
      }),
    );
    expect(targets.findUnique).toHaveBeenCalledWith(
      expect.objectContaining({ where: { userId } }),
    );
    expect(res.body).toEqual({
      date: '2026-01-05',
      totals: {
        calories: 123.45,
        proteinGrams: 9.5,
        carbsGrams: 0,
        fatGrams: 0,
        fiberGrams: 0,
      },
      targets: {
        calorieTarget: 2100,
        proteinTarget: 105.5,
        carbTarget: null,
        fatTarget: null,
      },
    });
    settings.findUnique.mockResolvedValue(null);
    entries.aggregate.mockResolvedValue({ _sum: {} });
    targets.findUnique.mockResolvedValue(null);
    const empty = await http()
      .get('/nutrition/daily?date=2026-01-05')
      .set('Authorization', auth)
      .expect(200);
    expect(empty.body).toMatchObject({
      totals: { calories: 0 },
      targets: null,
    });
    expect(entries.aggregate).toHaveBeenLastCalledWith(
      expect.objectContaining({
        where: {
          userId,
          consumedAt: {
            gte: new Date('2026-01-05T00:00Z'),
            lt: new Date('2026-01-06T00:00Z'),
          },
        },
      }),
    );
  });
});
