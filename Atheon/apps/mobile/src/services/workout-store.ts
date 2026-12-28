import type { TrainingSession, WeeklyReport } from './workout';

interface Transport {
  current(token: string): Promise<TrainingSession | null>;
  weekly(token: string): Promise<WeeklyReport>;
  request<T>(token: string, path: string, method?: string, body?: unknown): Promise<T>;
}
const message = (e: unknown) => e instanceof Error ? e.message : 'Unable to reach workout records.';

/** One instance per authenticated session, never shared across accounts. */
export class WorkoutStore {
  private state = {
    session: null as TrainingSession | null, report: null as WeeklyReport | null,
    ready: false, busy: false, error: '', reportError: '',
  };
  private listeners = new Set<() => void>();
  private read = 0;
  private active = true;
  private readonly api: Transport;
  private readonly key?: string;
  constructor(api: Transport, key?: string) { this.api = api; this.key = key; }
  snapshot = () => this.state;
  subscribe = (listener: () => void) => { this.listeners.add(listener); return () => { this.listeners.delete(listener); }; };
  private change(values: Partial<typeof this.state>) {
    this.state = { ...this.state, ...values };
    for (const listener of this.listeners) listener();
  }
  mount = () => {
    this.active = true;
    void this.load(); void this.refreshReport();
    return () => { this.active = false; };
  };
  refreshReport = async () => {
    if (!this.key || !this.active) return;
    const read = ++this.read;
    this.change({ report: null, reportError: '' });
    try {
      const report = await this.api.weekly(this.key);
      if (this.active && read === this.read) this.change({ report });
    } catch (e) {
      if (this.active && read === this.read) this.change({ reportError: message(e) });
    }
  };
  load = async () => {
    if (!this.key || !this.active || this.state.busy) return;
    this.change({ busy: true, error: '' });
    try { this.change({ session: await this.api.current(this.key), ready: true }); }
    catch (e) { this.change({ error: message(e), ready: false }); }
    finally { this.change({ busy: false }); }
  };
  private async run(op: (key: string) => Promise<void>) {
    if (!this.active || this.state.busy || !this.state.ready || !this.key) return false;
    this.change({ busy: true, error: '' });
    try { await op(this.key); return this.active; }
    catch (e) {
      // A lost response may have committed. Require a read before another write.
      this.change({ error: message(e), ready: false }); return false;
    } finally { this.change({ busy: false }); }
  }
  private async start(key: string) {
    this.change({ session: await this.api.request<TrainingSession>(key, '/workouts', 'POST', { name: 'Journey workout' }) });
  }
  private async write(key: string, path: string, method: string, body?: unknown) {
    const id = this.state.session?.id;
    if (!id) throw new Error('Start a workout first.');
    await this.api.request(key, `/workouts/${id}/${path}`, method, body);
    this.change({ session: await this.api.request<TrainingSession>(key, `/workouts/${id}`) });
  }
  startWorkout = () => this.run(key => this.start(key));
  addExercise = (name: string, muscle: string, initialSet?: { weightKg: number; reps: number; done?: boolean }) => this.run(async key => {
    if (this.state.session?.status === 'COMPLETED') throw new Error('Start a new workout before adding sets.');
    if (!this.state.session) await this.start(key);
    await this.write(key, 'journey-exercises', 'POST', { name, muscle, initialSet: initialSet && { ...initialSet, done: initialSet.done ?? false } });
  });
  edit = (entry: string, set: string, change?: { reps: number; weightKg: number }) => this.run(async key => {
    const current = this.state.session?.exercises.find(e => e.id === entry)?.sets.find(s => s.id === set);
    if (!current || current.reps === null) throw new Error('Workout set no longer available.');
    await this.write(key, `exercises/${entry}/sets/${set}`, 'PUT', { done: change ? current.isCompleted : !current.isCompleted, reps: current.reps, weightKg: current.weightKg === null ? undefined : Number(current.weightKg), ...change });
  });
  addSet = (entry: string, weightKg: number, reps: number, done = false) => this.run(key => this.write(key, `exercises/${entry}/sets`, 'POST', { weightKg, reps, done }));
  removeSet = (entry: string, id: string) => this.run(key => this.write(key, `exercises/${entry}/sets/${id}`, 'DELETE'));
  acceptOverload = (entry: string, weightKg: number) => this.run(key => this.write(key, `exercises/${entry}/working-weight`, 'PUT', { weightKg }));
  finish = () => this.run(async key => {
    const session = this.state.session;
    if (!session) throw new Error('Add and complete a set first.');
    if (session.status !== 'COMPLETED') {
      this.change({ session: await this.api.request<TrainingSession>(key, `/workouts/${session.id}/finish`, 'POST') });
      void this.refreshReport();
    }
  });
}
