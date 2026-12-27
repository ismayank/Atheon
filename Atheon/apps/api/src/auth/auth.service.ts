import {
  Injectable,
  Logger,
  ServiceUnavailableException,
  InternalServerErrorException,
  HttpException,
  HttpStatus,
  BadRequestException,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SmtpMailService } from './smtp-mail.service.js';
import {
  createHmac,
  randomInt,
  timingSafeEqual,
  randomBytes,
  createHash,
  randomUUID,
} from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service.js';
import { Prisma } from '../generated/prisma/client.js';
import { RequestOtpDto } from './dto/request-otp.dto.js';
import { VerifyOtpDto } from './dto/verify-otp.dto.js';
import { RefreshTokenDto } from './dto/refresh-token.dto.js';
import {
  buildOtpEmailHtml,
  buildOtpEmailText,
} from './templates/otp-email.template.js';
import { JwtService } from '@nestjs/jwt';

export const sessionUserSelect = {
  id: true,
  email: true,
  displayName: true,
  avatarUrl: true,
} as const;
type SessionUser = Prisma.UserGetPayload<{ select: typeof sessionUserSelect }>;

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);
  private readonly otpSecret: string;

  private readonly OTP_EXPIRY_MINUTES = 5;
  private readonly RESEND_COOLDOWN_SECONDS = 60;
  private readonly REFRESH_TOKEN_EXPIRY_DAYS = 30;

  constructor(
    private readonly prisma: PrismaService,
    config: ConfigService,
    private readonly jwt: JwtService,
    private readonly mail: SmtpMailService,
  ) {
    this.otpSecret = config.getOrThrow<string>('AUTH_OTP_SECRET');
  }

  private generateOtp(): string {
    return randomInt(100000, 1000000).toString();
  }

  private hashOtp(email: string, purpose: string, otp: string): string {
    return createHmac('sha256', this.otpSecret)
      .update(`${email}:${purpose}:${otp}`)
      .digest('hex');
  }

  private verifyOtpHash(
    email: string,
    purpose: string,
    otp: string,
    storedHash: string,
  ): boolean {
    const submittedHash = this.hashOtp(email, purpose, otp);

    const submittedBuffer = Buffer.from(submittedHash, 'hex');
    const storedBuffer = Buffer.from(storedHash, 'hex');

    if (submittedBuffer.length !== storedBuffer.length) {
      return false;
    }

    return timingSafeEqual(submittedBuffer, storedBuffer);
  }

  private async generateAccessToken(userId: string, sessionId: string): Promise<string> {
    return this.jwt.signAsync({
      sub: userId,
      sid: sessionId,
    });
  }

  private generateRefreshToken(): string {
    return randomBytes(64).toString('base64url');
  }

  private hashRefreshToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }

  private async findOtpAccount(email: string) {
    // Retry only this read. Replaying the OTP write or send could deliver two codes.
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.prisma.user.findUnique({
          where: { email },
          select: { id: true, isActive: true },
        });
      } catch (error) {
        if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== 'P1017') {
          throw error;
        }
        if (attempt === 0) {
          this.logger.warn('Database connection closed during OTP account lookup; retrying once.');
          continue;
        }
        this.logger.error('Database connection closed again during OTP account lookup.');
        throw new ServiceUnavailableException('Cannot reach the account database. Please try again shortly.');
      }
    }
  }

  async requestOtp(dto: RequestOtpDto) {
    const email = dto.email.trim().toLowerCase();
    const purpose = dto.purpose;

    const genericResponse = {
      message:
        'If the request can be processed, a verification code will be sent.',
      expiresIn: this.OTP_EXPIRY_MINUTES * 60,
      resendAfter: this.RESEND_COOLDOWN_SECONDS,
    };

    // Check whether this email is eligible for the requested operation.
    const existingUser = await this.findOtpAccount(email);

    if (purpose === 'SIGNUP' && existingUser) {
      return genericResponse;
    }

    if (purpose === 'LOGIN' && !existingUser) {
      throw new NotFoundException('No account found for this email. Check the address or choose Create Account.');
    }
    if (purpose === 'LOGIN' && !existingUser?.isActive) {
      return genericResponse;
    }
    const now = new Date();

    // Only active, unexpired challenges should enforce the cooldown.
    const latestChallenge = await this.prisma.authOtpChallenge.findFirst({
      where: {
        email,
        purpose,
        consumedAt: null,
        expiresAt: { gt: now },
      },
      orderBy: {
        createdAt: 'desc',
      },
      select: {
        createdAt: true,
      },
    });

    if (latestChallenge) {
      const elapsedSeconds =
        (now.getTime() - latestChallenge.createdAt.getTime()) / 1000;

      if (elapsedSeconds < this.RESEND_COOLDOWN_SECONDS) {
        throw new HttpException(
          'Please wait before requesting another OTP.',
          HttpStatus.TOO_MANY_REQUESTS,
        );
      }
    }

    const otp = this.generateOtp();
    const codeHash = this.hashOtp(email, purpose, otp);

    const expiresAt = new Date(
      now.getTime() + this.OTP_EXPIRY_MINUTES * 60 * 1000,
    );

    // Persist the new challenge before attempting email delivery.
    const challenge = await this.prisma.authOtpChallenge.create({
      data: {
        email,
        purpose,
        codeHash,
        expiresAt,
        userId: existingUser?.id ?? null,
      },
    });

    try {
      await this.mail.send({
        to: email,
        subject:
          purpose === 'SIGNUP'
            ? 'Welcome to Atheon — Verify your email'
            : 'Your Atheon sign-in code',
        html: buildOtpEmailHtml({
          otp,
          purpose,
          expiryMinutes: this.OTP_EXPIRY_MINUTES,
        }),
        text: buildOtpEmailText({
          otp,
          purpose,
          expiryMinutes: this.OTP_EXPIRY_MINUTES,
        }),
      });
    } catch {
      // Invalidate the challenge if email delivery fails.
      await this.prisma.authOtpChallenge.update({
        where: { id: challenge.id },
        data: { consumedAt: new Date() },
      });

      throw new InternalServerErrorException(
        'Unable to send verification email.',
      );
    }

    // Invalidate older challenges only after successful delivery.
    await this.prisma.authOtpChallenge.updateMany({
      where: {
        email,
        purpose,
        id: { not: challenge.id },
        consumedAt: null,
      },
      data: {
        consumedAt: new Date(),
      },
    });

    return genericResponse;
  }

  async verifyOtp(dto: VerifyOtpDto) {
    const email = dto.email.trim().toLowerCase();
    const purpose = dto.purpose;
    const now = new Date();

    // Fetch the latest unconsumed challenge.
    const challenge = await this.prisma.authOtpChallenge.findFirst({
      where: {
        email,
        purpose,
        consumedAt: null,
      },
      orderBy: {
        createdAt: 'desc',
      },
    });

    if (!challenge) {
      throw new BadRequestException('Invalid or expired verification code.');
    }

    // Check expiry.
    if (challenge.expiresAt <= now) {
      throw new BadRequestException('Invalid or expired verification code.');
    }

    // Check attempt limit.
    if (challenge.attempts >= challenge.maxAttempts) {
      throw new BadRequestException(
        'Maximum verification attempts exceeded. Request a new code.',
      );
    }

    // Verify the submitted OTP.
    const isValid = this.verifyOtpHash(
      email,
      purpose,
      dto.otp,
      challenge.codeHash,
    );

    if (!isValid) {
      // Atomically increment attempts without exceeding the limit.
      await this.prisma.authOtpChallenge.updateMany({
        where: {
          id: challenge.id,
          consumedAt: null,
          expiresAt: { gt: now },
          attempts: { lt: challenge.maxAttempts },
        },
        data: {
          attempts: { increment: 1 },
        },
      });

      throw new BadRequestException('Invalid or expired verification code.');
    }

    return this.startSession('Email verified successfully.', async (tx) => {
      const consumed = await tx.authOtpChallenge.updateMany({
        where: {
          id: challenge.id,
          consumedAt: null,
          expiresAt: { gt: now },
          attempts: { lt: challenge.maxAttempts },
        },
        data: {
          consumedAt: now,
        },
      });

      // Another request may already have consumed this challenge.
      if (consumed.count !== 1) {
        throw new BadRequestException('Invalid or expired verification code.');
      }

      let authenticatedUser: SessionUser;

      if (purpose === 'SIGNUP') {
        // Create the account only after successful verification.
        try {
          authenticatedUser = await tx.user.create({
            data: { email, emailVerifiedAt: now },
            select: sessionUserSelect,
          });
        } catch (error) {
          // A concurrent signup may have claimed the email since OTP issuance.
          if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
            throw new BadRequestException('Invalid or expired verification code.');
          }
          throw error;
        }

        await tx.authOtpChallenge.update({
          where: { id: challenge.id },
          data: { userId: authenticatedUser.id },
        });
      } else {
        // LOGIN: ensure the account still exists and is active.
        const existingUser = await tx.user.findUnique({
          where: { email },
          select: { ...sessionUserSelect, isActive: true },
        });

        if (!existingUser || !existingUser.isActive) {
          throw new BadRequestException(
            'Invalid or expired verification code.',
          );
        }

        authenticatedUser = await tx.user.update({
          where: { id: existingUser.id },
          data: { lastLoginAt: now },
          select: sessionUserSelect,
        });
      }

      return authenticatedUser;
    });
  }

  async startSession(
    message: string,
    authenticate: (tx: Prisma.TransactionClient) => Promise<SessionUser>,
  ) {
    const refreshToken = this.generateRefreshToken();
    const sessionId = randomUUID();
    const refreshTokenExpiresIn = this.REFRESH_TOKEN_EXPIRY_DAYS * 24 * 60 * 60;
    const user = await this.prisma.$transaction(async (tx) => {
      const authenticatedUser = await authenticate(tx);
      await tx.authSession.create({
        data: {
          id: sessionId,
          userId: authenticatedUser.id,
          refreshTokenHash: this.hashRefreshToken(refreshToken),
          tokenFamilyId: randomUUID(),
          expiresAt: new Date(Date.now() + refreshTokenExpiresIn * 1000),
        },
      });

      return authenticatedUser;
    });

    // Generate the access JWT after the transaction succeeds.
    const accessToken = await this.generateAccessToken(user.id, sessionId);

    return {
      message,
      user,
      tokens: {
        accessToken,
        refreshToken,
        tokenType: 'Bearer',
        expiresIn: 15 * 60,
        refreshTokenExpiresIn,
      },
    };
  }

  async refreshTokens(dto: RefreshTokenDto) {
    const now = new Date();
    const oldTokenHash = this.hashRefreshToken(dto.refreshToken);

    // Find the session associated with the supplied refresh token.
    const session = await this.prisma.authSession.findUnique({
      where: {
        refreshTokenHash: oldTokenHash,
      },
      select: {
        id: true,
        userId: true,
        expiresAt: true,
        revokedAt: true,
        user: {
          select: {
            id: true,
            email: true,
            displayName: true,
            avatarUrl: true,
            isActive: true,
          },
        },
      },
    });

    if (
      !session ||
      session.revokedAt ||
      session.expiresAt <= now ||
      !session.user.isActive
    ) {
      throw new UnauthorizedException('Invalid or expired refresh token.');
    }

    // Generate the replacement token pair.
    const newRefreshToken = this.generateRefreshToken();
    const newRefreshTokenHash = this.hashRefreshToken(newRefreshToken);

    // Atomically replace the old hash.
    // Only one concurrent request can successfully rotate this token.
    const updated = await this.prisma.authSession.updateMany({
      where: {
        id: session.id,
        refreshTokenHash: oldTokenHash,
        revokedAt: null,
        expiresAt: { gt: now },
      },
      data: {
        refreshTokenHash: newRefreshTokenHash,
        lastUsedAt: now,
      },
    });

    if (updated.count !== 1) {
      throw new UnauthorizedException('Invalid or expired refresh token.');
    }

    const accessToken = await this.generateAccessToken(session.userId, session.id);

    return {
      message: 'Tokens refreshed successfully.',
      user: {
        id: session.user.id,
        email: session.user.email,
        displayName: session.user.displayName,
        avatarUrl: session.user.avatarUrl,
      },
      tokens: {
        accessToken,
        refreshToken: newRefreshToken,
        tokenType: 'Bearer',
        expiresIn: 15 * 60,
        refreshTokenExpiresIn: Math.floor(
          (session.expiresAt.getTime() - now.getTime()) / 1000,
        ),
      },
    };
  }

  async logout(dto: RefreshTokenDto) {
    const refreshTokenHash = this.hashRefreshToken(dto.refreshToken);

    await this.prisma.authSession.updateMany({
      where: {
        refreshTokenHash,
        revokedAt: null,
      },
      data: {
        revokedAt: new Date(),
      },
    });

    return {
      message: 'Logged out successfully.',
    };
  }

  async logoutAll(userId: string) {
    const result = await this.prisma.authSession.updateMany({
      where: {
        userId,
        revokedAt: null,
      },
      data: {
        revokedAt: new Date(),
      },
    });

    return {
      message: 'Logged out from all devices successfully.',
      sessionsRevoked: result.count,
    };
  }
}
