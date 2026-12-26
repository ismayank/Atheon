import { ActivityIndicator, View } from 'react-native';
import { useApiResource } from '@/hooks/use-api-resource';
import { GameButton } from './pixel-ui';
import { KeyValueRow, ScreenCard, ScreenLabel, ScreenSub, ScreenTitle } from './journey-ui';

type Report = {
  startDate: string; endDate: string; timezone: string;
  nutrition: { entries: number; calories: number | null; proteinGrams: number | null; carbsGrams: number | null; fatGrams: number | null };
  workouts: { completed: number; volumeKg: number; durationSeconds: number | null };
  activity: { recordedDays: number; steps: number | null; distanceMeters: number | null };
  hydration: { entries: number; amountMl: number | null };
  recovery: { recordedDays: number; averageSleepMinutes: number | null; averageSoreness: number | null };
  dailyTargets: { calorieTarget: number | null; proteinTarget: number | null; waterTargetMl: number | null; stepGoal: number | null } | null;
};

function measurement(n: number | null, unit = '') {
  return n === null ? 'Not logged' : `${n.toLocaleString(undefined, { maximumFractionDigits: 1 })}${unit}`;
}

export function FitnessReport({ weekly = false }: { weekly?: boolean }) {
  const { result, retry } = useApiResource<Report>(weekly ? '/analytics/weekly' : '/dashboard');
  if ('loading' in result) return <ScreenCard><ActivityIndicator accessibilityLabel="Loading fitness report" /><ScreenSub>Loading your records...</ScreenSub></ScreenCard>;
  if ('error' in result) return <ScreenCard><ScreenSub>{result.error}</ScreenSub><GameButton label="Retry report" onPress={retry} /></ScreenCard>;
  const { data } = result;
  const targets = weekly ? null : data.dailyTargets;
  const target = (value?: number | null, unit = '') => value == null ? '' : ` / ${measurement(value, unit)}`;
  const empty = !(data.workouts.completed || data.nutrition.entries || data.hydration.entries || data.activity.recordedDays || data.recovery.recordedDays);
  return <View style={{ gap: 10 }}>
    <ScreenTitle>{weekly ? 'Weekly analytics' : 'Your day'}</ScreenTitle>
    <ScreenSub>{weekly ? `${data.startDate} to ` : ''}{data.endDate} · {data.timezone}</ScreenSub>
    {empty && <ScreenSub>No records yet for this period. Log a workout, a meal, or water to get started.</ScreenSub>}
    <ScreenCard>
      <ScreenLabel>Training</ScreenLabel>
      <KeyValueRow first label="Completed workouts" value={String(data.workouts.completed)} />
      <KeyValueRow label="Lifting volume" value={measurement(data.workouts.volumeKg, ' kg')} />
      <KeyValueRow label="Workout time" value={measurement(data.workouts.durationSeconds === null ? null : data.workouts.durationSeconds / 60, ' min')} />
    </ScreenCard>
    <ScreenCard>
      <ScreenLabel>Nutrition & hydration</ScreenLabel>
      <KeyValueRow first label="Calories" value={measurement(data.nutrition.calories, ' kcal') + target(targets?.calorieTarget, ' kcal')} />
      <KeyValueRow label="Protein" value={measurement(data.nutrition.proteinGrams, ' g') + target(targets?.proteinTarget, ' g')} />
      <KeyValueRow label="Carbs / fat" value={`${measurement(data.nutrition.carbsGrams,' g')} / ${measurement(data.nutrition.fatGrams,' g')}`} />
      <KeyValueRow label="Water" value={measurement(data.hydration.amountMl,' mL') + target(targets?.waterTargetMl,' mL')} />
    </ScreenCard>
    <ScreenCard>
      <ScreenLabel>Activity & recovery</ScreenLabel>
      <KeyValueRow first label="Steps" value={measurement(data.activity.steps) + target(targets?.stepGoal)} />
      <KeyValueRow label="Distance" value={measurement(data.activity.distanceMeters, ' m')} />
      <KeyValueRow label={weekly ? 'Average sleep' : 'Sleep'} value={measurement(data.recovery.averageSleepMinutes, ' min')} />
      <KeyValueRow label={weekly ? 'Average soreness' : 'Soreness'} value={measurement(data.recovery.averageSoreness, ' / 10')} />
    </ScreenCard>
  </View>;
}
