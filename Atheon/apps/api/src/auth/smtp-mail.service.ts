import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { isEmail } from 'class-validator';
import nodemailer from 'nodemailer';

@Injectable()
export class SmtpMailService {
  private readonly logger = new Logger(SmtpMailService.name);
  private readonly transport;
  private readonly sender: string;

  constructor(config: ConfigService) {
    const required = (key: string) => {
      const value = config.getOrThrow<string>(key);
      if (!value.trim()) throw new Error(`${key} must not be blank.`);
      return value;
    };
    const host = required('SMTP_HOST').trim();
    const portValue = required('SMTP_PORT').trim();
    const port = Number(portValue);
    if (!/^\d+$/.test(portValue) || port < 1 || port > 65535) {
      throw new Error('SMTP_PORT must be a valid TCP port.');
    }
    const secure = required('SMTP_SECURE').trim().toLowerCase();
    if (
      !['true', 'false'].includes(secure) ||
      (port === 465 && secure !== 'true')
    ) {
      throw new Error(
        'SMTP_SECURE must be true or false, and true for port 465.',
      );
    }
    this.sender = required('AUTH_EMAIL_FROM').trim();
    if (!isEmail(this.sender))
      throw new Error('AUTH_EMAIL_FROM must be a single email address.');
    this.transport = nodemailer.createTransport({
      host,
      port,
      secure: secure === 'true',
      requireTLS: secure === 'false',
      connectionTimeout: 10000,
      greetingTimeout: 10000,
      auth: {
        user: required('SMTP_USER').trim(),
        pass: required('SMTP_APP_PASSWORD'),
      },
    });
  }

  async send(message: {
    to: string;
    subject: string;
    html: string;
    text: string;
  }) {
    const mail = {
      ...message,
      from: { name: 'Atheon', address: this.sender },
    };
    for (let attempt = 0; ; attempt++) {
      try {
        const receipt = await this.transport.sendMail(mail);
        if (!receipt.accepted.length)
          throw new Error('SMTP did not accept the recipient.');
        return;
      } catch (error) {
        const code =
          error instanceof Error && 'code' in error ? error.code : undefined;
        const timeout =
          error instanceof Error && 'timeoutType' in error
            ? error.timeoutType
            : undefined;
        // CONN alone is ambiguous: Nodemailer also uses it for disconnects after DATA.
        const beforeDelivery =
          code === 'EDNS' ||
          (code === 'ETIMEDOUT' &&
            (timeout === 'CONNECT_TIMEOUT' ||
              timeout === 'GREETING_TIMEOUT')) ||
          (code === 'ESOCKET' &&
            error instanceof Error &&
            (('syscall' in error && error.syscall === 'connect') ||
              error.message.includes(
                'before secure TLS connection was established',
              )));
        if (attempt === 0 && beforeDelivery) {
          this.logger.warn(
            'SMTP connection failed before delivery; retrying once.',
          );
          continue;
        }
        const category =
          code === 'EAUTH'
            ? 'authentication'
            : beforeDelivery
              ? 'connection setup'
              : code === 'ESOCKET' ||
                  code === 'ECONNECTION' ||
                  code === 'ETIMEDOUT'
                ? 'connection interrupted'
                : 'delivery';
        this.logger.error(`OTP email failed: SMTP ${category}.`);
        throw error;
      }
    }
  }
}
