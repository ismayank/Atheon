
import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { UpdateProfileDto } from './dto/update-profile.dto.js';

@Injectable()
export class ProfileService {
  constructor(private readonly prisma: PrismaService) {}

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
