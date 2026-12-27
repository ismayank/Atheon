import type { HealthSummary } from './permissions';
import type { wellnessApi } from './api-hooks';

type Soreness = 'Low' | 'Moderate' | 'High';
type State = {
  ready: boolean; wellnessError: string; steps: number; waterL: number; sleepHours: number;
  soreness?: Soreness; healthSummary: HealthSummary | null; distanceMeters: number | null;
};

/** Scoped to one account and date. Mutations consume the last confirmed snapshot in tap order. */
export function wellnessDay(api: typeof wellnessApi, token: string | undefined, date: string, isCurrent: () => boolean) {
  let state: State = { ready: false, wellnessError: '', steps: 0, waterL: 0, sleepHours: 0, healthSummary: null, distanceMeters: null };
  let queue = Promise.resolve();
  const listeners = new Set<() => void>();
  function publish(patch: Partial<State>) {
    state = { ...state, ...patch };
    listeners.forEach(fn => fn());
  }
  function enqueue(work: (token: string) => Promise<void>, loading = false) {
    const run = queue.then(async () => {
      if (!token || !isCurrent()) return false;
      try {
        if (!loading && !state.ready) throw new Error('Reload today’s records before logging a change.');
        await work(token);
        publish({ wellnessError: '' });
        return isCurrent();
      } catch (e) {
        publish({ wellnessError: e instanceof Error ? e.message : 'Could not update today’s records.' });
        return false;
      }
    });
    queue = run.then(() => {});
    return run;
  }
  function recordSteps(next: () => number) {
    return enqueue(async token => {
      const steps = Math.max(0, Math.round(next()));
      await api.syncActivity(token, { date, steps, source: 'manual' });
      publish({ steps, healthSummary: null, distanceMeters: null });
    });
  }
  function water(delta?: number, quickAdd = false) {
    const timestamp = new Date().toISOString();
    return enqueue(async token => {
      if (delta !== undefined && delta > 0) {
        await api.logHydration(token, delta, timestamp, quickAdd);
        publish({ waterL: (Math.round(state.waterL * 1000) + delta) / 1000 });
      } else {
        const result = await api.correctWater(token, date, delta === undefined ? undefined : -delta);
        publish({ waterL: result.totalMl / 1000 });
      }
    });
  }
  return {
    get: () => state,
    subscribe(fn: () => void) { listeners.add(fn); return () => { listeners.delete(fn); }; },
    reloadWellness: () => enqueue(async token => {
      const [act, water, recovery] = await Promise.all([
        api.getDailyActivity(token, date), api.getDailyHydration(token, date), api.getRecoveryHistory(token, date),
      ]);
      const activity = act.activity;
      const check = (Array.isArray(recovery) ? recovery : recovery.items)?.[0];
      const source = activity?.source;
      publish({ ready: true, steps: activity?.steps ?? 0, waterL: Number(water?.totalMl ?? 0) / 1000,
        sleepHours: (check?.sleepMinutes ?? 0) / 60, distanceMeters: activity?.distanceMeters ?? null,
        soreness: check?.soreness == null ? undefined : check.soreness >= 7 ? 'High' : check.soreness >= 4 ? 'Moderate' : 'Low',
        healthSummary: source === 'health-connect' || source === 'healthkit'
          ? { source, steps: activity?.steps ?? null, activeCalories: activity?.activeCalories ?? null, sleepMinutes: check?.sleepMinutes ?? null }
          : null,
      });
    }, true),
    addSteps: (delta: number) => recordSteps(() => state.steps + delta),
    setSteps: (next: number) => recordSteps(() => next),
    addWaterMl: (ml: number, quickAdd = false) => water(ml, quickAdd),
    resetWater: () => water(),
    setSleepHours: (value: number) => enqueue(async token => {
      const sleepMinutes = Math.round(Math.max(3, Math.min(12, value)) * 60);
      await api.logRecovery(token, { date, sleepMinutes });
      publish({ sleepHours: sleepMinutes / 60 });
    }),
    setSoreness: (soreness: Soreness) => enqueue(async token => {
      await api.logRecovery(token, { date, soreness: { Low: 2, Moderate: 5, High: 8 }[soreness] });
      publish({ soreness });
    }),
    setHealthSummary: (summary: HealthSummary | null) => enqueue(async token => {
      if (!summary || summary.source === 'none') throw new Error('No device readings are available.');
      const { source, steps, activeCalories, sleepMinutes } = summary;
      if (steps == null && activeCalories == null && sleepMinutes == null) throw new Error('No measured activity or sleep for today.');
      if (steps != null || activeCalories != null) {
        await api.syncActivity(token, { source, steps, activeCalories, date });
        publish({ steps: steps ?? 0, distanceMeters: null, healthSummary: summary });
      }
      if (sleepMinutes != null) {
        await api.logRecovery(token, { date, source, sleepMinutes });
        publish({ sleepHours: sleepMinutes / 60 });
      }
    }),
  };
}
