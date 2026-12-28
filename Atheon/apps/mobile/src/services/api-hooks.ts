import { Platform } from 'react-native';
import type { FoodDbItem } from '@/data/mock-data';
import { onboardingClient } from './onboarding';
import type { TrainingSession, WeeklyReport } from './workout';
import { createSessionAccess } from './session-access';
import { secureAuthStorage, type Session } from './secure-auth';
export type { OnboardingInput, OnboardingSnapshot } from './onboarding';
export { equipment as equipmentOptions } from './onboarding';

const DEFAULT_API_BASE = Platform.select({
  android: 'http://10.0.2.2:3000/api/v1',
  default: 'http://localhost:3000/api/v1',
});

export const API_BASE_URL = (
  process.env.EXPO_PUBLIC_API_URL ?? DEFAULT_API_BASE
).replace(/\/+$/, '');

export type AuthPurpose = 'SIGNUP' | 'LOGIN';

export type AuthUser = {
  id: string;
  email: string;
  displayName: string | null;
  avatarUrl: string | null;
};

export type AuthTokens = {
  accessToken: string;
  refreshToken: string;
  tokenType: string;
  expiresIn: number;
  refreshTokenExpiresIn: number;
};

export type RequestOtpResponse = {
  message: string;
  expiresIn: number;
  resendAfter: number;
};

export type VerifyOtpResponse = {
  message: string;
  user: AuthUser;
  tokens: AuthTokens;
};

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

type BoundSession = {
  current: Session;
  tokens: Set<string>;
  authorized: ReturnType<typeof createSessionAccess>;
};
let bound: BoundSession | null = null;

export function bindApiSession(initial: Session, rotated: (tokens: AuthTokens) => void, expired: () => Promise<void>) {
  const binding: BoundSession = {
    current: initial, tokens: new Set([initial.tokens.accessToken]),
    authorized: createSessionAccess({
      current: () => bound === binding ? binding.current : null,
      unauthorized: e => e instanceof ApiError && e.status === 401,
      refresh: async token => {
        if (!token) throw new ApiError('Sign in again. Your session cannot be renewed.', 401);
        const { user, tokens } = await authApi.refreshTokens(token);
        return { user, tokens };
      },
      replace: async session => {
        if (!session) { await expired(); return; }
        binding.current = session;
        binding.tokens.add(session.tokens.accessToken);
        rotated(session.tokens);
        await secureAuthStorage.saveSession(JSON.stringify({ user: { ...session.user, avatarUrl: null }, tokens: session.tokens }));
      },
    }),
  };
  bound = binding;
}
export function unbindApiSession() { bound = null; }
export function currentApiSession() { return bound?.current ?? null; }

/** Only first-party API calls use this transport; local file reads and public auth calls do not rotate. */
export async function apiFetch(url: string, options: RequestInit): Promise<Response> {
  const headers = new Headers(options.headers);
  const bearer = headers.get('Authorization');
  if (!bearer) return fetch(url, options);
  const binding = bound;
  if (!url.startsWith(`${API_BASE_URL}/`) || !binding || !bearer.startsWith('Bearer ') || !binding.tokens.has(bearer.slice(7))) {
    throw new ApiError('Session changed. Sign in again.', 401);
  }
  return binding.authorized(binding.current, async token => {
    headers.set('Authorization', `Bearer ${token}`);
    const response = await fetch(url, { ...options, headers });
    if (response.status === 401) throw new ApiError('Invalid or expired access token.', 401);
    if (binding !== bound) throw new ApiError('Account changed.', 401);
    return response;
  });
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const url = `${API_BASE_URL}${path}`;
  let response: Response;

  try {
    const headers = new Headers(options.headers);
    if (!headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
    response = await apiFetch(url, {
      ...options,
      headers,
    });
  } catch (e) {
    if (e instanceof ApiError) throw e;
    throw new ApiError(
      `Cannot reach server at ${API_BASE_URL}. Make sure the API is running.`,
      0,
    );
  }

  let data: unknown = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok) {
    const rawMsg =
      data && typeof data === 'object' && 'message' in data
        ? (data as { message?: string | string[] }).message
        : undefined;
    const message = Array.isArray(rawMsg)
      ? rawMsg[0] ?? 'Request failed.'
      : typeof rawMsg === 'string' && rawMsg.trim().length > 0
        ? rawMsg
        : `Request failed (${response.status}).`;
    throw new ApiError(message, response.status);
  }

  return data as T;
}

export const onboardingApi = onboardingClient(apiRequest);

type PlanSummary = { id: string; name: string };
export const referencePlansApi = {
  list: (token: string) => apiRequest<PlanSummary[]>('/ai/reference-plans', { headers: { Authorization: `Bearer ${token}` } }),
  open: (token: string, id: string) => apiRequest<PlanSummary & { text: string }>(`/ai/reference-plans/${id}`, { headers: { Authorization: `Bearer ${token}` } }),
  save: (token: string, plan: { jobId: string; name: string; text: string }) =>
    apiRequest<PlanSummary>('/ai/reference-plans', { method: 'POST', headers: { Authorization: `Bearer ${token}` }, body: JSON.stringify(plan) }),
};

