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
import { apiHooks, authApi, AuthPurpose, AuthTokens, AuthUser } from '@/services/api-hooks';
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
  displayName: 'Mayank',
  age: '23',
  heightCm: '176',
  weightKg: '72',
};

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

  // Profile (local-only, never uploaded)
  profilePhotoUri: string | null;
  saveProfilePhoto: (uri: string | null) => Promise<void>;
  profileDetails: ProfileDetails;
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

  // Restore saved session & offline logs in a single parallel batch on startup.
  useEffect(() => {
    let active = true;
    Promise.all([
      secureAuthStorage.loadSession(),
      offlineStorage.getItem<number>('waterL', 2.4),
      offlineStorage.getItem<number>('steps', 8420),
      offlineStorage.getItem<number>('sleepHours', 7.3),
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
        if (rawSession) {
          try {
            const parsed = JSON.parse(rawSession) as { user: AuthUser; tokens: AuthTokens };
            if (parsed?.user?.email && parsed?.tokens?.accessToken) {
              setAuthUser(parsed.user);
              setAuthTokens(parsed.tokens);
              setEmail(parsed.user.email);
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
    secureAuthStorage.saveSession(JSON.stringify({ user, tokens }));
  };

  const clearAuthSession = () => {
    setAuthUser(null);
    setAuthTokens(null);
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
    saveProfileDetails: async (details) => {
      await offlineStorage.setItemStrict('profileDetails', details);
      setProfileDetails(details);
      setAuthUser((prev) =>
        prev ? { ...prev, displayName: details.displayName.trim() } : prev,
      );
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
      setSteps((prev) => Math.max(0, prev + delta));
    },
    setSteps: (v) => {
      setHealthSummary(null);
      setSteps(Math.max(0, v));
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
    setSleepHours: (h) => setSleepHours(Math.max(3, Math.min(12, Math.round(h * 10) / 10))),
    soreness,
    setSoreness,
    readinessScore,
    waterL,
    addWaterMl: (ml) => {
      setWaterL((prev) =>
        Math.max(0, Math.min(6, Math.round((prev + ml / 1000) * 100) / 100)),
      );
      apiHooks.logWater(ml);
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
