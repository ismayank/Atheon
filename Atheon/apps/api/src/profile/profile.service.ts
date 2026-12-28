
import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { UpdateProfileDto } from './dto/update-profile.dto.js';

@Injectable()
export class ProfileService {
  constructor(private readonly prisma: PrismaService) {}

  async deleteAccount(userId: string, sessionId: string | undefined, confirmation: string) {
    if (confirmation !== 'DELETE') throw new BadRequestException('Type DELETE to confirm.');
    const reauthenticate = 'Sign out and sign back in, then confirm deletion within 10 minutes.';
    if (!sessionId) throw new ForbiddenException(reauthenticate);
    try {
      return await this.prisma.$transaction(async tx => {
        // A pending enrollment reserves a child row before calling its provider. A row
        // lock orders that FK check against deletion without releasing voice ownership.
        const [account] = await tx.$queryRaw<{ email: string }[]>`
          SELECT email FROM users WHERE id = ${userId}::uuid FOR UPDATE
        `;
        if (!account) throw new NotFoundException('Account not found.');
        const now = new Date();
        const fresh = await tx.authSession.findFirst({ where: {
          id: sessionId, userId, revokedAt: null, expiresAt: { gt: now },
          createdAt: { gte: new Date(now.getTime() - 10 * 60_000) },
        }, select: { id: true } });
        if (!fresh) throw new ForbiddenException(reauthenticate);
        if (await tx.voiceClone.count({ where: { userId } })) {
          throw new ConflictException('Delete your cloud voices first. If enrollment is pending, wait for it to finish before deleting the voice.');
        }
        // Remove the owner's exercise references before cascading their custom exercises.
        await tx.workoutPlan.deleteMany({ where: { userId } });
        await tx.workoutSession.deleteMany({ where: { userId } });
        await tx.authOtpChallenge.deleteMany({ where: { userId: null, email: account.email } });
        await tx.user.delete({ where: { id: userId } });
        return { deleted: true };
      });
    } catch (e) {
      if (e && typeof e === 'object' && 'code' in e && e.code === 'P2003') {
        throw new ConflictException('A linked record still prevents deletion. Remove any cloud voices and retry. No account data was deleted.');
      }
      throw e;
    }
  }

  async exportAccount(userId: string) {
    // Select account data explicitly: never traverse OTPs, auth sessions or provider credentials.
    const account = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true, email: true, displayName: true, avatarUrl: true,
        createdAt: true, updatedAt: true, emailVerifiedAt: true, lastLoginAt: true,
        profile: true, settings: true,
        nutritionTargets: true, fitnessGoals: true, customExercises: true,
        workoutPlans: { include: { exercises: true } },
        workoutSessions: { include: { exercises: { include: { sets: true } } } },
        nutritionEntries: true, customFoods: true, bodyMetrics: true, activityDays: true,
        hydrationLogs: true, recoveryCheckIns: true, dailyQuestCompletions: true,
        referencePlans: { select: { id: true, name: true, text: true, createdAt: true } },
        voiceClones: { select: { id: true, createdAt: true } },
        aiConversations: {
          include: {
            messages: {
              where: { role: { in: ['USER', 'ASSISTANT'] } },
              select: { id: true, role: true, content: true, createdAt: true },
              orderBy: { createdAt: 'asc' },
            },
          },
        },
      },
    });
    if (!account) throw new NotFoundException('User not found.');
    return { version: 1, exportedAt: new Date().toISOString(), account };
  }

  async getProfile(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        displayName: true,
        avatarUrl: true,
        profile: true,
      },
    });

    if (!user) {
      throw new NotFoundException('User not found.');
    }

    return {
      user: {
        id: user.id,
        email: user.email,
        displayName: user.displayName,
        avatarUrl: user.avatarUrl,
      },
      profile: user.profile
        ? {
            dateOfBirth:
              user.profile.dateOfBirth?.toISOString().slice(0, 10) ?? null,
            gender: user.profile.gender,
            heightCm: user.profile.heightCm?.toNumber() ?? null,
            activityLevel: user.profile.activityLevel,
          }
        : null,
    };
  }

  async updateProfile(userId: string, dto: UpdateProfileDto) {
    return this.prisma.$transaction(async (tx) => {
      const existingUser = await tx.user.findUnique({
        where: { id: userId },
        select: {
          id: true,
          displayName: true,
          avatarUrl: true,
        },
      });

      if (!existingUser) {
        throw new NotFoundException('User not found.');
      }

      const userData = {
        ...(dto.displayName !== undefined && {
          displayName: dto.displayName,
        }),
        ...(dto.avatarUrl !== undefined && {
          avatarUrl: dto.avatarUrl,
        }),
      };

      const updatedUser =
        Object.keys(userData).length > 0
          ? await tx.user.update({
              where: { id: userId },
              data: userData,
            })
          : existingUser;

      const profileData = {
        ...(dto.dateOfBirth !== undefined && {
          dateOfBirth:
            dto.dateOfBirth === null
              ? null
              : new Date(`${dto.dateOfBirth}T00:00:00.000Z`),
        }),
        ...(dto.gender !== undefined && { gender: dto.gender }),
        ...(dto.heightCm !== undefined && { heightCm: dto.heightCm }),
        ...(dto.activityLevel !== undefined && {
          activityLevel: dto.activityLevel,
        }),
      };

      const profile = await tx.userProfile.upsert({
        where: { userId },
        create: {
          userId,
          ...profileData,
        },
        update: profileData,
      });

      return {
        message: 'Profile updated successfully.',
        user: {
          displayName: updatedUser.displayName,
          avatarUrl: updatedUser.avatarUrl,
        },
        profile: {
          dateOfBirth:
            profile.dateOfBirth?.toISOString().slice(0, 10) ?? null,
          gender: profile.gender,
          heightCm: profile.heightCm?.toNumber() ?? null,
          activityLevel: profile.activityLevel,
        },
      };
    });
  }
}