export type DailyQuest = {
  kind: 'log_meal' | 'log_water' | 'log_session';
  title: string;
  xp: number;
  coins: number;
  done: boolean;
};
export type DailyQuests = { date: string; resetsAt: string; quests: DailyQuest[]; xp: number; coins: number; streakDays: number; longestStreak: number; restDayActive: boolean };
export const dailyQuestsApi = {
  setRest(token: string, date: string, active: boolean) {
    return apiRequest<DailyQuests>(`/quests/rest/${date}${active ? '' : '/cancel'}`, {
      method: 'PUT', headers: { Authorization: `Bearer ${token}` },
    });
  },
  read(token: string) {
    return apiRequest<DailyQuests>('/quests/daily', { headers: { Authorization: `Bearer ${token}` } });
  },
  complete(token: string, date: string, kind: DailyQuest['kind']) {
    return apiRequest<{ awarded: boolean }>(`/quests/daily/${date}/${kind}`, {
      method: 'PUT', headers: { Authorization: `Bearer ${token}` },
    });
  },
};

export const authApi = {
  google(idToken: string) {
    return apiRequest<VerifyOtpResponse>('/auth/google', {
      method: 'POST',
      body: JSON.stringify({ idToken }),
    });
  },

  requestOtp(email: string, purpose: AuthPurpose) {
    return apiRequest<RequestOtpResponse>('/auth/request-otp', {
      method: 'POST',
      body: JSON.stringify({ email: email.trim().toLowerCase(), purpose }),
    });
  },

  verifyOtp(email: string, purpose: AuthPurpose, otp: string) {
    return apiRequest<VerifyOtpResponse>('/auth/verify-otp', {
      method: 'POST',
      body: JSON.stringify({
        email: email.trim().toLowerCase(),
        purpose,
        otp: otp.trim(),
      }),
    });
  },

  refreshTokens(refreshToken: string) {
    return apiRequest<VerifyOtpResponse>('/auth/refresh', {
      method: 'POST',
      body: JSON.stringify({ refreshToken }),
    });
  },

  logout(refreshToken: string) {
    return apiRequest<{ message: string }>('/auth/logout', {
      method: 'POST',
      body: JSON.stringify({ refreshToken }),
    });
  },

  logoutAll(accessToken: string) {
    return apiRequest<{ message: string; sessionsRevoked: number }>(
      '/auth/logout-all',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      },
    );
  },
};

export type ProfileResponse = {
  user: {
    id: string;
    email: string;
    displayName: string | null;
    avatarUrl: string | null;
  };
  profile: {
    dateOfBirth: string | null;
    gender: string | null;
    heightCm: number | null;
    activityLevel: string | null;
  } | null;
};

export type BodyMetricEntry = {
  id: string;
  weightKg: number | null;
  recordedAt: string;
};

export const profileApi = {
  getProfile(accessToken: string) {
    return apiRequest<ProfileResponse>('/profile', {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    });
  },

  updateDisplayName(accessToken: string, displayName: string) {
    return apiRequest<unknown>('/profile', {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({ displayName: displayName.trim() }),
    });
  },

  updateProfile(
    accessToken: string,
    payload: {
      displayName?: string;
      avatarUrl?: string | null;
      dateOfBirth?: string | null;
      heightCm?: number;
      gender?: string;
    },
  ) {
    return apiRequest<{
      message: string;
      user: { displayName: string | null; avatarUrl: string | null };
      profile: {
        dateOfBirth: string | null;
        gender: string | null;
        heightCm: number | null;
        activityLevel: string | null;
      };
    }>('/profile', {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify(payload),
    });
  },
};

type MealRow = {
  id: string; name: string; mealType: 'BREAKFAST' | 'LUNCH' | 'DINNER' | 'SNACK' | 'OTHER';
  consumedAt: string; quantityUnit: string | null;
  calories: number | null; proteinGrams: number | null; carbsGrams: number | null; fatGrams: number | null;
};

export const mealsApi = {
  customFoods(token: string) {
    return apiRequest<FoodDbItem[]>('/food/custom', { headers: { Authorization: `Bearer ${token}` } });
  },
  today(token: string, date: string) {
    return apiRequest<MealRow[]>(`/nutrition/day-entries?date=${date}`, { headers: { Authorization: `Bearer ${token}` } });
  },
  add(token: string, meal: Pick<MealRow, 'mealType' | 'name' | 'calories' | 'proteinGrams' | 'carbsGrams' | 'fatGrams'> & { consumedAt?: string; quantityUnit?: string }, saveToCatalog = false) {
    return apiRequest<MealRow>(saveToCatalog ? '/food/custom/log' : '/meals', { method: 'POST', headers: { Authorization: `Bearer ${token}` }, body: JSON.stringify(meal) });
  },
  remove(token: string, id: string) {
    return apiRequest<void>(`/meals/${encodeURIComponent(id)}`, { method: 'DELETE', headers: { Authorization: `Bearer ${token}` } });
  },
};

