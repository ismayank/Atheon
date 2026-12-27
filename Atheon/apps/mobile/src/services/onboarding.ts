import type { GoalKey } from '../data/mock-data';

export const equipment = ['NONE', 'DUMBBELL', 'BARBELL', 'KETTLEBELL', 'RESISTANCE_BAND', 'MACHINE', 'CABLE', 'BENCH', 'PULL_UP_BAR', 'TREADMILL', 'STATIONARY_BIKE', 'OTHER'] as const;
export type Preferences = {
  unitSystem: 'METRIC' | 'IMPERIAL';
  dietaryPreferences: string[];
  allergies: string[];
  availableEquipment: (typeof equipment)[number][];
  timezone: string | null;
};
export type Targets = Record<'kcal' | 'p' | 'c' | 'f' | 'stepGoal' | 'waterGoalL', number>;
export type OnboardingInput = { goal: GoalKey; settings: Preferences; targets: Targets };
export type OnboardingSnapshot = { completed: boolean; goal: GoalKey | null; settings: Preferences; targets: Targets | null };
export type Draft = OnboardingInput & { step: 'goal' | 'preferences' | 'targets' };
export const defaultSettings: Preferences = { unitSystem: 'METRIC', dietaryPreferences: [], allergies: [], availableEquipment: [], timezone: null };
export const draftKey = (id: string) => `onboarding.v1.${id}`;

export function setupRoute(phase: 'loading' | 'failed' | 'setup' | 'complete', profileLoaded: boolean, profileError: string, needsProfile: boolean, step: Draft['step']) {
  if (phase === 'complete') return null;
  if (phase !== 'setup' || !profileLoaded || profileError) return 'onboarding';
  return needsProfile ? 'setup-profile' : step;
}

/** Keep the requested route in the stack until the server can decide whether it is allowed. */
export function gatedScreen(name: string, restored: boolean, signedIn: boolean, required: ReturnType<typeof setupRoute>) {
  if (!restored) return 'wait';
  const authScreen = name === 'index' || name === 'verify-code';
  if (!signedIn) return authScreen ? 'show' : '/';
  if (required === 'onboarding') return 'wait';
  if (required) return name === required ? 'show' : `/${required}` as const;
  return authScreen || name === 'setup-profile' || name === 'onboarding' ? '/home' : 'show';
}

export function targetsFrom({ kcal, p, c, f, stepGoal, waterGoalL }: Targets): Targets {
  return { kcal, p, c, f, stepGoal, waterGoalL };
}

function hasSettings(value: Preferences | undefined) {
  const strings = (v: unknown) => Array.isArray(v) && v.every((item) => typeof item === 'string');
  return value && ['METRIC', 'IMPERIAL'].includes(value.unitSystem) &&
    strings(value.allergies) && strings(value.dietaryPreferences) &&
    Array.isArray(value.availableEquipment) && value.availableEquipment.every((item) => equipment.includes(item)) &&
    (value.timezone === null || typeof value.timezone === 'string');
}

function hasTargets(value: Targets | null) {
  return value && Object.values(targetsFrom(value)).every((v) => typeof v === 'number' && Number.isFinite(v));
}

export function restoreDraft(snapshot: OnboardingSnapshot, saved: Draft | null, presets: Record<GoalKey, Targets>): Draft {
  if (!snapshot || typeof snapshot.completed !== 'boolean' || !hasSettings(snapshot.settings) ||
      (snapshot.goal !== null && !Object.hasOwn(presets, snapshot.goal)) ||
      (snapshot.targets !== null && !hasTargets(snapshot.targets)) ||
      (snapshot.completed && (!snapshot.goal || !snapshot.targets))) throw new Error('Invalid onboarding response. Retry loading your account.');
  if (!snapshot.completed && saved) {
    if (!Object.hasOwn(presets, saved.goal) || !['goal', 'preferences', 'targets'].includes(saved.step) || !hasSettings(saved.settings) || !hasTargets(saved.targets)) {
      throw new Error('Your device setup draft could not be read.');
    }
    return saved;
  }
  const goal = snapshot.goal ?? 'maintenance';
  return { step: 'goal', goal, settings: snapshot.settings, targets: targetsFrom(snapshot.targets ?? presets[goal]) };
}

export function cleanSettings(settings: Preferences): Preferences {
  function list(label: string, values: string[]) {
    const unique = [...new Set(values.map((item) => item.trim()).filter(Boolean))];
    if (unique.length > 20 || unique.some((item) => item.length > 60 || /[\u0000-\u001f\u007f]/u.test(item))) {
      throw new Error(`${label}: enter up to 20 items, each 60 characters or fewer, without control characters.`);
    }
    return unique;
  }
  const timezone = settings.timezone?.trim() || null;
  if (timezone) {
    try {
      if (!/^[a-z]/i.test(timezone) || timezone.length > 100) throw new Error();
      new Intl.DateTimeFormat('en', { timeZone: timezone });
    } catch { throw new Error('Enter a timezone such as Asia/Kolkata, or leave it blank.'); }
  }
  return { ...settings, timezone, dietaryPreferences: list('Dietary preferences', settings.dietaryPreferences), allergies: list('Allergies', settings.allergies) };
}

export function onboardingClient(request: <T>(path: string, options: RequestInit) => Promise<T>) {
  const send = (method: string, token: string, input?: OnboardingInput) =>
    request<OnboardingSnapshot>('/onboarding', {
      method, headers: { Authorization: `Bearer ${token}` }, ...(input && { body: JSON.stringify(input) }),
    });
  return {
    read: (token: string) => send('GET', token),
    updateWaterGoal: (token: string, waterGoalL: number) =>
      request<OnboardingSnapshot>('/onboarding/targets', { method: 'PATCH', headers: { Authorization: `Bearer ${token}` }, body: JSON.stringify({ waterGoalL }) }),
    async save(token: string, { goal, settings, targets }: OnboardingInput) {
      const result = await send('PUT', token, { goal, settings: cleanSettings(settings), targets: targetsFrom(targets) });
      if (!result?.completed) throw new Error('The server did not confirm completion. Your setup has not been marked complete.');
      return result;
    },
  };
}
