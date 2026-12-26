import { JourneyShell } from '@/components/journey-shell';
import { FitnessReport } from '@/components/fitness-report';

export default function WeeklyAnalyticsScreen() {
  return <JourneyShell stepNumber="08">
    <FitnessReport weekly />
  </JourneyShell>;
}
