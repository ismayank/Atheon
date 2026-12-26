import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  goalTypes,
  type Goal,
  type SaveOnboardingDto,
  type SettingsDto,
  type TargetsDto,
} from './onboarding.dto.js';

type Tx = Prisma.TransactionClient;
const settingsSelect = {
  unitSystem: true,
  allergies: true,
  dietaryPreferences: true,
  availableEquipment: true,
  timezone: true,
} as const;
const emptySettings: SettingsDto = {
  unitSystem: 'METRIC',
  dietaryPreferences: [],
  allergies: [],
  availableEquipment: [],
  timezone: null,
};

async function snapshot(tx: Tx, userId: string) {
  const user = await tx.user.findUnique({
    where: { id: userId },
    select: {
      settings: { select: settingsSelect },
      nutritionTargets: true,
      fitnessGoals: {
        where: { id: userId, status: 'ACTIVE' },
        select: { type: true },
      },
    },
  });
  if (!user) throw new NotFoundException('User not found.');
  const goal =
    (Object.keys(goalTypes) as Goal[]).find(
      (key) => goalTypes[key] === user.fitnessGoals[0]?.type,
    ) ?? null;
  const t = user.nutritionTargets;
  const targets =
    t &&
    t.calorieTarget !== null &&
    t.proteinTarget !== null &&
    t.carbTarget !== null &&
    t.fatTarget !== null &&
    t.stepGoal !== null &&
    t.waterTargetMl !== null
      ? {
          kcal: t.calorieTarget,
          p: t.proteinTarget.toNumber(),
          c: t.carbTarget.toNumber(),
          f: t.fatTarget.toNumber(),
          stepGoal: t.stepGoal,
          waterGoalL: t.waterTargetMl / 1000,
        }
      : null;
  return {
    completed: !!(goal && targets && user.settings),
    goal,
    settings: user.settings ?? emptySettings,
    targets,
  };
}

function writeSettings(tx: Tx, userId: string, settings: Partial<SettingsDto>) {
  return tx.userSettings.upsert({
    where: { userId },
    create: { userId, ...settings },
    update: settings,
  });
}

function writeTargets(tx: Tx, userId: string, t: Partial<TargetsDto>) {
  const data = {
    calorieTarget: t.kcal,
    proteinTarget: t.p,
    carbTarget: t.c,
    fatTarget: t.f,
    stepGoal: t.stepGoal,
    waterTargetMl:
      t.waterGoalL === undefined ? undefined : Math.round(t.waterGoalL * 1000),
  };
  return tx.nutritionTargets.upsert({
    where: { userId },
    create: { userId, ...data },
    update: data,
  });
}

@Injectable()
export class OnboardingService {
  constructor(private readonly prisma: PrismaService) {}

  get(userId: string) {
    return this.prisma.$transaction((tx) => snapshot(tx, userId), {
      isolationLevel: 'RepeatableRead',
    });
  }

  private mutate(userId: string, write: (tx: Tx) => Promise<unknown>) {
    return this.prisma.$transaction(async (tx) => {
      // Serialize a user's first save, resubmissions and patches before any child upsert.
      const rows = await tx.$queryRaw<
        { id: string }[]
      >`SELECT id FROM users WHERE id = ${userId}::uuid FOR UPDATE`;
      if (!rows.length) throw new NotFoundException('User not found.');
      await write(tx);
      return snapshot(tx, userId);
    });
  }

  save(userId: string, body: SaveOnboardingDto) {
    return this.mutate(userId, async (tx) => {
      await writeSettings(tx, userId, body.settings);
      await writeTargets(tx, userId, body.targets);
      // Reserve the user's own UUID in the goals table, leaving all ordinary goals untouched.
      const data = {
        type: goalTypes[body.goal],
        title: 'Onboarding goal',
        status: 'ACTIVE',
      } as const;
      const updated = await tx.fitnessGoal.updateMany({
        where: { id: userId, userId },
        data,
      });
      if (updated.count === 0) {
        try {
          await tx.fitnessGoal.create({
            data: { id: userId, userId, ...data },
          });
        } catch (error) {
          if (
            error instanceof Prisma.PrismaClientKnownRequestError &&
            error.code === 'P2002'
          ) {
            throw new ConflictException('Onboarding goal could not be saved.');
          }
          throw error;
        }
      }
    });
  }

  patchSettings(userId: string, settings: Partial<SettingsDto>) {
    this.requireFields(settings);
    return this.mutate(userId, (tx) => writeSettings(tx, userId, settings));
  }

  patchTargets(userId: string, targets: Partial<TargetsDto>) {
    this.requireFields(targets);
    return this.mutate(userId, (tx) => writeTargets(tx, userId, targets));
  }

  private requireFields(body: object) {
    if (!Object.values(body).some((value) => value !== undefined)) {
      throw new BadRequestException('Provide at least one field.');
    }
  }
}
