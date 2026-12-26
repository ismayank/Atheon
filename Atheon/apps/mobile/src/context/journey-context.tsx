import React, { createContext, useContext, useState } from 'react';
import { GOAL_PRESETS, type GoalKey } from '@/data/mock-data';
import type { OnboardingInput, Preferences } from '@/services/api-hooks';
import type { HealthSummary } from '@/services/permissions';
import { useAccount } from './account-context';

export type TargetsConfig = OnboardingInput['targets'] & { workoutDays: number };

function presetTargets(goal: GoalKey): TargetsConfig {
  const { kcal, p, c, f, workoutDays, stepGoal, waterGoalL } = GOAL_PRESETS[goal];
  return { kcal, p, c, f, workoutDays, stepGoal, waterGoalL };
}

function useJourneyDraft() {
  const { session, snapshot, logout, save } = useAccount();
  const [settings, setSettings] = useState<Preferences>(snapshot?.settings ?? {
    unitSystem: 'METRIC', dietaryPreferences: [], allergies: [], availableEquipment: [], timezone: null,
  });
  const [healthConnect, setHealthConnect] = useState(false);
  const [healthSummary, setHealthSummary] = useState<HealthSummary | null>(null);
  const [micEnabled, setMicEnabled] = useState(false);
  const [goal, setGoalState] = useState<GoalKey>(snapshot?.goal ?? 'bulking');
  const [targets, setTargets] = useState<TargetsConfig>(() => ({
    ...presetTargets(goal), ...snapshot?.targets,
  }));
  function setGoal(next: GoalKey) {
    setGoalState(next);
    setTargets(presetTargets(next));
  }
  function updateTarget<K extends keyof TargetsConfig>(key: K, value: TargetsConfig[K]) {
    setTargets(previous => ({ ...previous, [key]: value }));
  }
  function saveOnboarding() {
    const { kcal, p, c, f, stepGoal, waterGoalL } = targets;
    return save({ goal, settings, targets: { kcal, p, c, f, stepGoal, waterGoalL } });
  }
  return {
    authUser: session?.user ?? null, logout,
    settings, setSettings, healthConnect, setHealthConnect, healthSummary, setHealthSummary,
    micEnabled, setMicEnabled, goal, setGoal, targets, updateTarget, saveOnboarding,
  };
}

const JourneyContext = createContext<ReturnType<typeof useJourneyDraft> | null>(null);

export function JourneyProvider({ children }: { children: React.ReactNode }) {
  const draft = useJourneyDraft();
  return <JourneyContext.Provider value={draft}>{children}</JourneyContext.Provider>;
}

export function useJourney() {
  const value = useContext(JourneyContext);
  if (!value) throw new Error('JourneyProvider is required.');
  return value;
}
