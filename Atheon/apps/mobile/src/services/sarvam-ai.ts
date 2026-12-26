export type CoachRequest = <T>(path: string, options?: RequestInit) => Promise<T>;
export type VoiceLanguage = 'en-IN' | 'hi-IN';
export type Thread = { id: string; title: string };
export type Message = { role: 'USER' | 'ASSISTANT' | 'SYSTEM'; content: string };
export type MealType = 'BREAKFAST' | 'LUNCH' | 'DINNER' | 'SNACK' | 'OTHER';
export type MealItem = { name: string; serving: string; kcal: number; p: number; c: number; f: number };
export type WorkoutSet = { exercise: string; reps: number; weightKg: number | null };
export type ExerciseOption = { label: string; target: { exerciseId: string } | { sessionExerciseId: string } };
export type ActiveWorkout = { id: string; name: string | null; exercises: { id: string; exerciseId: string; exerciseName: string; order: number }[] };

const post = (body: object): RequestInit => ({ method: 'POST', body: JSON.stringify(body) });
const rounded = (n: number) => Math.round(n * 100) / 100;

export function createCoachApi(request: CoachRequest) {
  async function confirmedWrite(path: string, body: object) {
    const saved = await request<{ id: string }>(path, post(body));
    if (!saved?.id) throw new Error('Save was not acknowledged. Check your log before retrying.');
    return saved;
  }
  return {
    threads: () => request<Thread[]>('/ai/conversations'),
    history: (id: string) => request<Thread & { messages: Message[] }>(`/ai/conversations/${encodeURIComponent(id)}`),
    async chat(prompt: string, conversationId?: string, includeSummary = false) {
      const result = await request<{ conversationId: string; reply: string }>('/ai/chat', post({
        prompt, conversationId, ...(includeSummary ? { includeSummary: true } : {}),
      }));
      if (!result?.conversationId || !result.reply?.trim()) throw new Error('No coach reply was returned. Check history before resending.');
      return result;
    },
    async transcribe(recording: { audioBase64: string; mimeType: string }, language: VoiceLanguage) {
      const result = await request<{ transcript: string }>('/ai/speech-to-text', post({ ...recording, language }));
      if (!result?.transcript?.trim()) throw new Error('No speech detected. Try again or type instead.');
      return result.transcript.trim();
    },
    async speech(text: string, language: VoiceLanguage) {
      const result = await request<{ audioBase64: string; mimeType: string }>('/ai/text-to-speech', post({ text, language }));
      if (result?.mimeType !== 'audio/wav' || !result.audioBase64) throw new Error('No playable audio was returned.');
      return `data:audio/wav;base64,${result.audioBase64}`;
    },
    async previewMeal(transcript: string) {
      return (await request<{ items: MealItem[] }>('/ai/parse-meal', post({ transcript }))).items;
    },
    async previewWorkout(transcript: string) {
      return (await request<{ sets: WorkoutSet[] }>('/ai/parse-workout', post({ transcript }))).sets;
    },
    async activeWorkout() {
      return (await request<{ session: ActiveWorkout | null }>('/workouts/active')).session;
    },
    async exercises(workout: ActiveWorkout, name: string): Promise<ExerciseOption[]> {
      const existing = workout.exercises.filter(e => e.exerciseName.toLowerCase().includes(name.toLowerCase()));
      const options: ExerciseOption[] = existing.map(e => ({
        label: `${e.exerciseName} (workout #${e.order})`, target: { sessionExerciseId: e.id },
      }));
      if (options.length) return options;
      const matches = await request<{ id: string; name: string }[]>(`/exercises?q=${encodeURIComponent(name.slice(0, 150))}&limit=20`);
      return matches.map(e => ({ label: e.name, target: { exerciseId: e.id } }));
    },
    logMeal(item: MealItem, mealType: MealType) {
      return confirmedWrite('/meals', {
        mealType, name: item.name, calories: rounded(item.kcal), proteinGrams: rounded(item.p),
        carbsGrams: rounded(item.c), fatGrams: rounded(item.f),
        ...(item.serving.length <= 30 ? { quantity: 1, quantityUnit: item.serving } : {}),
      });
    },
    logSet(workoutId: string, target: ExerciseOption['target'], set: WorkoutSet) {
      return confirmedWrite(`/workouts/${encodeURIComponent(workoutId)}/sets`, {
        ...target, reps: set.reps, ...(set.weightKg === null ? {} : { weightKg: rounded(set.weightKg) }),
      });
    },
  };
}
