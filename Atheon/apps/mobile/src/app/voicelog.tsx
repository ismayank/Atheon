import { useState } from 'react';
import { Text, View } from 'react-native';
import { useIsFocused, useLocalSearchParams, useRouter } from 'expo-router';
import { JourneyShell } from '@/components/journey-shell';
import { GameButton, ScreenCard, ScreenLabel, ScreenSub, ScreenTitle, ScreenTopRow } from '@/components/journey-ui';
import { Action, Draft, MicControls, Status, styles, useCoachAction, useCoachApi } from '@/components/coach-controls';
import { useAccount } from '@/context/account-context';
import { useTheme } from '@/context/theme-context';
import { useLiveAudio } from '@/hooks/use-live-audio';
import type { ActiveWorkout, ExerciseOption, MealItem, MealType, VoiceLanguage, WorkoutSet } from '@/services/sarvam-ai';

type Mode = 'meal' | 'workout';
type Preview =
  | { mode: 'meal'; items: MealItem[] }
  | { mode: 'workout'; sets: WorkoutSet[]; workout: ActiveWorkout | null };
const mealTypes: MealType[] = ['BREAKFAST', 'LUNCH', 'DINNER', 'SNACK', 'OTHER'];

export default function VoiceLog() {
  const { session } = useAccount();
  const focused = useIsFocused();
  const { mode } = useLocalSearchParams<{ mode?: string }>();
  return focused && session ? <Logger key={`${session.user.id}:${mode}`} initialMode={mode === 'workout' ? mode : 'meal'} /> : null;
}

