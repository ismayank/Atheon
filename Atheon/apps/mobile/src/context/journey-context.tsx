import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import {
  FoodDbItem,
  GOAL_PRESETS,
  GoalKey,
  LoggedMealItem,
} from '@/data/mock-data';
import { useAccountMeals } from '@/hooks/use-account-meals';
import { useAccountWorkout } from '@/hooks/use-account-workout';
import { activateReminderOwner } from '@/services/reminders';
import { useAccountDay } from '@/hooks/use-account-day';
import { useDeviceConsent } from '@/hooks/use-device-consent';
import { accountDate } from '@/services/account-day';
import { wellnessDay } from '@/services/wellness-day';
import {
  authApi,
  bindApiSession,
  currentApiSession,
  unbindApiSession,
  AuthPurpose,
  AuthTokens,
  AuthUser,
  profileApi,
  wellnessApi,
} from '@/services/api-hooks';
import { HealthSummary } from '@/services/permissions';
import type { SarvamLanguageCode } from '@/services/sarvam-ai';
import { secureAuthStorage } from '@/services/secure-auth';
import { offlineStorage } from '@/services/storage';
import { useOnboarding } from './use-onboarding';
import type { Targets } from '@/services/onboarding';

export type TargetsConfig = {
  kcal: number;
  p: number;
  c: number;
  f: number;
  workoutDays: number;
  stepGoal: number;
  waterGoalL: number;
};

export type ProfileDetails = {
  displayName: string;
  age: string;
  heightCm: string;
  weightKg: string;
};

const DEFAULT_PROFILE_DETAILS: ProfileDetails = {
  displayName: '',
  age: '',
  heightCm: '',
  weightKg: '',
};

function ageFromDob(dob: string | null | undefined): string {
  if (!dob || !/^\d{4}-\d{2}-\d{2}$/.test(dob)) return '';
  const birthYear = Number(dob.slice(0, 4));
  const birthMonth = Number(dob.slice(5, 7));
  const birthDay = Number(dob.slice(8, 10));
  const now = new Date();
  let age = now.getFullYear() - birthYear;
  const m = now.getMonth() + 1;
  if (m < birthMonth || (m === birthMonth && now.getDate() < birthDay)) age -= 1;
  return age >= 10 && age <= 120 ? String(age) : '';
}

function dobFromAge(ageStr: string): string | null {
  const n = Number(ageStr);
  if (!Number.isFinite(n) || n < 10 || n > 120) return null;
  const birthYear = new Date().getFullYear() - Math.round(n);
  return `${birthYear}-01-01`;
}

type JourneyContextValue = ReturnType<typeof useAccountWorkout> & {
  // Auth
  email: string;
  setEmail: (v: string) => void;
  otpChallenge: { email: string; purpose: AuthPurpose } | null;
  setOtpChallenge: (c: { email: string; purpose: AuthPurpose } | null) => void;
  authUser: AuthUser | null;
  authTokens: AuthTokens | null;
  setAuthSession: (user: AuthUser, tokens: AuthTokens) => Promise<void>;
  clearAuthSession: () => Promise<void>;
  logout: () => Promise<void>;
  logoutAll: () => Promise<void>;

  // Profile (synced with backend API)
  profilePhotoUri: string | null;
  saveProfilePhoto: (uri: string | null) => Promise<void>;
  profileDetails: ProfileDetails;
  profileLoaded: boolean;
  profileError: string;
  sessionRestored: boolean;
  needsProfileSetup: boolean;
  refreshUserFromApi: (accessToken?: string) => Promise<void>;
  saveProfileDetails: (details: ProfileDetails) => Promise<void>;

  // Permissions & Health
  healthConnect: boolean;
  setHealthConnect: (v: boolean) => void;
  healthSummary: HealthSummary | null;
  setHealthSummary: (s: HealthSummary | null) => Promise<boolean>;
  wellnessError: string;
  accountDay: string;
  consentError: string;
  reloadWellness: () => Promise<boolean>;
  distanceMeters: number | null;
  micEnabled: boolean;
  setMicEnabled: (v: boolean) => void;

  // Goal & Editable Targets
  onboarding: ReturnType<typeof useOnboarding>;
  goal: GoalKey;
  setGoal: (g: GoalKey) => void;
  targets: TargetsConfig;
  updateTarget: (key: keyof Targets, value: number) => void;

  // Live Workout

  // Steps
  steps: number;
  addSteps: (delta: number) => void;
  setSteps: (v: number) => void;

  // Food & Nutrition
  foodDb: FoodDbItem[];
  catalogError: string;
  reloadCatalog: () => void;
  loggedMeals: LoggedMealItem[];
  mealsReady: boolean;
  mealsError: string;
  reloadMeals: () => void;
  addMealItem: (item: Omit<LoggedMealItem, 'id'>, saveToCatalog?: boolean) => Promise<void>;
  removeMealItem: (id: string) => Promise<void>;
  nutritionTotals: { kcal: number; p: number; c: number; f: number };

  // Sleep & Recovery
  sleepHours: number;
  setSleepHours: (h: number) => void;
  soreness: 'Low' | 'Moderate' | 'High' | undefined;
  setSoreness: (s: 'Low' | 'Moderate' | 'High') => void;
  readinessScore: number;

  // Hydration
  waterL: number;
  addWaterMl: (ml: number, quickAdd?: boolean) => Promise<boolean>;
  resetWater: () => void;

  // Computed Analytics
  workoutVolumeKg: number;

  // AI Chat & Language
  appLanguage: SarvamLanguageCode;
  setAppLanguage: (lang: SarvamLanguageCode) => void;
};

