import { Platform } from 'react-native';
import { onboardingClient } from './onboarding';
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

async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const url = `${API_BASE_URL}${path}`;
  let response: Response;

  try {
    response = await fetch(url, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...(options.headers ?? {}),
      },
    });
  } catch {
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

export type DailyQuest = {
  kind: 'log_meal' | 'log_water' | 'log_session';
  title: string;
  xp: number;
  coins: number;
  done: boolean;
};
export type DailyQuests = { date: string; resetsAt: string; quests: DailyQuest[]; xp: number; coins: number };
export const dailyQuestsApi = {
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
  today(token: string) {
    return apiRequest<MealRow[]>('/nutrition/day-entries', { headers: { Authorization: `Bearer ${token}` } });
  },
  add(token: string, meal: Pick<MealRow, 'mealType' | 'name' | 'calories' | 'proteinGrams' | 'carbsGrams' | 'fatGrams'> & { consumedAt?: string; quantityUnit?: string }) {
    return apiRequest<MealRow>('/meals', { method: 'POST', headers: { Authorization: `Bearer ${token}` }, body: JSON.stringify(meal) });
  },
  remove(token: string, id: string) {
    return apiRequest<void>(`/meals/${encodeURIComponent(id)}`, { method: 'DELETE', headers: { Authorization: `Bearer ${token}` } });
  },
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

  getDailyActivity(accessToken: string) {
    return apiRequest<{ activity: { steps: number | null } | null }>('/activity/daily', {
      method: 'GET',
      headers: { Authorization: `Bearer ${accessToken}` },
    });
  },

  syncActivity(accessToken: string, steps: number) {
    return apiRequest<unknown>('/activity/sync', {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}` },
      body: JSON.stringify({ source: 'manual', steps: Math.max(0, Math.round(steps)) }),
    });
  },

  getDailyHydration(accessToken: string) {
    return apiRequest<{ totalMl?: number; amountMl?: number } | null>(
      '/hydration/daily',
      {
        method: 'GET',
        headers: { Authorization: `Bearer ${accessToken}` },
      },
    );
  },

  logHydration(accessToken: string, amountMl: number) {
    return apiRequest<unknown>('/hydration', {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}` },
      body: JSON.stringify({
        source: 'manual',
        amountMl: Math.max(1, Math.min(10000, Math.round(amountMl))),
      }),
    });
  },

  getRecoveryHistory(accessToken: string, limit = 1) {
    return apiRequest<
      | { items?: { sleepMinutes?: number | null; soreness?: number | null }[] }
      | { sleepMinutes?: number | null; soreness?: number | null }[]
    >(`/recovery/history?limit=${limit}`, {
      method: 'GET',
      headers: { Authorization: `Bearer ${accessToken}` },
    });
  },

  logRecovery(
    accessToken: string,
    payload: { sleepMinutes?: number | null; soreness?: number | null },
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
  finishWorkoutSession() {
    // TODO: connect API -> POST /api/v1/workouts (log_workout)
  },
  acceptOverloadSuggestion(_nextWeightKg: number) {
    // TODO: connect API -> get_workout_history / update planned working weight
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