export const trainingApi = {
  request<T>(token: string, path: string, method = 'GET', body?: unknown) {
    return apiRequest<T>(path, { method, headers: { Authorization: `Bearer ${token}` }, body: body === undefined ? undefined : JSON.stringify(body) });
  },
  async current(token: string) {
    const active = await this.request<{ session: TrainingSession | null }>(token, '/workouts/active');
    if (active.session) return active.session;
    return (await this.request<TrainingSession[]>(token, '/workouts/history?limit=1'))[0] ?? null;
  },
  weekly(token: string) { return this.request<WeeklyReport>(token, '/analytics/weekly'); },
};

export const wellnessApi = {
  getBodyHistory(accessToken: string, limit = 1) {
    return apiRequest<{ items?: BodyMetricEntry[] } | BodyMetricEntry[]>(
      `/body-metrics/history?limit=${limit}`,
      {
        method: 'GET',
        headers: { Authorization: `Bearer ${accessToken}` },
      },
    );
  },

  logBodyMetric(accessToken: string, payload: { weightKg: number }) {
    return apiRequest<BodyMetricEntry>('/body-metrics', {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}` },
      body: JSON.stringify({ weightKg: payload.weightKg }),
    });
  },

  getDailyActivity(accessToken: string, date: string) {
    return apiRequest<{ activity: { steps: number | null; activeCalories: number | null; distanceMeters: number | null; source: string } | null }>(`/activity/daily?date=${date}`, {
      method: 'GET',
      headers: { Authorization: `Bearer ${accessToken}` },
    });
  },

  syncActivity(accessToken: string, payload: { date: string; source: string; steps?: number | null; activeCalories?: number | null }) {
    return apiRequest<unknown>('/activity/sync', {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}` },
      body: JSON.stringify(payload),
    });
  },

  getDailyHydration(accessToken: string, date: string) {
    return apiRequest<{ totalMl?: number; amountMl?: number } | null>(
      `/hydration/daily?date=${date}`,
      {
        method: 'GET',
        headers: { Authorization: `Bearer ${accessToken}` },
      },
    );
  },

  correctWater(accessToken: string, date: string, amountMl?: number) {
    return apiRequest<{ totalMl: number }>('/hydration/correction', { method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}` },
      body: JSON.stringify({ date, action: amountMl === undefined ? 'reset' : 'subtract', amountMl }) });
  },

  logHydration(accessToken: string, amountMl: number, recordedAt: string, quickAdd = false) {
    return apiRequest<unknown>('/hydration', {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}` },
      body: JSON.stringify({
        source: 'manual',
        recordedAt,
        ...(quickAdd && { quickAdd }),
        amountMl: Math.max(1, Math.min(10000, Math.round(amountMl))),
      }),
    });
  },

  getRecoveryHistory(accessToken: string, date: string) {
    return apiRequest<
      | { items?: { sleepMinutes?: number | null; soreness?: number | null }[] }
      | { sleepMinutes?: number | null; soreness?: number | null }[]
    >(`/recovery/history?from=${date}&to=${date}&limit=1`, {
      method: 'GET',
      headers: { Authorization: `Bearer ${accessToken}` },
    });
  },

  logRecovery(
    accessToken: string,
    payload: { date: string; source?: string; sleepMinutes?: number | null; soreness?: number | null },
  ) {
    return apiRequest<unknown>('/recovery/check-in', {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}` },
      body: JSON.stringify({ source: 'manual', ...payload }),
    });
  },
};

/**
 * Placeholder backend/AI handlers for remaining modules in atehon-journey.html.
 * TODO: Replace each stub with real NestJS API + Sarvam AI calls.
 */
export const apiHooks = {
  sendAuthCode(email: string, purpose: AuthPurpose = 'LOGIN') {
    return authApi.requestOtp(email, purpose);
  },
  continueWithOAuth(_provider: 'google' | 'apple') {
    // TODO: connect API -> OAuth flow
  },
  syncPermissions(_healthConnect: boolean, _microphone: boolean) {
    // TODO: connect native Health Connect & microphone permission requests
  },
  syncActivitySteps() {
    // TODO: connect API -> POST /api/v1/activity/sync (get_daily_activity)
  },
  confirmVoiceMeal() {
    // TODO: connect API -> POST /api/v1/meals (Saaras + log_food)
  },
  addFoodItem(_foodId: string) {
    // TODO: connect API -> GET /api/v1/food/search & POST /api/v1/meals (search_food / log_food)
  },
  logWater(_amountMl: number) {
    // TODO: connect API -> POST /api/v1/hydration
  },
  askCoach(_prompt: string) {
    // TODO: connect API -> POST /api/v1/ai/chat (Sarvam 105B)
  },
  speakCoachReply(_language: 'en' | 'hi') {
    // TODO: connect API -> POST /api/v1/ai/text-to-speech (Bulbul + Mayura)
  },
};
