import type { GoalKey } from '../data/mock-data';
import type { Draft, OnboardingInput, OnboardingSnapshot, Targets } from './onboarding';

type State = { phase: 'loading' | 'failed' | 'setup' | 'complete'; draft: Draft; error: string; saving: boolean };
type Dependencies = {
  initial: Draft;
  read: () => Promise<OnboardingSnapshot>;
  save: (input: OnboardingInput) => Promise<OnboardingSnapshot>;
  updateWaterGoal: (litres: number) => Promise<OnboardingSnapshot>;
  readDraft: () => Promise<Draft | null>;
  writeDraft: (draft: Draft) => Promise<void>;
  clearDraft: () => Promise<void>;
  restore: (snapshot: OnboardingSnapshot, saved: Draft | null) => Draft;
  presets: Record<GoalKey, Targets>;
};
const message = (e: unknown, fallback: string) => e instanceof Error ? e.message : fallback;

/** One instance per authenticated session; late responses never update another user's store. */
export function onboardingSession(deps: Dependencies) {
  let state: State = { phase: 'loading', draft: deps.initial, error: '', saving: false };
  const listeners = new Set<() => void>();
  let writes = Promise.resolve();
  let generation = 0;
  function publish(patch: Partial<State>) {
    state = { ...state, ...patch };
    listeners.forEach((notify) => notify());
  }
  function edit(patch: Partial<Draft>) {
    if (state.saving || (state.phase !== 'setup' && state.phase !== 'complete')) return;
    const draft = { ...state.draft, ...patch };
    publish({ draft, error: '' });
    if (state.phase === 'setup') {
      writes = writes.then(() => deps.writeDraft(draft)).catch((e) => {
        publish({ error: `Device draft was not saved: ${message(e, 'Storage unavailable.')}` });
      });
    }
  }
  return {
    get: () => state,
    subscribe(notify: () => void) { listeners.add(notify); return () => { listeners.delete(notify); }; },
    async load() {
      const id = ++generation;
      publish({ phase: 'loading', error: '' });
      try {
        const snapshot = await deps.read();
        const draft = deps.restore(snapshot, snapshot.completed ? null : await deps.readDraft());
        if (id === generation) publish({ phase: snapshot.completed ? 'complete' : 'setup', draft });
      } catch (e) {
        if (id === generation) publish({ phase: 'failed', error: message(e, 'Could not load onboarding.') });
      }
    },
    edit,
    setGoal(goal: GoalKey) {
      if (goal !== state.draft.goal) edit({ goal, targets: deps.presets[goal] });
    },
    async saveWaterGoal(litres: number) {
      if (state.saving || state.phase !== 'complete') return false;
      publish({ saving: true, error: '' });
      try {
        const response = await deps.updateWaterGoal(litres);
        if (!response.completed || response.targets?.waterGoalL !== litres) throw new Error('Water goal was not confirmed.');
        publish({ saving: false, draft: { ...state.draft, targets: { ...state.draft.targets, waterGoalL: litres } } });
        return true;
      } catch (e) {
        publish({ saving: false, error: message(e, 'Could not update water goal.') });
        return false;
      }
    },
    async finish() {
      if (state.saving || !['setup', 'complete'].includes(state.phase)) return false;
      publish({ saving: true, error: '' });
      try {
        const response = await deps.save(state.draft);
        if (!response.completed) throw new Error('Setup was not completed.');
        const draft = deps.restore(response, null);
        await writes;
        await deps.clearDraft();
        publish({ phase: 'complete', draft, saving: false });
        return true;
      } catch (e) {
        publish({ saving: false, error: message(e, 'Could not save onboarding.') });
        return false;
      }
    },
  };
}