const JourneyContext = createContext<JourneyContextValue | null>(null);

export function JourneyProvider({ children }: { children: React.ReactNode }) {
  const [email, setEmail] = useState('');
  const [otpChallenge, setOtpChallenge] = useState<{ email: string; purpose: AuthPurpose } | null>(null);
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [authTokens, setAuthTokens] = useState<AuthTokens | null>(null);
  const [sessionKey, setSessionKey] = useState<string>();
  const sessionEpoch = React.useRef(0);
  const [sessionRestored, setSessionRestored] = useState(false);
  const [profileError, setProfileError] = useState('');
  const avatarRevision = React.useRef(0);
  const avatarSession = React.useRef<string | null>(null);
  const [profileDetails, setProfileDetails] = useState<ProfileDetails>(DEFAULT_PROFILE_DETAILS);
  const [profileLoaded, setProfileLoaded] = useState(false);
  const [dateOfBirth, setDateOfBirth] = useState<string | null>(null);

  const consent = useDeviceConsent(authUser?.id);

  const onboarding = useOnboarding(authUser?.id, sessionKey);
  const { goal } = onboarding.draft;
  const targets = useMemo(() => ({ ...onboarding.draft.targets, workoutDays: GOAL_PRESETS[goal].workoutDays }), [onboarding.draft.targets, goal]);

  const workout = useAccountWorkout(sessionKey);
  const { exercises } = workout;

  const timezone = onboarding.draft.settings.timezone;
  const day = useAccountDay(timezone);
  const owner = authUser?.id;
  const daily = useMemo(() => wellnessDay(wellnessApi, sessionKey, day,
    () => currentApiSession()?.user.id === owner && accountDate(timezone) === day), [sessionKey, day, timezone, owner]);
  const wellness = React.useSyncExternalStore(daily.subscribe, daily.get, daily.get);
  const { steps: effectiveSteps, sleepHours, soreness, waterL } = wellness;
  useEffect(() => { if (sessionKey) void daily.reloadWellness(); }, [daily, sessionKey]);

  const meals = useAccountMeals(sessionKey, day, timezone);
  const { loggedMeals } = meals;

  const [appLanguage, setAppLanguageState] = useState<SarvamLanguageCode>('en-IN');

  const refreshUserFromApi = React.useCallback(async (token?: string) => {
    const epoch = sessionEpoch.current;
    const requestedAvatarRevision = avatarRevision.current;
    if (!token) {
      setProfileLoaded(true);
      return;
    }
    try {
      setProfileLoaded(false);
      setProfileError('');
      const [prof, bodyRes] = await Promise.allSettled([
        profileApi.getProfile(token),
        wellnessApi.getBodyHistory(token, 1),
      ]);

      if (epoch !== sessionEpoch.current) return;
      const failed = prof.status === 'rejected' ? prof : bodyRes.status === 'rejected' ? bodyRes : null;
      if (failed) setProfileError(failed.reason instanceof Error ? failed.reason.message : 'Could not load your profile.');
      let nextDetails: ProfileDetails = { ...DEFAULT_PROFILE_DETAILS };
      let nextDisplayName = '';

      if (prof.status === 'fulfilled' && prof.value) {
        const u = prof.value.user;
        const p = prof.value.profile;
        nextDisplayName = u.displayName?.trim() ?? '';
        const dob = p?.dateOfBirth ?? null;
        setDateOfBirth(dob);
        nextDetails = {
          displayName: nextDisplayName,
          age: ageFromDob(dob),
          heightCm: p?.heightCm != null ? String(p.heightCm) : '',
          weightKg: '',
        };
        setAuthUser((prev) =>
          prev && prev.id === u.id && epoch === sessionEpoch.current
            ? {
                ...prev,
                displayName: u.displayName ?? prev.displayName,
                avatarUrl: requestedAvatarRevision === avatarRevision.current ? u.avatarUrl : prev.avatarUrl,
              }
            : prev,
        );
      }

      if (bodyRes.status === 'fulfilled' && bodyRes.value) {
        const list = Array.isArray(bodyRes.value)
          ? bodyRes.value
          : bodyRes.value.items ?? [];
        const latestWeight = list[0]?.weightKg;
        if (latestWeight != null && Number.isFinite(Number(latestWeight))) {
          nextDetails.weightKg = String(latestWeight);
        }
      }

      setProfileDetails((prev) => {
        if (epoch !== sessionEpoch.current) return prev;
        const merged: ProfileDetails = {
          displayName: nextDetails.displayName || prev.displayName,
          age: nextDetails.age || prev.age,
          heightCm: nextDetails.heightCm || prev.heightCm,
          weightKg: nextDetails.weightKg || prev.weightKg,
        };
        return merged;
      });

    } catch (e) {
      if (epoch === sessionEpoch.current) setProfileError(e instanceof Error ? e.message : 'Could not load your profile.');
    } finally {
      if (epoch === sessionEpoch.current) setProfileLoaded(true);
    }
  }, []);

  const clearAuthSession = React.useCallback(async (remindersCleared = false) => {
    unbindApiSession();
    avatarSession.current = null;
    sessionEpoch.current++;
    setSessionRestored(true);
    setAuthUser(null);
    setAuthTokens(null);
    setSessionKey(undefined);
    setOtpChallenge(null);
    setProfileDetails(DEFAULT_PROFILE_DETAILS);
    setDateOfBirth(null);
    setProfileLoaded(true);
    await Promise.all([secureAuthStorage.clearSession(), remindersCleared ? undefined : activateReminderOwner()]);
  }, []);

  // Restore saved session & offline logs in a single parallel batch on startup.
  useEffect(() => {
    let active = true;
    const initialEpoch = sessionEpoch.current;
    void offlineStorage.removeItem('profileDetails');
    // Discard pre-account photos without reading or assigning them to a user.
    void offlineStorage.removeItem('profilePhoto');
    Promise.all([
      secureAuthStorage.loadSession(),
      offlineStorage.getItem<SarvamLanguageCode>('appLanguage', 'en-IN'),
    ]).then(
      ([
        rawSession,
        savedLang,
      ]) => {
        if (!active || initialEpoch !== sessionEpoch.current) return;
        let restoredToken: string | undefined;
        if (rawSession) {
          try {
            const parsed = JSON.parse(rawSession) as { user: AuthUser; tokens: AuthTokens };
            if (parsed?.user?.id && parsed.user.email && parsed?.tokens?.accessToken) {
              sessionEpoch.current++;
              avatarSession.current = parsed.tokens.accessToken;
              bindApiSession(parsed, setAuthTokens, clearAuthSession);
              setSessionKey(parsed.tokens.accessToken);
              setAuthUser({ ...parsed.user, avatarUrl: null });
              setAuthTokens(parsed.tokens);
              setEmail(parsed.user.email);
              restoredToken = parsed.tokens.accessToken;
            }
          } catch {
            // Ignore corrupt session
          }
        }
        setAppLanguageState(savedLang);
        setSessionRestored(true);
        if (restoredToken) {
          void activateReminderOwner(currentApiSession()?.user.id).catch(() => setProfileError('Could not reconcile device reminders.'));
          void refreshUserFromApi(restoredToken);
        } else {
          void activateReminderOwner().catch(() => setProfileError('Could not clear device reminders.'));
          setProfileLoaded(true);
        }
      },
    );
    return () => {
      active = false;
    };
  }, [refreshUserFromApi, clearAuthSession]);

  const setAppLanguage = (lang: SarvamLanguageCode) => {
    setAppLanguageState(lang);
    offlineStorage.setItem('appLanguage', lang);
  };

  const setGoal = onboarding.setGoal;
  const updateTarget = (key: keyof Targets, value: number) => onboarding.edit({ targets: { ...onboarding.get().draft.targets, [key]: value } });

  const nutritionTotals = useMemo(() => {
    return loggedMeals.reduce(
      (acc, m) => ({
        kcal: acc.kcal + m.kcal,
        p: acc.p + m.p,
        c: acc.c + m.c,
        f: acc.f + m.f,
      }),
      { kcal: 0, p: 0, c: 0, f: 0 },
    );
  }, [loggedMeals]);

  const workoutVolumeKg = useMemo(() => {
    return Math.round(100 *
      exercises.reduce(
        (sum, ex) =>
          sum + ex.sets.reduce((s, set) => s + (set.done ? set.weightKg * set.reps : 0), 0),
        0,
      ),
    ) / 100;
  }, [exercises]);

  const readinessScore = useMemo(() => {
    if (!sleepHours) return 0;
    const sleepScore = Math.min(100, (sleepHours / 8) * 100);
    const hydrationBonus = Math.min(10, (waterL / Math.max(1, targets.waterGoalL)) * 10);
    const sorenessPenalty = soreness === 'High' ? 18 : soreness === 'Moderate' ? 8 : 0;
    return Math.max(25, Math.min(99, Math.round(sleepScore * 0.88 + hydrationBonus - sorenessPenalty)));
  }, [sleepHours, waterL, targets.waterGoalL, soreness]);

  const setAuthSession = async (user: AuthUser, tokens: AuthTokens) => {
    await activateReminderOwner(user.id);
    await secureAuthStorage.saveSession(JSON.stringify({ user: { ...user, avatarUrl: null }, tokens }));
    bindApiSession({ user, tokens }, setAuthTokens, clearAuthSession);
    setSessionKey(tokens.accessToken);
    avatarSession.current = tokens.accessToken;
    sessionEpoch.current++;
    setSessionRestored(true);
    setProfileDetails(DEFAULT_PROFILE_DETAILS);
    setDateOfBirth(null);
    setAuthUser(user);
    setAuthTokens(tokens);
    setEmail(user.email);
    setProfileLoaded(false);
    void refreshUserFromApi(tokens.accessToken);
  };

  const logout = async () => {
    const session = currentApiSession();
    const refreshToken = session?.tokens.refreshToken;
    await activateReminderOwner();
    if (currentApiSession()?.user.id !== session?.user.id) throw new Error('Account changed.');
    await clearAuthSession(true);
    await offlineStorage.clearAll();
    if (refreshToken) {
      try {
        await authApi.logout(refreshToken);
      } catch {
        // Ignore network errors on logout
      }
    }
  };

  const needsProfileSetup = Boolean(
    authUser &&
      profileLoaded &&
      (!(profileDetails.displayName.trim() || authUser.displayName?.trim()) ||
        !profileDetails.age.trim() ||
        !profileDetails.weightKg.trim()),
  );

  const value: JourneyContextValue = {
    email,
    setEmail,
    otpChallenge,
    setOtpChallenge,
    authUser,
    authTokens,
    setAuthSession,
    clearAuthSession,
    logout,
    logoutAll: async () => {
      if (!sessionKey) throw new Error('Sign in first.');
      await authApi.logoutAll(sessionKey);
      await activateReminderOwner();
      if (currentApiSession()?.user.id !== authUser?.id) throw new Error('Account changed.');
      await clearAuthSession(true);
      await offlineStorage.clearAll();
    },
    profilePhotoUri: authUser?.avatarUrl ?? null,
    saveProfilePhoto: async (uri) => {
      if (!authUser || !authTokens) throw new Error('Sign in to change your profile photo.');
      const token = sessionKey;
      if (!token) throw new Error('Sign in to change your profile photo.');
      if (avatarSession.current !== token) throw new Error('Account changed.');
      const { user } = await profileApi.updateProfile(token, { avatarUrl: uri });
      if (avatarSession.current !== token) throw new Error('Account changed.');
      avatarRevision.current++;
      setAuthUser((prev) => prev?.id === authUser.id && avatarSession.current === token
        ? { ...prev, avatarUrl: user.avatarUrl }
        : prev);
    },
    profileDetails,
    profileLoaded,
    profileError,
    sessionRestored,
    needsProfileSetup,
    refreshUserFromApi: (override) => refreshUserFromApi(override ?? authTokens?.accessToken),
    saveProfileDetails: async (details) => {
      const epoch = sessionEpoch.current;
      const cleanName = details.displayName.trim();
      const nextHeight = details.heightCm.trim() ? Number(details.heightCm) : undefined;
      const nextWeight = details.weightKg.trim() ? Number(details.weightKg) : undefined;
      const nextDob =
        details.age.trim() !== profileDetails.age.trim() || !dateOfBirth
          ? dobFromAge(details.age.trim())
          : dateOfBirth;

      const token = authTokens?.accessToken;
      if (!token) throw new Error('Sign in to save your profile.');
      await profileApi.updateProfile(token, {
        ...(cleanName ? { displayName: cleanName } : {}),
        ...(nextDob ? { dateOfBirth: nextDob } : {}),
        ...(nextHeight !== undefined && Number.isFinite(nextHeight) && nextHeight > 0
          ? { heightCm: nextHeight }
          : {}),
      });
      if (epoch !== sessionEpoch.current) throw new Error('Account changed.');
      if (nextWeight !== undefined && Number.isFinite(nextWeight) && nextWeight > 0 && nextWeight !== Number(profileDetails.weightKg)) {
        await wellnessApi.logBodyMetric(token, { weightKg: nextWeight });
      }

      if (epoch !== sessionEpoch.current) throw new Error('Account changed.');
      if (nextDob) setDateOfBirth(nextDob);
      const saved: ProfileDetails = {
        displayName: cleanName,
        age: details.age.trim(),
        heightCm: details.heightCm.trim(),
        weightKg: details.weightKg.trim(),
      };
      setProfileDetails(saved);
      setAuthUser((prev) => prev && epoch === sessionEpoch.current ? { ...prev, displayName: cleanName || prev.displayName } : prev);
    },
    ...consent,
    accountDay: day,
    healthSummary: wellness.healthSummary,
    setHealthSummary: daily.setHealthSummary,
    wellnessError: wellness.wellnessError,
    reloadWellness: daily.reloadWellness,
    distanceMeters: wellness.distanceMeters,
    goal,
    onboarding,
    setGoal,
    targets,
    updateTarget,
    ...workout,
    steps: effectiveSteps,
    addSteps: daily.addSteps,
    setSteps: daily.setSteps,
    ...meals,
    nutritionTotals,
    sleepHours,
    setSleepHours: daily.setSleepHours,
    soreness,
    setSoreness: daily.setSoreness,
    readinessScore,
    waterL,
    addWaterMl: daily.addWaterMl,
    resetWater: daily.resetWater,
    workoutVolumeKg,
    appLanguage,
    setAppLanguage,
  };

  return <JourneyContext.Provider value={value}>{children}</JourneyContext.Provider>;
}

export function useJourney() {
  const ctx = useContext(JourneyContext);
  if (!ctx) throw new Error('useJourney must be used within JourneyProvider');
  return ctx;
}
