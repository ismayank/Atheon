type Request = <T>(path: string, options?: RequestInit) => Promise<T>;
export type Thread = { id: string; title: string | null };
export type Message = { role: 'USER' | 'ASSISTANT' | 'SYSTEM'; content: string };
type Meal = { name: string; serving: string; kcal: number; p: number; c: number; f: number };
type SetEstimate = { exercise: string; reps: number; weightKg: number | null };
type Target = { exerciseId: string } | { sessionExerciseId: string };
const post = (body: object): RequestInit => ({ method: 'POST', body: JSON.stringify(body) });
const rounded = (n: number) => Math.round(n * 100) / 100;

/** One instance per signed-in session, shared by both input modes. */
export function conversation(
  api: Pick<ReturnType<typeof createCoachApi>, 'chat' | 'threads' | 'history'>,
  selection?: { read(): Promise<string | null>; write(id: string): Promise<void> },
) {
  let state = {
    id: undefined as string | undefined, threads: [] as Thread[], messages: [] as Message[],
    loaded: false, busy: false, error: '',
  };
  const listeners = new Set<() => void>();
  const update = (patch: Partial<typeof state>) => {
    state = { ...state, ...patch };
    listeners.forEach(fn => fn());
  };
  async function run<T>(job: () => Promise<T>) {
    if (state.busy) return;
    update({ busy: true, error: '' });
    try { return await job(); }
    catch (e) { update({ error: e instanceof Error ? e.message : 'Coach unavailable.' }); }
    finally { update({ busy: false }); }
  }
  async function restore(id?: string) {
    const threads = await api.threads();
    const saved = id ?? await selection?.read();
    const target = id ?? (saved === '' ? undefined : threads.find(t => t.id === saved)?.id ?? threads[0]?.id);
    const detail = target ? await api.history(target) : undefined;
    update({ id: detail?.id, threads, messages: detail?.messages ?? [], loaded: true });
    if (id) await selection?.write(id);
  }
  return {
    snapshot: () => state,
    subscribe(fn: () => void) { listeners.add(fn); return () => { listeners.delete(fn); }; },
    restore: () => !state.loaded ? run(() => restore()) : undefined,
    refreshThreads: () => run(async () => { update({ threads: await api.threads() }); }),
    open: (id: string) => run(() => restore(id)),
    startNew: () => run(async () => {
      update({ id: undefined, messages: [], loaded: true });
      await selection?.write('');
    }),
    send: (input: string, language: string, share = false) => run(async () => {
      const prompt = input.trim();
      if (!prompt) return;
      if (!state.loaded) await restore();
      const { reply, conversationId } = await api.chat(prompt, state.id, share, language);
      const thread = state.threads.find(t => t.id === conversationId) ?? { id: conversationId, title: prompt.slice(0, 100) };
      update({ id: conversationId, messages: [...state.messages, { role: 'USER', content: prompt }, { role: 'ASSISTANT', content: reply }],
        threads: [thread, ...state.threads.filter(t => t.id !== conversationId)] });
      await selection?.write(conversationId);
      return reply;
    }),
  };
}

export function createCoachApi(request: Request) {
  async function confirmedWrite(path: string, body: object) {
    const saved = await request<{ id: string }>(path, post(body));
    if (!saved?.id) throw new Error('Save was not acknowledged. Check your log before retrying.');
    return saved;
  }
  return {
    threads: () => request<Thread[]>('/ai/conversations'),
    history: (id: string) => request<Thread & { messages: Message[] }>(`/ai/conversations/${encodeURIComponent(id)}`),
    async chat(prompt: string, conversationId?: string, includeSummary = false, language?: string) {
      const result = await request<{ conversationId: string; reply: string }>('/ai/chat', post({
        prompt, conversationId, language, ...(includeSummary ? { includeSummary: true } : {}),
      }));
      if (!result?.conversationId || !result.reply?.trim()) throw new Error('No saved coach reply was returned. Check history before resending.');
      return result;
    },
    async transcribe(recording: { audioBase64: string; mimeType: string }, language: string) {
      const result = await request<{ transcript: string }>('/ai/speech-to-text', post({ ...recording, language }));
      if (!result?.transcript?.trim()) throw new Error('No speech detected.');
      return result.transcript.trim();
    },
    async speech(text: string, language: string) {
      const result = await request<{ audioBase64: string; mimeType: string }>('/ai/text-to-speech', post({ text, language }));
      if (result?.mimeType !== 'audio/wav' || !result.audioBase64) throw new Error('No playable audio was returned.');
      return `data:audio/wav;base64,${result.audioBase64}`;
    },
    async previewMeal(transcript: string) {
      return (await request<{ items: Meal[] }>('/ai/parse-meal', post({ transcript }))).items;
    },
    async previewWorkout(transcript: string) {
      return (await request<{ sets: SetEstimate[] }>('/ai/parse-workout', post({ transcript }))).sets;
    },
    async exercises(workout: { exercises: { id: string; exerciseName: string; order: number }[] }, name: string) {
      const existing = workout.exercises.filter(e => e.exerciseName.toLowerCase().includes(name.toLowerCase()));
      if (existing.length) return existing.map(e => ({
        label: `${e.exerciseName} (workout #${e.order})`, target: { sessionExerciseId: e.id },
      }));
      const matches = await request<{ id: string; name: string }[]>(`/exercises?q=${encodeURIComponent(name.slice(0, 150))}&limit=20`);
      return matches.map(e => ({ label: e.name, target: { exerciseId: e.id } }));
    },
    logMeal(item: Meal, mealType: string) {
      return confirmedWrite('/meals', {
        mealType, name: item.name, calories: rounded(item.kcal), proteinGrams: rounded(item.p),
        carbsGrams: rounded(item.c), fatGrams: rounded(item.f),
        ...(item.serving.length <= 30 ? { quantity: 1, quantityUnit: item.serving } : {}),
      });
    },
    logSet(workoutId: string, target: Target, set: SetEstimate) {
      return confirmedWrite(`/workouts/${encodeURIComponent(workoutId)}/sets`, {
        ...target, reps: set.reps, ...(set.weightKg === null ? {} : { weightKg: rounded(set.weightKg) }),
      });
    },
  };
}
