import { useEffect } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useFonts } from 'expo-font';
import { PressStart2P_400Regular } from '@expo-google-fonts/press-start-2p';
import {
  Newsreader_500Medium,
  Newsreader_600SemiBold,
} from '@expo-google-fonts/newsreader';
import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
} from '@expo-google-fonts/inter';

import { Toast } from '@/components/pixel-ui';
import { JourneyProvider } from '@/context/journey-context';
import { RewardsProvider, useRewards } from '@/context/rewards-context';
import { PixelThemeProvider } from '@/context/theme-context';

SplashScreen.preventAutoHideAsync();

function AppNavigator() {
  const { toastMsg, clearToast } = useRewards();
  return (
    <>
      <Stack screenOptions={{ headerShown: false, animation: 'slide_from_right' }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="home" />
        <Stack.Screen name="permissions" />
        <Stack.Screen name="goal" />
        <Stack.Screen name="targets" />
        <Stack.Screen name="push" />
        <Stack.Screen name="overload" />
        <Stack.Screen name="steps" />
        <Stack.Screen name="analytics" />
        <Stack.Screen name="voicelog" />
        <Stack.Screen name="foodsearch" />
        <Stack.Screen name="nutrition" />
        <Stack.Screen name="sleep" />
        <Stack.Screen name="hydration" />
        <Stack.Screen name="coach" />
        <Stack.Screen name="voicecoach" />
        <Stack.Screen name="help" />
        <Stack.Screen name="profile" />
      </Stack>
      <Toast message={toastMsg} onHide={clearToast} />
    </>
  );
}

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    PressStart2P_400Regular,
    Newsreader_500Medium,
    Newsreader_600SemiBold,
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
  });

  useEffect(() => {
    if (fontsLoaded) {
      SplashScreen.hideAsync().catch(() => {});
    }
  }, [fontsLoaded]);

  if (!fontsLoaded) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <PixelThemeProvider>
        <RewardsProvider>
          <JourneyProvider>
            <AppNavigator />
          </JourneyProvider>
        </RewardsProvider>
      </PixelThemeProvider>
    </GestureHandlerRootView>
  );
}
