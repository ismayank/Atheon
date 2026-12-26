import { useEffect, useState } from 'react';
import { Animated, Easing, Platform, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BrandMark } from '@/components/brand-mark';
import { PixelFonts, Space } from '@/constants/journey-theme';
import { useTheme } from '@/context/theme-context';

function DumbbellLoader({ label }: { label: string }) {
  const { palette, reduceMotion } = useTheme();
  const [lift] = useState(() => new Animated.Value(0));
  useEffect(() => {
    lift.setValue(0);
    if (reduceMotion) return;
    const rep = (toValue: number, duration: number, easing: (value: number) => number) =>
      Animated.timing(lift, { toValue, duration, easing, useNativeDriver: Platform.OS !== 'web', isInteraction: false });
    const reps = Animated.loop(Animated.sequence([
      rep(1, 460, Easing.out(Easing.cubic)), Animated.delay(180),
      rep(0, 640, Easing.inOut(Easing.quad)), Animated.delay(200),
    ]));
    reps.start();
    return () => reps.stop();
  }, [lift, reduceMotion]);

  return <View style={styles.stage} accessible accessibilityRole="progressbar" accessibilityLabel={label}>
    <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden aria-hidden>
      <Animated.View style={{ transform: [{ translateY: reduceMotion ? -6 : lift.interpolate({ inputRange: [0, 1], outputRange: [0, -16] }) }] }}>
        <Svg width={88} height={36} viewBox="0 0 44 18">
          <Path fill={palette.text} d="M0 8h44v2H0z M2 5h3v8H2z M6 2h2V0h3v2h2v14h-2v2H8v-2H6z M31 2h2V0h3v2h2v14h-2v2h-3v-2h-2z M39 5h3v8h-3z" />
          <Path fill={palette.subtle} d="M16 7h2v4h-2z M21 7h2v4h-2z M26 7h2v4h-2z" />
        </Svg>
      </Animated.View>
      <Animated.View style={[styles.shadow, { backgroundColor: palette.borderStrong, transform: [{
        scaleX: reduceMotion ? 1 : lift.interpolate({ inputRange: [0, 1], outputRange: [1, 0.62] }),
      }] }]} />
    </View>
  </View>;
}

export function LoadingScreen({ label }: { label: string }) {
  const { palette } = useTheme();
  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: palette.canvas }]} accessibilityState={{ busy: true }}>
      <BrandMark variant="wordmark" />
      <DumbbellLoader label={label} />
      <Text accessibilityLiveRegion="polite" style={[styles.label, { color: palette.text }]}>{label}</Text>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: Space.md, padding: Space.lg },
  stage: { paddingTop: 18, alignItems: 'center', justifyContent: 'flex-end' },
  shadow: { alignSelf: 'center', width: 56, height: 2, marginTop: 5 },
  label: { fontFamily: PixelFonts.displayBold, fontSize: 19, textAlign: 'center' },
});
