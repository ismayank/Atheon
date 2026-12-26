import 'reflect-metadata';
import { BadRequestException, ValidationPipe } from '@nestjs/common';
import type { Type } from '@nestjs/common';
import {
  SaveOnboardingDto,
  PatchTargetsDto,
  PatchSettingsDto,
} from './onboarding.dto.js';

const settings = {
  unitSystem: 'METRIC',
  dietaryPreferences: [],
  allergies: ['Peanuts'],
  availableEquipment: ['DUMBBELL'],
  timezone: null,
} satisfies SaveOnboardingDto['settings'];
const targets = {
  kcal: 2400,
  p: 125.25,
  c: 260,
  f: 72,
  stepGoal: 8000,
  waterGoalL: 2.125,
};
const full: SaveOnboardingDto = { goal: 'bulking', settings, targets };
const pipe = new ValidationPipe({
  whitelist: true,
  forbidNonWhitelisted: true,
  transform: true,
});
function validate(body: unknown, metatype: Type = SaveOnboardingDto) {
  return pipe.transform(body, { type: 'body', metatype });
}

describe('onboarding request contract', () => {
  it('accepts a full save, including a null timezone, and independent patches', async () => {
    await expect(validate(full)).resolves.toEqual(full);
    await expect(
      validate({ timezone: 'Asia/Kolkata' }, PatchSettingsDto),
    ).resolves.toMatchObject({ timezone: 'Asia/Kolkata' });
    await expect(
      validate({ allergies: [], timezone: null }, PatchSettingsDto),
    ).resolves.toMatchObject({ timezone: null });
    await expect(
      validate({ p: 120.01 }, PatchTargetsDto),
    ).resolves.toMatchObject({ p: 120.01 });
  });

  it.each([
    { ...full, goal: 'strength' },
    { ...full, userId: 'other' },
    { ...full, settings: [] },
    { ...full, targets: { ...targets, workoutDays: 3 } },
    { ...full, settings: { ...settings, timezone: undefined } },
    { ...full, targets: { ...targets, waterGoalL: undefined } },
  ])('rejects incomplete or out-of-contract saves', async (body) => {
    await expect(validate(body)).rejects.toBeInstanceOf(BadRequestException);
  });

  it.each([
    { unitSystem: null },
    { unitSystem: 'kg' },
    { timezone: 'Mars/Base' },
    { timezone: '+05:30' },
    { allergies: 'Peanuts' },
    { allergies: [' '] },
    { allergies: [' untrimmed'] },
    { dietaryPreferences: ['X', 'X'] },
    { dietaryPreferences: ['a'.repeat(61)] },
    { allergies: Array.from({ length: 21 }, (_, i) => String(i)) },
    { availableEquipment: ['BANDS'] },
    { preferredSchedule: ['Friday'] },
  ])('rejects malformed settings patches', async (body) => {
    await expect(validate(body, PatchSettingsDto)).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it.each([
    { kcal: '2400' },
    { kcal: 1199 },
    { p: null },
    { p: 120.005 },
    { c: 1e-8 },
    { f: 501 },
    { stepGoal: 5000.25 },
    { waterGoalL: 6.1 },
  ])('rejects invalid target ranges, types and precision', async (body) => {
    await expect(validate(body, PatchTargetsDto)).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });
});
