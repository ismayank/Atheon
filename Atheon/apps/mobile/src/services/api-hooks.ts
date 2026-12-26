import { Platform } from 'react-native';

const DEFAULT_API_BASE = Platform.select({
  web: __DEV__ ? '/api/v1' : 'http://localhost:3000/api/v1',
  android: 'http://10.0.2.2:3000/api/v1',
  default: 'http://localhost:3000/api/v1',
});

export const API_BASE_URL = (
  process.env.EXPO_PUBLIC_API_URL ?? DEFAULT_API_BASE
).replace(/\/+$/, '');

export type AuthPurpose = 'SIGNUP' | 'LOGIN';

export const equipmentOptions = ['NONE', 'DUMBBELL', 'BARBELL', 'KETTLEBELL', 'RESISTANCE_BAND', 'MACHINE', 'CABLE', 'BENCH', 'PULL_UP_BAR', 'TREADMILL', 'STATIONARY_BIKE', 'OTHER'] as const;
export type Preferences = {
  unitSystem: 'METRIC' | 'IMPERIAL';
  dietaryPreferences: string[];
  allergies: string[];
  availableEquipment: (typeof equipmentOptions[number])[];
  timezone: string | null;
};
export type OnboardingInput = {
  settings: Preferences;
  goal: 'bulking' | 'cutting' | 'maintenance';
  targets: { kcal: number; p: number; c: number; f: number; stepGoal: number; waterGoalL: number };
};
export type OnboardingSnapshot = {
  completed: boolean;
  settings: Preferences;
  goal: OnboardingInput['goal'] | null;
  targets: OnboardingInput['targets'] | null;
};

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
  code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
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
    response = await fetch(url, { ...options, headers });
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
    const code = data && typeof data === 'object' && 'code' in data && typeof data.code === 'string'
      ? data.code : undefined;
    throw new ApiError(message, response.status, code);
  }

  return data as T;
}

export const authApi = {
  google(idToken: string) {
    return apiRequest<VerifyOtpResponse>('/auth/google', {
      method: 'POST', body: JSON.stringify({ idToken }),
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

export const profileApi = {
  updateDisplayName(accessToken: string, displayName: string) {
    return apiRequest<unknown>('/profile', {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({ displayName: displayName.trim() }),
    });
  },
};

export const onboardingApi = {
  read(token: string) {
    return apiRequest<OnboardingSnapshot>('/onboarding', { headers: { Authorization: `Bearer ${token}` } });
  },
  save(token: string, input: OnboardingInput) {
    return apiRequest<OnboardingSnapshot>('/onboarding', {
      method: 'PUT', headers: { Authorization: `Bearer ${token}` }, body: JSON.stringify(input),
    });
  },
};
