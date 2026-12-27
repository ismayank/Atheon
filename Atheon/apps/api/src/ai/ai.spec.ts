import 'reflect-metadata';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { AiService } from './ai.service.js';
import { AiController } from './ai.controller.js';
import { ReportsService } from '../reports/reports.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { disposableDatabase } from '../../test/disposable-database.js';

const { completions, createVoice, convert, deleteVoice, listVoices } = vi.hoisted(() => ({ completions: vi.fn(), createVoice: vi.fn(), convert: vi.fn(), deleteVoice: vi.fn(), listVoices: vi.fn() }));
vi.mock('sarvamai', () => ({
  SarvamAIClient: class {
    chat = { completions };
    voiceCloning = { createVoice, convert, deleteVoice, listVoices };
  },
}));

describe('coach API', () => {
  const service = new AiService(
    new ConfigService({ SARVAM_API_KEY: 'offline-test-key' }),
  );
  const reports = { weekly: vi.fn() };
  const db = { aIConversation: { create: vi.fn(), findFirst: vi.fn(), update: vi.fn() }, voiceClone: { create: vi.fn(), deleteMany: vi.fn() } };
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

  const sample = { consent: true, refAudioBase64: Buffer.from('RIFF' + 'x'.repeat(128)).toString('base64'), refMimeType: 'audio/mp4' };
  it('requires consent before enrollment and sends a WAV as WAV', async () => {
    await expect(controller.voiceClonePepTalk('owner', { ...sample, consent: false })).rejects.toMatchObject({ status: 400 });
    expect(createVoice).not.toHaveBeenCalled();
    db.voiceClone.create.mockResolvedValue({ id: 'handle' });
    createVoice.mockRejectedValueOnce({ statusCode: 422 }).mockResolvedValue({ data: { voice_id: 'test' } });
    await expect(controller.voiceClonePepTalk('owner', sample)).rejects.toThrow('10-15 seconds');
    expect(createVoice.mock.calls[0][0].file).toMatchObject({ name: 'recording.wav', type: 'audio/wav' });
    expect(db.voiceClone.deleteMany).toHaveBeenCalledWith({ where: { id: 'handle', userId: 'owner' } });
  });

  it('cleans up failed synthesis and preserves an owner-only deletion handle across restart and failed cleanup', async () => {
    const database = await disposableDatabase();
    try {
      const owner = await database.client.user.create({ data: { email: 'voice@example.invalid' } });
      const other = await database.client.user.create({ data: { email: 'other@example.invalid' } });
      const restart = () => new AiController(new AiService(new ConfigService({ SARVAM_API_KEY: 'mock' })),
        reports as unknown as ReportsService, database.client as PrismaService);
      const first = restart();
      answer('Good week.');
      createVoice.mockResolvedValue({ data: { voice_id: 'private-provider-id' } });
      convert.mockResolvedValue({});
      await expect(first.voiceClonePepTalk(owner.id, sample)).rejects.toThrow('no playable audio');
      expect(deleteVoice).toHaveBeenCalledWith('private-provider-id');
      expect(await first.listClones(owner.id)).toEqual([]);

      deleteVoice.mockRejectedValueOnce({ statusCode: 503 });
      await expect(first.voiceClonePepTalk(owner.id, sample)).rejects.toThrow('confirm voice deletion');
      const next = restart();
      const [handle] = await next.listClones(owner.id);
      expect(Object.keys(handle)).toEqual(['id']);
      expect(handle.id).not.toBe('private-provider-id');
      expect(await next.listClones(other.id)).toEqual([]);
      const reuse = { consent: true, voiceId: handle.id };
      await expect(next.voiceClonePepTalk(other.id, reuse)).rejects.toMatchObject({ status: 404 });
      await expect(next.deleteClonedVoice(other.id, handle.id)).rejects.toMatchObject({ status: 404 });
      expect(convert).toHaveBeenCalledTimes(2);
      expect(deleteVoice).toHaveBeenCalledTimes(2);

      convert.mockResolvedValue({ audio_b64: 'demo' });
      await expect(next.voiceClonePepTalk(owner.id, reuse)).resolves.toMatchObject({ audioBase64: 'demo', voiceId: handle.id });
      expect(createVoice).toHaveBeenCalledTimes(2);
      deleteVoice.mockRejectedValueOnce({ statusCode: 503 });
      await expect(next.deleteClonedVoice(owner.id, handle.id)).rejects.toThrow('confirm voice deletion');
      expect(await next.listClones(owner.id)).toEqual([handle]);
      deleteVoice.mockRejectedValueOnce({ statusCode: 404 });
      expect(await next.deleteClonedVoice(owner.id, handle.id)).toEqual({ deleted: true });
      expect(await next.listClones(owner.id)).toEqual([]);

      // Simulate the provider accepting an enrollment but losing its response.
      let loseResponse!: () => void;
      let uploaded!: () => void;
      const uploading = new Promise<void>(resolve => { uploaded = resolve; });
      createVoice.mockImplementationOnce(() => new Promise((_, reject) => {
        loseResponse = () => reject(new Error('Timeout'));
        uploaded();
      }));
      const inFlight = first.voiceClonePepTalk(owner.id, sample);
      await uploading;
      try {
        expect(await database.client.voiceClone.count({ where: { userId: owner.id, providerVoiceId: null } })).toBe(1);
        await expect(database.client.user.delete({ where: { id: owner.id } })).rejects.toMatchObject({ code: 'P2003' });
      } finally { loseResponse(); await expect(inFlight).rejects.toThrow('voice enrollment'); }
      const [pending] = await next.listClones(owner.id);
      await expect(next.deleteClonedVoice(owner.id, pending.id)).rejects.toMatchObject({ status: 409 });
      await database.client.voiceClone.update({ where: { id: pending.id }, data: { createdAt: new Date(0) } });
      listVoices.mockResolvedValueOnce({ data: { voices: [{ name: 'not-ours', id: 'unrelated' }] } });
      await expect(next.deleteClonedVoice(owner.id, pending.id)).rejects.toMatchObject({ status: 409 });
      listVoices.mockResolvedValueOnce({ data: { voices: [{ name: `atheon-${pending.id}`, id: 'lost-id' }] } });
      await next.deleteClonedVoice(owner.id, pending.id);
      expect(deleteVoice).toHaveBeenLastCalledWith('lost-id');
      await database.client.user.delete({ where: { id: owner.id } });
      await expect(first.voiceClonePepTalk(owner.id, sample)).rejects.toMatchObject({ code: 'P2003' });
      expect(createVoice).toHaveBeenCalledTimes(3);
    } finally { await database.close(); }
  }, 90000);

  it('saves a confirmed plan once and allows only the owner to reopen it', async () => {
    const database = await disposableDatabase();
    try {
      const own = await database.client.user.create({ data: { email: 'plan-owner@example.invalid' } });
      const other = await database.client.user.create({ data: { email: 'another@example.invalid' } });
      const plans = new AiController(service, reports as unknown as ReportsService, database.client as PrismaService);
      const draft = { jobId: 'demo-job', name: 'Five days.pdf', text: 'Monday\nLunch\n\nFriday\nDinner' };
      const saved = await plans.savePlan(own.id, draft);
      expect(await plans.savePlan(own.id, draft)).toEqual(saved);
      expect(await plans.listPlans(own.id)).toEqual([saved]);
      expect(await plans.openPlan(own.id, saved.id)).toMatchObject({ text: draft.text });
      expect(await plans.listPlans(other.id)).toEqual([]);
      await expect(plans.openPlan(other.id, saved.id)).rejects.toMatchObject({ status: 404 });
    } finally { await database.close(); }
  }, 90000);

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
  it('passes the prior exchange in order and appends the next turn to the same owned thread', async () => {
    const prior = [{ role: 'ASSISTANT', content: 'Take a rest day.' }, { role: 'USER', content: 'What now?' }];
    db.aIConversation.findFirst.mockResolvedValue({ id: 'thread', messages: prior });
    db.aIConversation.update.mockResolvedValue({ id: 'thread' });
    answer('Try walking.');
    expect(await controller.chat('owner', { conversationId: 'thread', prompt: 'Instead?' })).toMatchObject({ conversationId: 'thread' });
    expect(completions.mock.calls[0][0].messages.slice(1)).toEqual([
      { role: 'user', content: 'What now?' }, { role: 'assistant', content: 'Take a rest day.' }, { role: 'user', content: 'Instead?' },
    ]);
    expect(db.aIConversation.update.mock.calls[0][0].where).toEqual({ id: 'thread', userId: 'owner' });
    expect(db.aIConversation.create).not.toHaveBeenCalled();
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
