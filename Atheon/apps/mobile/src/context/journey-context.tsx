import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import {
  ChatMessage,
  FoodDbItem,
  GOAL_PRESETS,
  GoalKey,
  INITIAL_CHAT_MESSAGES,
  INITIAL_FOOD_DB,
  INITIAL_LOGGED_MEALS,
  INITIAL_WORKOUT_EXERCISES,
  LoggedMealItem,
  MuscleGroup,
  WEEKLY_VOLUME_HISTORY,
  WorkoutExerciseItem,
} from '@/data/mock-data';
import {
  apiHooks,
  authApi,
  AuthPurpose,
  AuthTokens,
  AuthUser,
  profileApi,
  wellnessApi,
} from '@/services/api-hooks';
import { HealthSummary } from '@/services/permissions';
import { CoachContextSnapshot, sarvamAi, SarvamLanguageCode } from '@/services/sarvam-ai';
import { secureAuthStorage } from '@/services/secure-auth';
import { offlineStorage } from '@/services/storage';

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

type JourneyContextValue = {
  // Auth
  email: string;
  setEmail: (v: string) => void;
  otpChallenge: { email: string; purpose: AuthPurpose } | null;
  setOtpChallenge: (c: { email: string; purpose: AuthPurpose } | null) => void;
  authUser: AuthUser | null;
  authTokens: AuthTokens | null;
  setAuthSession: (user: AuthUser, tokens: AuthTokens) => void;
  clearAuthSession: () => void;
  logout: () => Promise<void>;

  // Profile (synced with backend API)
  profilePhotoUri: string | null;
  saveProfilePhoto: (uri: string | null) => Promise<void>;
  profileDetails: ProfileDetails;
  profileLoaded: boolean;
  needsProfileSetup: boolean;
  refreshUserFromApi: (accessToken?: string) => Promise<void>;
  saveProfileDetails: (details: ProfileDetails) => Promise<void>;

  // Permissions & Health
  healthConnect: boolean;
  setHealthConnect: (v: boolean) => void;
  healthSummary: HealthSummary | null;
  setHealthSummary: (s: HealthSummary | null) => void;
  micEnabled: boolean;
  setMicEnabled: (v: boolean) => void;

  // Goal & Editable Targets
  goal: GoalKey;
  setGoal: (g: GoalKey) => void;
  targets: TargetsConfig;
  updateTarget: <K extends keyof TargetsConfig>(key: K, value: TargetsConfig[K]) => void;

  // Live Workout
  exercises: WorkoutExerciseItem[];
  addExercise: (
    name: string,
    muscle: MuscleGroup,
    initialSet?: { weightKg: number; reps: number; done?: boolean },
  ) => void;
  addSet: (exerciseId: string, weightKg: number, reps: number) => void;
  toggleSetDone: (exerciseId: string, setId: string) => void;
  updateSet: (exerciseId: string, setId: string, weightKg: number, reps: number) => void;
  removeSet: (exerciseId: string, setId: string) => void;
  workoutDone: boolean;
  finishWorkout: () => void;

  // Overload
  nextBenchWeightKg: number;
  setNextBenchWeightKg: (w: number) => void;
  overloadAccepted: boolean;
  acceptOverload: () => void;

  // Steps
  steps: number;
  addSteps: (delta: number) => void;
  setSteps: (v: number) => void;

  // Food & Nutrition
  foodDb: FoodDbItem[];
  addCustomFood: (item: Omit<FoodDbItem, 'id'>) => void;
  loggedMeals: LoggedMealItem[];
  addMealItem: (item: Omit<LoggedMealItem, 'id'>) => void;
  addVoiceMeals: (items: LoggedMealItem[]) => void;
  removeMealItem: (id: string) => void;
  restoreMealItem: (item: LoggedMealItem, index?: number) => void;
  nutritionTotals: { kcal: number; p: number; c: number; f: number };

  // Sleep & Recovery
  sleepHours: number;
  setSleepHours: (h: number) => void;
  soreness: 'Low' | 'Moderate' | 'High';
  setSoreness: (s: 'Low' | 'Moderate' | 'High') => void;
  readinessScore: number;

  // Hydration
  waterL: number;
  addWaterMl: (ml: number) => void;
  resetWater: () => void;

  // Computed Analytics
  todayVolumeKg: number;
  totalWeeklyVolumeKg: number;
  sessionsCount: number;
  muscleSplit: { label: MuscleGroup; pct: number }[];
  coachSnapshot: CoachContextSnapshot;

  // AI Chat & Language
  appLanguage: SarvamLanguageCode;
  setAppLanguage: (lang: SarvamLanguageCode) => void;
  chatMessages: ChatMessage[];
  chatLoading: boolean;
  sendCoachMessage: (prompt: string) => Promise<void>;
};

