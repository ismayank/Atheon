import { Text } from 'react-native';
import { JourneyShell } from '@/components/journey-shell';
import { JourneyButton, ScreenTitle } from '@/components/journey-ui';
import { LoadingScreen } from '@/components/loading-screen';
import { useJourney } from '@/context/journey-context';
import { useTheme } from '@/context/theme-context';

export default function OnboardingCheck() {
  const { onboarding, profileError, refreshUserFromApi, logout } = useJourney();
  const { palette } = useTheme();
  const error = onboarding.phase === 'failed' ? onboarding.error : profileError;
  if (!error) return <LoadingScreen label="Checking your saved setup..." />;
  return <JourneyShell stepNumber="01">
    <ScreenTitle>Setup could not be loaded</ScreenTitle>
    <Text accessibilityRole="alert" style={{ color: palette.textPrimary }}>{error}</Text>
    <JourneyButton label="Retry" onPress={() => {
      if (onboarding.phase === 'failed') void onboarding.load();
      if (profileError) void refreshUserFromApi();
    }} />
    <JourneyButton label="Sign out" variant="ghost" onPress={() => void logout()} />
  </JourneyShell>;
}
