import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import type { PlatformRole } from '@wedora/shared';

export interface AccessTokenPayload {
  sub: string;
  roles: PlatformRole[];
  iat: number;
  exp: number;
}

const HEADER_B64 = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
const DEFAULT_ACCESS_TTL_SECONDS = 60 * 60 * 2; // 2 hours

/** Signs a compact HMAC-SHA256 JWT access token. */
export function signAccessToken(
  userId: string,
  roles: PlatformRole[],
  secret: string,
  ttlSeconds = DEFAULT_ACCESS_TTL_SECONDS,
): string {
  const now = Math.floor(Date.now() / 1000);
  const payload: AccessTokenPayload = {
    sub: userId,
    roles,
    iat: now,
    exp: now + ttlSeconds,
  };
  const bodyB64 = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const signingInput = `${HEADER_B64}.${bodyB64}`;
  const sig = createHmac('sha256', secret).update(signingInput).digest('base64url');
  return `${signingInput}.${sig}`;
}

/** Verifies an HMAC-SHA256 JWT access token and returns its payload, or null when invalid/expired. */
export function verifyAccessToken(token: string, secret: string): AccessTokenPayload | null {
  const parts = token.split('.');
  if (parts.length !== 3) {
    return null;
  }
  const [header, body, sig] = parts;
  if (!header || !body || !sig) {
    return null;
  }

  const expectedSig = createHmac('sha256', secret).update(`${header}.${body}`).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(body, 'base64url').toString('utf8'),
    ) as AccessTokenPayload;
    if (
      typeof parsed.sub !== 'string' ||
      !Array.isArray(parsed.roles) ||
      typeof parsed.exp !== 'number'
    ) {
      return null;
    }
    const now = Math.floor(Date.now() / 1000);
    if (parsed.exp <= now) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function generateRefreshToken(): string {
  return randomBytes(32).toString('base64url');
}

export function hashOpaqueToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}
