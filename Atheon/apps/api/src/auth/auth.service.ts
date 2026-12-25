import {
  Injectable,
  InternalServerErrorException,
  HttpException,
  HttpStatus,
  BadRequestException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Resend } from 'resend';
import { createHmac, randomInt, timingSafeEqual } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service.js';
import { RequestOtpDto } from './dto/request-otp.dto.js';
import { VerifyOtpDto } from './dto/verify-otp.dto.js';
import {
  buildOtpEmailHtml,
  buildOtpEmailText,
} from './templates/otp-email.template.js';

@Injectable()
export class AuthService {
  private readonly resend: Resend;
  private readonly otpSecret: string;
  private readonly emailFrom: string;

  private readonly OTP_EXPIRY_MINUTES = 5;
  private readonly RESEND_COOLDOWN_SECONDS = 60;

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {
    this.resend = new Resend(this.config.getOrThrow<string>('RESEND_API_KEY'));

    this.otpSecret = this.config.getOrThrow<string>('AUTH_OTP_SECRET');

    this.emailFrom = this.config.getOrThrow<string>('AUTH_EMAIL_FROM');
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

  async requestOtp(dto: RequestOtpDto) {
    const email = dto.email.trim().toLowerCase();
    const purpose = dto.purpose;

    // Return a generic response regardless of account eligibility.
    const genericResponse = {
      message:
        'If the request can be processed, a verification code will be sent.',
      expiresIn: this.OTP_EXPIRY_MINUTES * 60,
      resendAfter: this.RESEND_COOLDOWN_SECONDS,
    };

    // Check whether this email is eligible for the requested operation.
    const existingUser = await this.prisma.user.findUnique({
      where: { email },
      select: {
        id: true,
        isActive: true,
      },
    });

    if (purpose === 'SIGNUP' && existingUser) {
      return genericResponse;
    }

    if (purpose === 'LOGIN' && (!existingUser || !existingUser.isActive)) {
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
      const { error } = await this.resend.emails.send({
        from: this.emailFrom,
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

      if (error) {
        throw new Error('Resend email delivery failed.');
      }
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

    // Consume the OTP and perform the account operation atomically.
    const user = await this.prisma.$transaction(async (tx) => {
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

      if (purpose === 'SIGNUP') {
        // Create the account only after successful verification.
        const newUser = await tx.user.create({
          data: {
            email,
            emailVerifiedAt: now,
          },
          select: {
            id: true,
            email: true,
            displayName: true,
            avatarUrl: true,
          },
        });

        await tx.authOtpChallenge.update({
          where: { id: challenge.id },
          data: { userId: newUser.id },
        });

        return newUser;
      }

      // LOGIN: ensure the account still exists and is active.
      const existingUser = await tx.user.findUnique({
        where: { email },
        select: {
          id: true,
          email: true,
          displayName: true,
          avatarUrl: true,
          isActive: true,
        },
      });

      if (!existingUser || !existingUser.isActive) {
        throw new BadRequestException('Invalid or expired verification code.');
      }

      return tx.user.update({
        where: { id: existingUser.id },
        data: { lastLoginAt: now },
        select: {
          id: true,
          email: true,
          displayName: true,
          avatarUrl: true,
        },
      });
    });

    return {
      message: 'Email verified successfully.',
      user,
    };
  }
}
