import type { Session } from './secure-auth';
import type { createSessionAccess } from './session-access';

export function bindAccountRequest(
  userId: string | undefined,
  current: () => Session | null,
  authorized: ReturnType<typeof createSessionAccess>,
  send: <T>(path: string, options: RequestInit) => Promise<T>,
) {
  return async function request<T>(path: string, options: RequestInit = {}) {
    const session = current();
    if (!session || session.user.id !== userId) throw new Error('Account changed. Sign in again.');
    const data = await authorized(session, (token) => {
      const headers = new Headers(options.headers);
      headers.set('Authorization', `Bearer ${token}`);
      return send<T>(path, { ...options, headers });
    });
    if (current()?.user.id !== userId) throw new Error('Account changed. Sign in again.');
    return data;
  };
}
