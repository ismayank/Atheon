import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { AuthService, sessionUserSelect } from './auth.service.js';
import { GoogleTokenVerifier } from './google-token-verifier.js';

@Injectable()
export class GoogleAuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auth: AuthService,
    private readonly verifier: GoogleTokenVerifier,
  ) {}

  // A competing signup or link can commit after our lookup. Re-read ownership
  // in a fresh transaction; never reassign an identity to resolve a collision.
  private async resolveRace<T>(operation: () => Promise<T>): Promise<T> {
    for (let attempt = 0; ; attempt++) {
      try {
        return await operation();
      } catch (error) {
        if (
          !(error instanceof Prisma.PrismaClientKnownRequestError) ||
          error.code !== 'P2002'
        ) {
          throw error;
        }
        if (attempt)
          throw new ConflictException(
            'Google account conflict. Please try again.',
          );
      }
    }
  }

  async signIn(idToken: string) {
    const { sub, email } = await this.verifier.verify(idToken);
    const key = { provider: 'GOOGLE' as const, providerAccountId: sub };
    return this.resolveRace(() =>
      this.auth.startSession('Signed in with Google.', async (tx) => {
        const existing = await tx.user.findUnique({
          where: { email },
          select: { isActive: true },
        });
        const identity = await tx.authIdentity.findUnique({
          where: { provider_providerAccountId: key },
          select: { userId: true },
        });
        const now = new Date();
        if (identity) {
          const [user] = await tx.user.updateManyAndReturn({
            where: { id: identity.userId, isActive: true },
            data: { lastLoginAt: now },
            select: sessionUserSelect,
          });
          if (!user) throw new UnauthorizedException('Account unavailable.');
          return user;
        }

        if (existing) {
          if (!existing.isActive)
            throw new UnauthorizedException('Account unavailable.');
          throw new ConflictException({
            code: 'GOOGLE_LINK_REQUIRED',
            message: 'Sign in with email OTP first, then link Google.',
          });
        }
        return tx.user.create({
          data: {
            email,
            emailVerifiedAt: now,
            lastLoginAt: now,
            authIdentities: { create: { ...key, providerEmail: email } },
          },
          select: sessionUserSelect,
        });
      }),
    );
  }

  async link(userId: string, idToken: string) {
    const { sub, email } = await this.verifier.verify(idToken);
    const key = { provider: 'GOOGLE' as const, providerAccountId: sub };
    return this.resolveRace(() =>
      this.prisma.$transaction(async (tx) => {
        const user = await tx.user.findUnique({
          where: { id: userId },
          select: { email: true, isActive: true },
        });
        if (!user?.isActive)
          throw new UnauthorizedException('Account unavailable.');
        if (user.email !== email)
          throw new ConflictException('Google email must match your account.');
        const owned = await tx.authIdentity.findUnique({
          where: { userId_provider: { userId, provider: 'GOOGLE' } },
          select: { providerAccountId: true },
        });
        if (owned && owned.providerAccountId !== sub) {
          throw new ConflictException(
            'A different Google account is already linked.',
          );
        }
        if (!owned) {
          const claimed = await tx.authIdentity.findUnique({
            where: { provider_providerAccountId: key },
            select: { userId: true },
          });
          if (claimed && claimed.userId !== userId) {
            throw new ConflictException('Google account already linked.');
          }
          if (!claimed) {
            await tx.authIdentity.create({
              data: { userId, ...key, providerEmail: email },
            });
          }
        }
        return { message: 'Google account linked.' };
      }),
    );
  }
}
