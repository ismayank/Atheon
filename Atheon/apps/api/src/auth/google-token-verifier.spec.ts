import { ConfigService } from '@nestjs/config';
import { OAuth2Client } from 'google-auth-library';
import { CertificateFormat } from 'google-auth-library/build/src/auth/oauth2client.js';
import { generateKeyPairSync, sign } from 'node:crypto';
import { GoogleTokenVerifier } from './google-token-verifier.js';

describe('Google ID token verification', () => {
  const { publicKey, privateKey } = generateKeyPairSync('rsa', {
    modulusLength: 2048,
  });
  const verifier = new GoogleTokenVerifier(
    new ConfigService({ GOOGLE_CLIENT_IDS: 'web-test, android-test' }),
  );
  const now = Math.floor(Date.now() / 1000);

  function token(claims: Record<string, unknown> = {}) {
    const encode = (v: unknown) =>
      Buffer.from(JSON.stringify(v)).toString('base64url');
    const input = `${encode({ alg: 'RS256', kid: 'fixture' })}.${encode({
      iss: 'https://accounts.google.com',
      sub: 'google-subject',
      aud: 'android-test',
      iat: now - 10,
      exp: now + 600,
      email: 'Member@Example.test',
      email_verified: true,
      ...claims,
    })}`;
    return `${input}.${sign('RSA-SHA256', Buffer.from(input), privateKey).toString('base64url')}`;
  }

  beforeEach(() => {
    vi.spyOn(
      OAuth2Client.prototype,
      'getFederatedSignonCertsAsync',
    ).mockResolvedValue({
      certs: {
        fixture: publicKey.export({ format: 'pem', type: 'spki' }).toString(),
      },
      format: CertificateFormat.PEM,
    });
  });
  afterEach(() => vi.restoreAllMocks());

  it('accepts a valid signed token from an allowed audience', async () => {
    await expect(verifier.verify(token())).resolves.toEqual({
      email: 'member@example.test',
      sub: 'google-subject',
    });
  });

  it.each([
    { aud: 'other-app' },
    { iss: 'https://example.test' },
    { exp: now - 1 },
    { sub: '' },
    { email_verified: false },
    { email_verified: 'true' },
    { email: '' },
  ])('rejects invalid claims %j', async (claims) => {
    await expect(verifier.verify(token(claims))).rejects.toMatchObject({
      status: 401,
    });
  });

  it('rejects an invalid signature without returning the token', async () => {
    const invalid = token().replace(/\.[^.]+$/, '.aW52YWxpZA');
    await expect(verifier.verify(invalid)).rejects.toMatchObject({
      status: 401,
      message: 'Invalid Google ID token.',
    });
  });

  it('reports missing configuration without requesting certificates', async () => {
    const disabled = new GoogleTokenVerifier(
      new ConfigService({ GOOGLE_CLIENT_IDS: ' , ' }),
    );
    await expect(disabled.verify('fixture')).rejects.toMatchObject({
      status: 503,
    });
    expect(
      OAuth2Client.prototype.getFederatedSignonCertsAsync,
    ).not.toHaveBeenCalled();
  });
});
