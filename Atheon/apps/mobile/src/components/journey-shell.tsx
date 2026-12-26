import React, { useCallback, useState } from 'react';
import { Animated, Easing, Platform, StyleSheet } from 'react-native';
import { useFocusEffect } from 'expo-router';

import { Space } from '@/constants/journey-theme';
import { useTheme } from '@/context/theme-context';

/**
 * Lightweight content-only scroll container.
 * Header, sub-pills, FAB, and bottom tab bar live persistently in _layout.tsx
 * so switching tabs/pages is instant and never reloads the app chrome.
 */
export function JourneyShell({
  stepNumber,
  children,
}: {
  stepNumber: string;
  backgroundColor?: string;
  dark?: boolean;
  children: React.ReactNode;
}) {
  const { palette, reduceMotion } = useTheme();
  const [entry] = useState(() => new Animated.Value(1));
  useFocusEffect(useCallback(() => {
    if (Platform.OS !== 'web' || reduceMotion) return;
    entry.setValue(0);
    const motion = Animated.timing(entry, {
      toValue: 1, duration: 180, easing: Easing.out(Easing.cubic), useNativeDriver: false, isInteraction: false,
    });
    motion.start();
    return () => { motion.stop(); entry.setValue(1); };
  }, [entry, reduceMotion]));
  const isAuth = stepNumber === '01';

  return (
    <Animated.ScrollView
      style={[styles.scroll, { backgroundColor: palette.canvas }, Platform.OS === 'web' && !reduceMotion && {
        opacity: entry.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1] }),
        transform: [{ translateY: entry.interpolate({ inputRange: [0, 1], outputRange: [6, 0] }) }],
      }]}
      contentContainerStyle={[
        styles.content,
        { paddingTop: isAuth ? 28 : Space.md },
      ]}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled">
      {children}
    </Animated.ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: {
    flex: 1,
  },
  content: {
    flexGrow: 1,
    paddingHorizontal: Space.md,
    paddingBottom: 92,
    gap: Space.sm + 4,
    maxWidth: 640,
    width: '100%',
    alignSelf: 'center',
  },
});