const JourneyContext = createContext<JourneyContextValue | null>(null);

export function JourneyProvider({ children }: { children: React.ReactNode }) {
  const [email, setEmail] = useState('');
  const [otpChallenge, setOtpChallenge] = useState<{ email: string; purpose: AuthPurpose } | null>(null);
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [authTokens, setAuthTokens] = useState<AuthTokens | null>(null);
  const [profilePhotoUri, setProfilePhotoUri] = useState<string | null>(null);
  const [profileDetails, setProfileDetails] = useState<ProfileDetails>(DEFAULT_PROFILE_DETAILS);
  const [profileLoaded, setProfileLoaded] = useState(false);
  const [dateOfBirth, setDateOfBirth] = useState<string | null>(null);

  const [healthConnect, setHealthConnect] = useState(false);
  const [healthSummary, setHealthSummary] = useState<HealthSummary | null>(null);
  const [micEnabled, setMicEnabled] = useState(false);

  const [goal, setGoalState] = useState<GoalKey>('bulking');
  const [targets, setTargets] = useState<TargetsConfig>({
    kcal: GOAL_PRESETS.bulking.kcal,
    p: GOAL_PRESETS.bulking.p,
    c: GOAL_PRESETS.bulking.c,
    f: GOAL_PRESETS.bulking.f,
    workoutDays: GOAL_PRESETS.bulking.workoutDays,
    stepGoal: GOAL_PRESETS.bulking.stepGoal,
    waterGoalL: GOAL_PRESETS.bulking.waterGoalL,
  });

  const [exercises, setExercises] = useState<WorkoutExerciseItem[]>(INITIAL_WORKOUT_EXERCISES);
  const [workoutDone, setWorkoutDone] = useState(false);
  const [nextBenchWeightKg, setNextBenchWeightKg] = useState(52.5);
  const [overloadAccepted, setOverloadAccepted] = useState(false);

  const [steps, setSteps] = useState(8420);

  const [foodDb, setFoodDb] = useState<FoodDbItem[]>(INITIAL_FOOD_DB);
  const [loggedMeals, setLoggedMeals] = useState<LoggedMealItem[]>(INITIAL_LOGGED_MEALS);

  const [sleepHours, setSleepHours] = useState(7.3);
  const [soreness, setSoreness] = useState<'Low' | 'Moderate' | 'High'>('Low');

  const [waterL, setWaterL] = useState(2.4);

  const [appLanguage, setAppLanguageState] = useState<SarvamLanguageCode>('en-IN');
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>(INITIAL_CHAT_MESSAGES);
  const [chatLoading, setChatLoading] = useState(false);

  const refreshUserFromApi = async (tokenOverride?: string) => {
    const token = tokenOverride ?? authTokens?.accessToken;
    if (!token) {
      setProfileLoaded(true);
      return;
    }
    try {
      const [prof, bodyRes, actRes, hydRes, recRes] = await Promise.allSettled([
        profileApi.getProfile(token),
        wellnessApi.getBodyHistory(token, 1),
        wellnessApi.getDailyActivity(token),
        wellnessApi.getDailyHydration(token),
        wellnessApi.getRecoveryHistory(token, 1),
      ]);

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
          prev
            ? {
                ...prev,
                displayName: u.displayName ?? prev.displayName,
                avatarUrl: u.avatarUrl ?? prev.avatarUrl,
              }
            : u,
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
        const merged: ProfileDetails = {
          displayName: nextDetails.displayName || prev.displayName,
          age: nextDetails.age || prev.age,
          heightCm: nextDetails.heightCm || prev.heightCm,
          weightKg: nextDetails.weightKg || prev.weightKg,
        };
        offlineStorage.setItem('profileDetails', merged);
        return merged;
      });

      if (actRes.status === 'fulfilled' && actRes.value?.steps != null) {
        setSteps(Number(actRes.value.steps));
      }
      if (hydRes.status === 'fulfilled' && hydRes.value) {
        const ml = Number(hydRes.value.totalMl ?? hydRes.value.amountMl ?? 0);
        if (Number.isFinite(ml) && ml >= 0) {
          setWaterL(Math.round((ml / 1000) * 100) / 100);
        }
      }
      if (recRes.status === 'fulfilled' && recRes.value) {
        const items = Array.isArray(recRes.value)
          ? recRes.value
          : recRes.value.items ?? [];
        const latest = items[0];
        if (latest?.sleepMinutes != null) {
          setSleepHours(Math.round((Number(latest.sleepMinutes) / 60) * 10) / 10);
        }
        if (latest?.soreness != null) {
          const s = Number(latest.soreness);
          setSoreness(s >= 7 ? 'High' : s >= 4 ? 'Moderate' : 'Low');
        }
      }
    } finally {
      setProfileLoaded(true);
    }
  };

  // Restore saved session & offline logs in a single parallel batch on startup.
  useEffect(() => {
    let active = true;
    Promise.all([
      secureAuthStorage.loadSession(),
      offlineStorage.getItem<number>('waterL', 0),
      offlineStorage.getItem<number>('steps', 0),
      offlineStorage.getItem<number>('sleepHours', 0),
      offlineStorage.getItem<LoggedMealItem[]>('loggedMeals', INITIAL_LOGGED_MEALS),
      offlineStorage.getItem<SarvamLanguageCode>('appLanguage', 'en-IN'),
      offlineStorage.getItem<string | null>('profilePhoto', null),
      offlineStorage.getItem<ProfileDetails>('profileDetails', DEFAULT_PROFILE_DETAILS),
    ]).then(
      ([
        rawSession,
        savedWater,
        savedSteps,
        savedSleep,
        savedMeals,
        savedLang,
        savedPhoto,
        savedDetails,
      ]) => {
        if (!active) return;
        let restoredToken: string | undefined;
        if (rawSession) {
          try {
            const parsed = JSON.parse(rawSession) as { user: AuthUser; tokens: AuthTokens };
            if (parsed?.user?.email && parsed?.tokens?.accessToken) {
              setAuthUser(parsed.user);
              setAuthTokens(parsed.tokens);
              setEmail(parsed.user.email);
              restoredToken = parsed.tokens.accessToken;
            }
          } catch {
            // Ignore corrupt session
          }
        }
        setWaterL(savedWater);
        setSteps(savedSteps);
        setSleepHours(savedSleep);
        setLoggedMeals(savedMeals);
        setAppLanguageState(savedLang);
        setProfilePhotoUri(savedPhoto);
        if (savedDetails && typeof savedDetails.displayName === 'string') {
          setProfileDetails(savedDetails);
        }
        if (restoredToken) {
          void refreshUserFromApi(restoredToken);
        } else {
          setProfileLoaded(true);
        }
      },
    );
    return () => {
      active = false;
    };
  }, []);

  const setAppLanguage = (lang: SarvamLanguageCode) => {
    setAppLanguageState(lang);
    offlineStorage.setItem('appLanguage', lang);
  };

  useEffect(() => {
    const t = setTimeout(() => offlineStorage.setItem('waterL', waterL), 250);
    return () => clearTimeout(t);
  }, [waterL]);

  useEffect(() => {
    const t = setTimeout(() => offlineStorage.setItem('steps', steps), 250);
    return () => clearTimeout(t);
  }, [steps]);

  useEffect(() => {
    const t = setTimeout(() => offlineStorage.setItem('sleepHours', sleepHours), 250);
    return () => clearTimeout(t);
  }, [sleepHours]);

  useEffect(() => {
    const t = setTimeout(() => offlineStorage.setItem('loggedMeals', loggedMeals), 250);
    return () => clearTimeout(t);
  }, [loggedMeals]);

  const setGoal = (g: GoalKey) => {
    setGoalState(g);
    const preset = GOAL_PRESETS[g];
    setTargets({
      kcal: preset.kcal,
      p: preset.p,
      c: preset.c,
      f: preset.f,
      workoutDays: preset.workoutDays,
      stepGoal: preset.stepGoal,
      waterGoalL: preset.waterGoalL,
    });
    apiHooks.saveGoal(g);
  };

  const updateTarget = <K extends keyof TargetsConfig>(key: K, value: TargetsConfig[K]) => {
    setTargets((prev) => ({ ...prev, [key]: value }));
  };

  const effectiveSteps = healthSummary?.steps ?? steps;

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

  const todayVolumeKg = useMemo(() => {
    return Math.round(
      exercises.reduce(
        (sum, ex) =>
          sum + ex.sets.reduce((s, set) => s + (set.done ? set.weightKg * set.reps : 0), 0),
        0,
      ),
    );
  }, [exercises]);

  const totalWeeklyVolumeKg = useMemo(() => {
    const historySum = WEEKLY_VOLUME_HISTORY.reduce((sum, d) => sum + d.kg, 0);
    return historySum + todayVolumeKg;
  }, [todayVolumeKg]);

  const sessionsCount = workoutDone ? 5 : 4;

  const muscleSplit = useMemo(() => {
    const counts: Record<MuscleGroup, number> = {
      Chest: 1200,
      Back: 2200,
      Legs: 2100,
      Arms: 1500,
      Shoulders: 900,
    };
    for (const ex of exercises) {
      const vol = ex.sets.reduce((s, set) => s + (set.done ? set.weightKg * set.reps : 0), 0);
      counts[ex.muscle] = (counts[ex.muscle] ?? 0) + vol;
    }
    const total = Math.max(1, Object.values(counts).reduce((a, b) => a + b, 0));
    return (['Chest', 'Back', 'Legs', 'Arms', 'Shoulders'] as MuscleGroup[]).map((label) => ({
      label,
      pct: Math.round((counts[label] / total) * 100),
    }));
  }, [exercises]);

  const readinessScore = useMemo(() => {
    const sleepScore = Math.min(100, (sleepHours / 8) * 100);
    const hydrationBonus = Math.min(10, (waterL / Math.max(1, targets.waterGoalL)) * 10);
    const sorenessPenalty = soreness === 'High' ? 18 : soreness === 'Moderate' ? 8 : 0;
    return Math.max(25, Math.min(99, Math.round(sleepScore * 0.88 + hydrationBonus - sorenessPenalty)));
  }, [sleepHours, waterL, targets.waterGoalL, soreness]);

  const coachSnapshot: CoachContextSnapshot = useMemo(
    () => ({
      goalName: GOAL_PRESETS[goal].name,
      kcalTarget: targets.kcal,
      kcalConsumed: nutritionTotals.kcal,
      proteinTarget: targets.p,
      proteinConsumed: nutritionTotals.p,
      steps: effectiveSteps,
      stepGoal: targets.stepGoal,
      waterL,
      waterGoalL: targets.waterGoalL,
      sleepHours,
      readiness: readinessScore,
      totalVolumeKg: totalWeeklyVolumeKg,
      sessionsCount,
    }),
    [
      goal,
      targets,
      nutritionTotals,
      effectiveSteps,
      waterL,
      sleepHours,
      readinessScore,
      totalWeeklyVolumeKg,
      sessionsCount,
    ],
  );

  const sendCoachMessage = async (prompt: string) => {
    const text = prompt.trim();
    if (!text) return;

    const userMsg: ChatMessage = { id: `u-${Date.now()}`, role: 'user', text };
    setChatMessages((prev) => [...prev, userMsg]);
    setChatLoading(true);
    try {
      const res = await sarvamAi.chatWithCoach(text, coachSnapshot, appLanguage);
      setChatMessages((prev) => [
        ...prev,
        { id: `t-${Date.now()}`, role: 'tool', text: res.toolLabel },
        { id: `a-${Date.now() + 1}`, role: 'assistant', text: res.reply },
      ]);
    } finally {
      setChatLoading(false);
    }
  };

  const setAuthSession = (user: AuthUser, tokens: AuthTokens) => {
    setAuthUser(user);
    setAuthTokens(tokens);
    setEmail(user.email);
    setProfileLoaded(false);
    secureAuthStorage.saveSession(JSON.stringify({ user, tokens }));
    void refreshUserFromApi(tokens.accessToken);
  };

  const clearAuthSession = () => {
    setAuthUser(null);
    setAuthTokens(null);
    setProfileDetails(DEFAULT_PROFILE_DETAILS);
    setDateOfBirth(null);
    setProfileLoaded(true);
    secureAuthStorage.clearSession();
  };

  const logout = async () => {
    const refreshToken = authTokens?.refreshToken;
    clearAuthSession();
    await offlineStorage.clearAll();
    if (refreshToken && refreshToken !== 'local-test-refresh') {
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
    profilePhotoUri,
    saveProfilePhoto: async (uri) => {
      if (uri === null) {
        await offlineStorage.removeItemStrict('profilePhoto');
        setProfilePhotoUri(null);
        return;
      }
      await offlineStorage.setItemStrict('profilePhoto', uri);
      setProfilePhotoUri(uri);
    },
    profileDetails,
    profileLoaded,
    needsProfileSetup,
    refreshUserFromApi,
    saveProfileDetails: async (details) => {
      const cleanName = details.displayName.trim();
      const nextHeight = details.heightCm.trim() ? Number(details.heightCm) : undefined;
      const nextWeight = details.weightKg.trim() ? Number(details.weightKg) : undefined;
      const nextDob =
        details.age.trim() !== profileDetails.age.trim() || !dateOfBirth
          ? dobFromAge(details.age.trim())
          : dateOfBirth;

      const token = authTokens?.accessToken;
      if (token) {
        await profileApi.updateProfile(token, {
          ...(cleanName ? { displayName: cleanName } : {}),
          ...(nextDob ? { dateOfBirth: nextDob } : {}),
          ...(nextHeight !== undefined && Number.isFinite(nextHeight) && nextHeight > 0
            ? { heightCm: nextHeight }
            : {}),
        });
        if (nextWeight !== undefined && Number.isFinite(nextWeight) && nextWeight > 0) {
          await wellnessApi.logBodyMetric(token, { weightKg: nextWeight });
        }
      }

      if (nextDob) setDateOfBirth(nextDob);
      const saved: ProfileDetails = {
        displayName: cleanName,
        age: details.age.trim(),
        heightCm: details.heightCm.trim(),
        weightKg: details.weightKg.trim(),
      };
      await offlineStorage.setItemStrict('profileDetails', saved);
      setProfileDetails(saved);
      setAuthUser((prev) => {
        if (!prev) return prev;
        const nextUser = { ...prev, displayName: cleanName || prev.displayName };
        if (authTokens) {
          secureAuthStorage.saveSession(
            JSON.stringify({ user: nextUser, tokens: authTokens }),
          );
        }
        return nextUser;
      });
    },
    healthConnect,
    setHealthConnect: (v) => {
      setHealthConnect(v);
      apiHooks.syncPermissions(v, micEnabled);
    },
    healthSummary,
    setHealthSummary,
    micEnabled,
    setMicEnabled: (v) => {
      setMicEnabled(v);
      apiHooks.syncPermissions(healthConnect, v);
    },
    goal,
    setGoal,
    targets,
    updateTarget,
    exercises,
    addExercise: (name, muscle, initialSet) => {
      const trimmed = name.trim();
      if (!trimmed) return;
      setExercises((prev) => [
        ...prev,
        {
          id: `ex-${Date.now()}`,
          name: trimmed,
          muscle,
          targetSets: 3,
          sets: [
            {
              id: `s-${Date.now()}`,
              weightKg: initialSet ? Math.max(0, initialSet.weightKg) : 20,
              reps: initialSet ? Math.max(1, initialSet.reps) : 10,
              done: initialSet?.done ?? false,
            },
          ],
        },
      ]);
    },
    addSet: (exerciseId, weightKg, reps) => {
      setExercises((prev) =>
        prev.map((ex) =>
          ex.id === exerciseId
            ? {
                ...ex,
                sets: [
                  ...ex.sets,
                  { id: `s-${Date.now()}-${Math.random()}`, weightKg, reps, done: false },
                ],
              }
            : ex,
        ),
      );
    },
    toggleSetDone: (exerciseId, setId) => {
      setExercises((prev) =>
        prev.map((ex) =>
          ex.id === exerciseId
            ? {
                ...ex,
                sets: ex.sets.map((s) => (s.id === setId ? { ...s, done: !s.done } : s)),
              }
            : ex,
        ),
      );
    },
    updateSet: (exerciseId, setId, weightKg, reps) => {
      setExercises((prev) =>
        prev.map((ex) =>
          ex.id === exerciseId
            ? {
                ...ex,
                sets: ex.sets.map((s) =>
                  s.id === setId ? { ...s, weightKg: Math.max(0, weightKg), reps: Math.max(1, reps) } : s,
                ),
              }
            : ex,
        ),
      );
    },
    removeSet: (exerciseId, setId) => {
      setExercises((prev) =>
        prev.map((ex) =>
          ex.id === exerciseId ? { ...ex, sets: ex.sets.filter((s) => s.id !== setId) } : ex,
        ),
      );
    },
    workoutDone,
    finishWorkout: () => {
      setWorkoutDone(true);
      apiHooks.finishWorkoutSession();
    },
    nextBenchWeightKg,
    setNextBenchWeightKg: (w) => {
      setNextBenchWeightKg(Math.max(20, Math.round(w * 2) / 2));
      setOverloadAccepted(false);
    },
    overloadAccepted,
    acceptOverload: () => {
      setOverloadAccepted(true);
      apiHooks.acceptOverloadSuggestion(nextBenchWeightKg);
    },
    steps: effectiveSteps,
    addSteps: (delta) => {
      setHealthSummary(null);
      setSteps((prev) => {
        const next = Math.max(0, prev + delta);
        if (authTokens?.accessToken) {
          void wellnessApi.syncActivity(authTokens.accessToken, next).catch(() => {});
        }
        return next;
      });
    },
    setSteps: (v) => {
      setHealthSummary(null);
      const next = Math.max(0, v);
      setSteps(next);
      if (authTokens?.accessToken) {
        void wellnessApi.syncActivity(authTokens.accessToken, next).catch(() => {});
      }
    },
    foodDb,
    addCustomFood: (item) => {
      const created: FoodDbItem = { ...item, id: `custom-${Date.now()}` };
      setFoodDb((prev) => [created, ...prev]);
    },
    loggedMeals,
    addMealItem: (item) => {
      setLoggedMeals((prev) => [...prev, { ...item, id: `meal-${Date.now()}-${Math.random()}` }]);
      apiHooks.addFoodItem(item.name);
    },
    addVoiceMeals: (items) => {
      setLoggedMeals((prev) => [
        ...prev,
        ...items.map((it, idx) => ({ ...it, id: `voice-${Date.now()}-${idx}` })),
      ]);
      apiHooks.confirmVoiceMeal();
    },
    removeMealItem: (id) => {
      setLoggedMeals((prev) => prev.filter((m) => m.id !== id));
    },
    restoreMealItem: (item, index) => {
      setLoggedMeals((prev) => {
        if (prev.some((m) => m.id === item.id)) return prev;
        if (typeof index === 'number' && index >= 0 && index <= prev.length) {
          return [...prev.slice(0, index), item, ...prev.slice(index)];
        }
        return [...prev, item];
      });
    },
    nutritionTotals,
    sleepHours,
    setSleepHours: (h) => {
      const next = Math.max(3, Math.min(12, Math.round(h * 10) / 10));
      setSleepHours(next);
      if (authTokens?.accessToken) {
        void wellnessApi
          .logRecovery(authTokens.accessToken, {
            sleepMinutes: Math.round(next * 60),
          })
          .catch(() => {});
      }
    },
    soreness,
    setSoreness: (s) => {
      setSoreness(s);
      if (authTokens?.accessToken) {
        const level = s === 'High' ? 8 : s === 'Moderate' ? 5 : 2;
        void wellnessApi
          .logRecovery(authTokens.accessToken, { soreness: level })
          .catch(() => {});
      }
    },
    readinessScore,
    waterL,
    addWaterMl: (ml) => {
      setWaterL((prev) =>
        Math.max(0, Math.min(6, Math.round((prev + ml / 1000) * 100) / 100)),
      );
      if (authTokens?.accessToken && ml > 0) {
        void wellnessApi.logHydration(authTokens.accessToken, ml).catch(() => {});
      } else {
        apiHooks.logWater(ml);
      }
    },
    resetWater: () => setWaterL(0),
    todayVolumeKg,
    totalWeeklyVolumeKg,
    sessionsCount,
    muscleSplit,
    coachSnapshot,
    appLanguage,
    setAppLanguage,
    chatMessages,
    chatLoading,
    sendCoachMessage,
  };

  return <JourneyContext.Provider value={value}>{children}</JourneyContext.Provider>;
}

export function useJourney() {
  const ctx = useContext(JourneyContext);
  if (!ctx) throw new Error('useJourney must be used within JourneyProvider');
  return ctx;
}
