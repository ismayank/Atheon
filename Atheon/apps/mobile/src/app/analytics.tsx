import { useRouter } from 'expo-router';
import { JourneyShell } from '@/components/journey-shell';
import { FitnessReport } from '@/components/fitness-report';
import { GameButton } from '@/components/pixel-ui';

export default function WeeklyAnalyticsScreen() {
  const router = useRouter();
  return <JourneyShell stepNumber="08">
    <FitnessReport weekly />
    <GameButton label="Workout progress" onPress={() => router.push('/overload')} />
  </JourneyShell>;
}
