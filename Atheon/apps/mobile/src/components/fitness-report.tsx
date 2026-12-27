import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useTheme } from '@/context/theme-context';
import { useJourney } from '@/context/journey-context';
import { formatMeasure } from '@/services/display-units';
import { NIGHT_PALETTE, PixelFonts, Radii, Space } from '@/constants/journey-theme';
import { useApiResource } from '@/hooks/use-api-resource';
import { GameButton } from './pixel-ui';
import { ErrorState, KeyValueRow, ScreenCard, ScreenLabel, ScreenSub, Skeleton } from './journey-ui';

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

export function FitnessReport({ weekly = false, goal }: { weekly?: boolean; goal?: string }) {
  const router = useRouter();
  const { palette } = useTheme();
  const { onboarding, accountDay: day } = useJourney();
  const { unitSystem } = onboarding.draft.settings;
  const { result, retry } = useApiResource<Report>(`${weekly ? '/analytics/weekly' : '/dashboard'}?date=${day}`);
  if ('loading' in result) return <View accessibilityLabel="Loading your fitness report"><Skeleton height={180} /><ScreenSub>Loading your records...</ScreenSub></View>;
  if ('error' in result) return <ErrorState message={result.error} onRetry={retry} />;
  const { data } = result;
  const targets = weekly ? null : data.dailyTargets;
  const measure = (n: number | null, kind: Parameters<typeof formatMeasure>[1]) => n === null ? 'Not logged' : formatMeasure(n, kind, unitSystem);
  const target = (value?: number | null, unit = '') => value == null ? '' : ` / ${measurement(value, unit)}`;
  const empty = !(data.workouts.completed || data.nutrition.entries || data.hydration.entries || data.activity.recordedDays || data.recovery.recordedDays);
  return <View style={{ gap: 10 }}>
    <View style={[reportStyles.hero, { backgroundColor: palette.mode === 'night' ? palette.card : NIGHT_PALETTE.cardSolid }]}>
      <Text style={reportStyles.kicker}>{weekly ? 'WEEKLY REVIEW' : 'TRAINING JOURNAL'}{goal ? `   /   ${goal.toUpperCase()}` : ''}</Text>
      <Text accessibilityRole="header" style={reportStyles.title}>{weekly ? 'Your week' : 'Your day'}</Text>
      <Text style={reportStyles.meta}>{weekly ? `${data.startDate} to ` : ''}{data.endDate} · {data.timezone}</Text>
      <View style={reportStyles.stats}>
        <View style={reportStyles.stat}><Text style={reportStyles.value}>{data.workouts.completed}</Text><Text style={reportStyles.meta}>Completed workouts</Text></View>
        <View style={reportStyles.stat}><Text style={reportStyles.value}>{measure(data.workouts.volumeKg, 'weight')}</Text><Text style={reportStyles.meta}>Lifting volume</Text></View>
      </View>
    </View>
    <GameButton label={weekly ? 'View workout progress' : 'Open workout'} onPress={() => router.push(weekly ? '/overload' : '/push')} />
    {empty && <ScreenSub>No records yet for this period. Log a workout, a meal, or water to get started.</ScreenSub>}
    <ScreenCard>
      <ScreenLabel>Nutrition & hydration</ScreenLabel>
      <KeyValueRow first label="Calories" value={measurement(data.nutrition.calories, ' kcal') + target(targets?.calorieTarget, ' kcal')} />
      <KeyValueRow label="Protein" value={measurement(data.nutrition.proteinGrams, ' g') + target(targets?.proteinTarget, ' g')} />
      <KeyValueRow label="Carbs / fat" value={`${measurement(data.nutrition.carbsGrams,' g')} / ${measurement(data.nutrition.fatGrams,' g')}`} />
      <KeyValueRow label="Water" value={measure(data.hydration.amountMl, 'water') + (targets?.waterTargetMl == null ? '' : ` / ${measure(targets.waterTargetMl, 'water')}`)} />
    </ScreenCard>
    <ScreenCard>
      <ScreenLabel>Activity & recovery</ScreenLabel>
      <KeyValueRow first label="Steps" value={measurement(data.activity.steps) + target(targets?.stepGoal)} />
      <KeyValueRow label="Workout time" value={measurement(data.workouts.durationSeconds === null ? null : data.workouts.durationSeconds / 60, ' min')} />
      <KeyValueRow label="Distance" value={measure(data.activity.distanceMeters, 'distance')} />
      <KeyValueRow label={weekly ? 'Average sleep' : 'Sleep'} value={measurement(data.recovery.averageSleepMinutes, ' min')} />
      <KeyValueRow label={weekly ? 'Average soreness' : 'Soreness'} value={measurement(data.recovery.averageSoreness, ' / 10')} />
    </ScreenCard>
  </View>;
}

const reportStyles = StyleSheet.create({
  hero: { borderRadius: Radii.card, padding: Space.lg, gap: 6 },
  kicker: { color: NIGHT_PALETTE.textPrimary, fontFamily: PixelFonts.pixel, fontSize: 9, lineHeight: 16 },
  title: { color: '#FFFFFF', fontFamily: PixelFonts.displayBold, fontSize: 38 },
  meta: { color: NIGHT_PALETTE.textPrimary, fontFamily: PixelFonts.body, fontSize: 14 },
  stats: { marginTop: Space.md, paddingTop: Space.md, borderTopColor: NIGHT_PALETTE.borderStrong, borderTopWidth: 1, flexDirection: 'row', flexWrap: 'wrap', gap: Space.md },
  stat: { flexGrow: 1, flexBasis: 110, gap: 3 },
  value: { color: '#FFFFFF', fontFamily: PixelFonts.pixel, fontSize: 18, lineHeight: 28 },
});
