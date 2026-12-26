import type { Session } from './secure-auth';

type SessionAccessOptions = {
  current: () => Session | null;
  refresh: (token: string) => Promise<Session>;
  replace: (session: Session | null) => Promise<void>;
  unauthorized: (error: unknown) => boolean;
};

/** Coalesce concurrent 401s: a rotating refresh token can only be used once. */
export function createSessionAccess({
  current,
  refresh,
  replace,
  unauthorized,
}: SessionAccessOptions) {
  let pending: { session: Session; result: Promise<Session> } | undefined;

  async function rotate(old: Session) {
    let renewed: Session;
    try {
      renewed = await refresh(old.tokens.refreshToken);
    } catch (e) {
      if (current() === old && unauthorized(e)) await replace(null);
      throw e;
    }
    if (current() !== old || renewed.user.id !== old.user.id)
      throw new Error('Account changed. Sign in again.');
    await replace(renewed);
    return renewed;
  }

  return async function authorized<T>(s: Session, request: (token: string) => Promise<T>) {
    try {
      return await request(s.tokens.accessToken);
    } catch (e) {
      if (!unauthorized(e)) throw e;
      let latest = current();
      if (latest === s) {
        if (pending?.session !== s) pending = { session: s, result: rotate(s) };
        const rotation = pending;
        try {
          latest = await rotation.result;
        } finally {
          if (pending === rotation) pending = undefined;
        }
      }
      if (!latest || latest.user.id !== s.user.id || current() !== latest) throw e;
      return request(latest.tokens.accessToken);
    }
  };
}
