import {
  Injectable,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { isEmail } from 'class-validator';
import { OAuth2Client } from 'google-auth-library';

@Injectable()
export class GoogleTokenVerifier {
  private readonly client = new OAuth2Client();
  private readonly audience: string[];

  constructor(config: ConfigService) {
    this.audience = (config.get<string>('GOOGLE_CLIENT_IDS') ?? '')
      .split(',')
      .map((id) => id.trim())
      .filter(Boolean);
  }

  async verify(idToken: string) {
    if (!this.audience.length) {
      throw new ServiceUnavailableException(
        'Google sign-in is not configured.',
      );
    }
    try {
      const ticket = await this.client.verifyIdToken({
        idToken,
        audience: this.audience,
      });
      const p = ticket.getPayload();
      if (
        !p ||
        !['accounts.google.com', 'https://accounts.google.com'].includes(
          p.iss,
        ) ||
        !Number.isFinite(p.exp) ||
        p.exp <= Date.now() / 1000 ||
        typeof p.sub !== 'string' ||
        !p.sub.trim() ||
        p.sub.length > 255 ||
        p.email_verified !== true ||
        typeof p.email !== 'string'
      )
        throw new Error();
      const email = p.email.trim().toLowerCase();
      if (email.length > 320 || !isEmail(email)) throw new Error();
      return { sub: p.sub, email };
    } catch {
      // Library errors may include the submitted ID token.
      throw new UnauthorizedException('Invalid Google ID token.');
    }
  }
}
