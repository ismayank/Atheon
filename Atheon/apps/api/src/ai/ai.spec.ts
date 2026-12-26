import 'reflect-metadata';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { AiService } from './ai.service.js';
import { AiController } from './ai.controller.js';
import { ReportsService } from '../reports/reports.service.js';
import { PrismaService } from '../prisma/prisma.service.js';

const { completions } = vi.hoisted(() => ({ completions: vi.fn() }));
vi.mock('sarvamai', () => ({
  SarvamAIClient: class {
    chat = { completions };
  },
}));

describe('coach API', () => {
  const service = new AiService(
    new ConfigService({ SARVAM_API_KEY: 'offline-test-key' }),
  );
  const reports = { weekly: vi.fn() };
  const db = { aIConversation: { create: vi.fn(), findFirst: vi.fn() } };
  let controller: AiController;
  beforeAll(async () => {
    const module = await Test.createTestingModule({
      providers: [
        { provide: AiService, useValue: service },
        { provide: ReportsService, useValue: reports },
        { provide: PrismaService, useValue: db },
      ],
    }).compile();
    controller = new AiController(
      module.get(AiService),
      module.get(ReportsService),
      module.get(PrismaService),
    );
  });
  beforeEach(() => {
    vi.resetAllMocks();
  });
  const answer = (content: string) =>
    completions.mockResolvedValue({ choices: [{ message: { content } }] });

  it('excludes fitness records by default and saves the reply for the caller', async () => {
    answer('Hello');
    db.aIConversation.create.mockResolvedValue({ id: 'thread' });
    expect(await controller.chat('owner', { prompt: 'Hi' })).toMatchObject({
      reply: 'Hello',
      conversationId: 'thread',
    });
    expect(reports.weekly).not.toHaveBeenCalled();
    expect(db.aIConversation.create.mock.calls[0][0].data).toMatchObject({
      userId: 'owner',
      messages: {
        create: [
          { role: 'USER', content: 'Hi' },
          { role: 'ASSISTANT', content: 'Hello' },
        ],
      },
    });
  });
  it('checks conversation ownership before sending anything to the provider', async () => {
    db.aIConversation.findFirst.mockResolvedValue(null);
    await expect(
      controller.chat('other', {
        prompt: 'Hi',
        conversationId: 'thread',
        includeSummary: true,
      }),
    ).rejects.toMatchObject({ status: 404 });
    expect(db.aIConversation.findFirst.mock.calls[0][0].where).toEqual({
      userId: 'other',
      id: 'thread',
    });
    expect(completions).not.toHaveBeenCalled();
  });
  it('does not turn malformed meal estimates into successful zero-calorie logs', async () => {
    answer('[{"name":"dal"}]');
    await expect(service.parseMeal('dal')).rejects.toMatchObject({
      status: 502,
    });
    answer('[{"exercise":"squat","reps":8,"weightKg":null}]');
    expect(await service.parseWorkout('8 squats')).toMatchObject({
      requiresConfirmation: true,
      sets: [{ exercise: 'squat', reps: 8, weightKg: null }],
    });
  });
});