function Logger({ initialMode }: { initialMode: Mode }) {
  const api = useCoachApi();
  const router = useRouter();
  const audio = useLiveAudio();
  const { palette } = useTheme();
  const { run, busy, error, mounted } = useCoachAction();
  const [mode, setMode] = useState(initialMode);
  const [language, setLanguage] = useState<VoiceLanguage>('en-IN');
  const [draft, setDraft] = useState('');
  const [preview, setPreview] = useState<Preview | null>(null);
  const [mealType, setMealType] = useState<MealType>('OTHER');
  const [notice, setNotice] = useState('');
  const [index, setIndex] = useState(0);
  const [query, setQuery] = useState('');
  const [options, setOptions] = useState<ExerciseOption[] | null>(null);
  const [option, select] = useState<ExerciseOption | null>(null);
  const locked = !!busy || audio.recording;
  const current = preview?.mode === 'workout' ? preview.sets[index] : undefined;
  const meal = preview?.mode === 'meal' ? preview.items[index] : undefined;

  function reset() {
    setPreview(null); setIndex(0); setOptions(null); select(null); setNotice(''); setQuery('');
  }
  function edit(text: string) {
    reset(); setDraft(text);
  }
  function record() {
    void run(audio.recording ? 'Transcribing…' : 'Opening microphone…', async () => {
      reset();
      if (!audio.recording) {
        await audio.start();
        setDraft('');
        return;
      }
      const capture = await audio.finish();
      if (mounted.current) setDraft(await api.transcribe(capture, language));
    });
  }
  function parse() {
    void run('Preparing preview…', async () => {
      reset();
      const text = draft.trim();
      if (!text || text.length > 4000) throw new Error('Enter a description of 1 to 4,000 characters.');
      if (mode === 'meal') {
        const items = await api.previewMeal(text);
        if (!items.length) throw new Error('No meal items found. Edit your description and try again.');
        setPreview({ mode, items });
      } else {
        const sets = await api.previewWorkout(text);
        if (!sets.length) throw new Error('No strength sets found. Include an exercise and rep count.');
        if (!mounted.current) return;
        const workout = await api.activeWorkout();
        setPreview({ mode, sets, workout });
        setQuery(sets[0].exercise);
      }
    });
  }

  function advance(p: Preview, logged: boolean) {
    const total = p.mode === 'meal' ? p.items.length : p.sets.length;
    setOptions(null); select(null);
    setNotice(logged ? `Saved ${p.mode === 'meal' ? p.items[index].name : p.sets[index].exercise}.` : 'Item skipped.');
    if (index + 1 >= total) {
      setPreview(null); setDraft(''); setIndex(0);
    } else {
      setIndex(index + 1);
      if (p.mode === 'workout') setQuery(p.sets[index + 1].exercise);
    }
  }

  function confirm() {
    if (!preview || locked) return;
    void run('Saving confirmed item…', async () => {
      if (preview.mode === 'meal' && meal) await api.logMeal(meal, mealType);
      else if (preview.mode === 'workout' && current && preview.workout && option) {
        await api.logSet(preview.workout.id, option.target, current);
      } else return;
      advance(preview, true);
    });
  }
  return <JourneyShell stepNumber="09">
    <ScreenTopRow left="Voice log" right={mode === 'meal' ? 'Nutrition' : 'Training'} />
    <ScreenTitle>{mode === 'meal' ? 'Describe your meal' : 'Describe your sets'}</ScreenTitle>
    <View style={styles.row}>{(['meal', 'workout'] as const).map(m =>
      <Action key={m} label={m === 'meal' ? 'Meal' : 'Workout'} selected={mode === m} disabled={locked}
        onPress={() => { if (m !== mode) { edit(''); setMode(m); } }} />)}</View>
    <ScreenSub>Type a description, or record and stop to send audio to Sarvam for transcription. Nothing is logged until you confirm each item.</ScreenSub>
    <MicControls audio={audio} language={language} changeLanguage={setLanguage} onPress={record} busy={!!busy} />
    <Draft value={draft} onChangeText={edit} maxLength={4000} disabled={locked}
      placeholder={mode === 'meal' ? 'Food and serving sizes' : 'Exercise, reps and optional weight'} />
    {!preview && <GameButton label="Preview entries" onPress={parse} disabled={locked || !draft.trim()} />}
    {notice ? <Text accessibilityLiveRegion="polite" style={{ color: palette.text }}>{notice}</Text> : null}
    {preview && <ScreenCard style={{ gap: 10 }}>
      <ScreenLabel>Unsaved preview · {index + 1} of {preview.mode === 'meal' ? preview.items.length : preview.sets.length}</ScreenLabel>
      {meal && <>
        <ScreenTitle>{meal.name}</ScreenTitle>
        <ScreenSub>{meal.serving} · estimated {meal.kcal} kcal · protein {meal.p} g · carbs {meal.c} g · fat {meal.f} g</ScreenSub>
        <View style={styles.row}>{mealTypes.map(t => <Action key={t} label={t} selected={t === mealType} disabled={locked} onPress={() => setMealType(t)} />)}</View>
      </>}
      {current && preview.mode === 'workout' && <>
        <ScreenTitle>{current.exercise}</ScreenTitle>
        <ScreenSub>{current.reps} reps · {current.weightKg === null ? 'weight not specified' : `${current.weightKg} kg`}</ScreenSub>
        {preview.workout ? <>
          <ScreenSub>Log to: {preview.workout.name || 'Active workout'}. Choose the matching exercise.</ScreenSub>
          <Draft value={query} onChangeText={s => { setQuery(s); setOptions(null); select(null); }} disabled={locked}
            maxLength={150} placeholder="Exercise name to match" />
          <Action label="Find matching exercises" disabled={locked || !query.trim()} onPress={() => {
            const workout = preview.workout;
            if (workout) void run('Finding exercises…', async () => {
              select(null); setOptions(null); setOptions(await api.exercises(workout, query.trim()));
            });
          }} />
          {options?.length === 0 && <ScreenSub>No matching exercise. Try a shorter name.</ScreenSub>}
          {options?.map((o, n) => <Action key={n} label={o.label} selected={option === o} disabled={locked} onPress={() => select(o)} />)}
        </> : <>
          <ScreenSub>Start a workout before logging sets. No sets have been saved.</ScreenSub>
          <Action label="Open workouts" onPress={() => router.push('/push')} />
        </>}
      </>}
      <GameButton label={meal ? 'Confirm & log this food' : 'Confirm & log this set'} disabled={locked || (!meal && !option)} onPress={confirm} />
      <Action label="Skip this item" disabled={locked} onPress={() => advance(preview, false)} />
      <Action label="Discard remaining preview" disabled={locked} onPress={reset} />
    </ScreenCard>}
    <Status busy={busy} error={error} />
  </JourneyShell>;
}
