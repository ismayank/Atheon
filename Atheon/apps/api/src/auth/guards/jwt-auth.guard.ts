import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { Request } from 'express';
import { PrismaService } from '../../prisma/prisma.service.js';

interface AuthenticatedRequest extends Request {
  user?: {
    sub: string;
    sid?: string;
  };
}

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(private readonly jwt: JwtService, private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context
      .switchToHttp()
      .getRequest<AuthenticatedRequest>();

    const authHeader = request.headers.authorization;
    const [scheme, token] = authHeader?.split(' ') ?? [];

    if (scheme !== 'Bearer' || !token) {
      throw new UnauthorizedException('Access token is required.');
    }

    let userId: string;
    let sessionId: string | undefined;
    try {
      const payload = await this.jwt.verifyAsync<{ sub?: string; sid?: string }>(token);

      if (!payload.sub) {
        throw new UnauthorizedException('Invalid access token.');
      }

      userId = payload.sub;
      sessionId = payload.sid;
    } catch {
      throw new UnauthorizedException('Invalid or expired access token.');
    }
    const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { isActive: true } });
    if (!user?.isActive) throw new UnauthorizedException('Account is no longer active.');
    request.user = { sub: userId, sid: sessionId };
    return true;
  }
}