import { useEffect, useState } from 'react';
import { Animated, Easing, Platform, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BrandMark } from '@/components/brand-mark';
import { AmbientBlobs } from '@/components/glass-surface';
import { PixelProgressBar } from '@/components/pixel-ui';
import { PixelFonts, Space } from '@/constants/journey-theme';
import { useTheme } from '@/context/theme-context';

function RetroGround({ isDay }: { isDay: boolean }) {
  const turf = isDay ? '#35C759' : '#2B8E4A';
  const turfDark = isDay ? '#249A43' : '#1D6B36';
  const soil = isDay ? '#8D5A36' : '#3B2C4A';
  const soilAlt = isDay ? '#734628' : '#2C1F38';
  const border = isDay ? '#111827' : '#050814';
  return (
    <View pointerEvents="none" style={[styles.groundWrap, { borderTopColor: border }]}>
      <View style={styles.groundRow}>
        {Array.from({ length: 18 }).map((_, i) => (
          <View
            key={`lt-${i}`}
            style={{ flex: 1, height: 6, backgroundColor: i % 3 === 0 ? turfDark : turf }}
          />
        ))}
      </View>
      <View style={styles.groundRow}>
        {Array.from({ length: 18 }).map((_, i) => (
          <View
            key={`ls-${i}`}
            style={{ flex: 1, height: 8, backgroundColor: i % 2 === 0 ? soil : soilAlt }}
          />
        ))}
      </View>
    </View>
  );
}

function DumbbellLoader({ label }: { label: string }) {
  const { mode, reduceMotion } = useTheme();
  const isDay = mode === 'day';
  const [lift] = useState(() => new Animated.Value(0));

  useEffect(() => {
    lift.setValue(0);
    if (reduceMotion) return;
    const useNative = Platform.OS !== 'web';
    const rep = (toValue: number, duration: number, easing: (value: number) => number) =>
      Animated.timing(lift, {
        toValue,
        duration,
        easing,
        useNativeDriver: useNative,
        isInteraction: false,
      });
    const reps = Animated.loop(
      Animated.sequence([
        rep(1, 460, Easing.out(Easing.cubic)),
        Animated.delay(140),
        rep(0, 620, Easing.inOut(Easing.quad)),
        Animated.delay(180),
      ]),
    );
    reps.start();
    return () => reps.stop();
  }, [lift, reduceMotion]);

  return (
    <View style={styles.stage} accessible accessibilityRole="progressbar" accessibilityLabel={label}>
      <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden aria-hidden>
        <Animated.View
          style={{
            transform: [
              {
                translateY: reduceMotion
                  ? -6
                  : lift.interpolate({ inputRange: [0, 1], outputRange: [0, -18] }),
              },
            ],
          }}>
          <Svg width={96} height={40} viewBox="0 0 44 18">
            <Path
              fill={isDay ? '#111827' : '#FFFFFF'}
              d="M0 8h44v2H0z M2 5h3v8H2z M6 2h2V0h3v2h2v14h-2v2H8v-2H6z M31 2h2V0h3v2h2v14h-2v2h-3v-2h-2z M39 5h3v8h-3z"
            />
            <Path fill="#FFD12E" d="M16 7h2v4h-2z M21 7h2v4h-2z M26 7h2v4h-2z" />
          </Svg>
        </Animated.View>
        <Animated.View
          style={[
            styles.shadow,
            {
              backgroundColor: isDay ? '#111827' : '#04060F',
              transform: [
                {
                  scaleX: reduceMotion
                    ? 1
                    : lift.interpolate({ inputRange: [0, 1], outputRange: [1, 0.58] }),
                },
              ],
            },
          ]}
        />
      </View>
    </View>
  );
}

/**
 * Shared retro 8-bit splash / OTP loading screen.
 */
export function LoadingScreen({ label }: { label: string }) {
  const { mode, reduceMotion } = useTheme();
  const isDay = mode === 'day';
  const bg = isDay ? '#EAF6FF' : '#0B1030';
  const border = isDay ? '#111827' : '#050814';
  const shadow = isDay ? '#111827' : '#04060F';
  const [pct, setPct] = useState(reduceMotion ? 75 : 22);

  useEffect(() => {
    if (reduceMotion) return;
    const id = setInterval(() => {
      setPct((p) => (p >= 92 ? 22 : p + 14));
    }, 360);
    return () => clearInterval(id);
  }, [reduceMotion]);

  return (
    <View style={[styles.root, { backgroundColor: bg }]} accessibilityState={{ busy: true }}>
      <AmbientBlobs />
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <View style={styles.center}>
          <View style={styles.cardOuter}>
            <View style={[styles.cardShadow, { backgroundColor: shadow }]} />
            <View
              style={[
                styles.cardFace,
                { backgroundColor: isDay ? '#FFFFFF' : '#141B44', borderColor: border },
              ]}>
              <View style={[styles.kickerChip, { backgroundColor: '#FFD12E', borderColor: border }]}>
                <Text style={styles.kickerText}>LOADING</Text>
              </View>
              <BrandMark variant="wordmark" width={180} />
              <DumbbellLoader label={label} />
              <View style={styles.barWrap}>
                <PixelProgressBar pct={pct} color="#35C759" segments={14} height={14} borderColor={border} />
              </View>
              <Text
                accessibilityLiveRegion="polite"
                style={[styles.label, { color: isDay ? '#111827' : '#FFFFFF' }]}>
                {label}
              </Text>
            </View>
          </View>
        </View>
        <RetroGround isDay={isDay} />
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  safe: {
    flex: 1,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Space.lg,
  },
  cardOuter: {
    width: '100%',
    maxWidth: 340,
    position: 'relative',
    paddingRight: 4,
    paddingBottom: 4,
  },
  cardShadow: {
    position: 'absolute',
    top: 4,
    left: 4,
    right: 0,
    bottom: 0,
    borderRadius: 8,
  },
  cardFace: {
    borderWidth: 3,
    borderRadius: 8,
    paddingHorizontal: Space.lg,
    paddingVertical: Space.lg,
    alignItems: 'center',
    gap: 14,
  },
  kickerChip: {
    borderWidth: 2,
    borderRadius: 4,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  kickerText: {
    color: '#111827',
    fontSize: 8.5,
    fontFamily: PixelFonts.pixel,
    letterSpacing: 0.6,
  },
  stage: {
    paddingTop: 18,
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  shadow: {
    alignSelf: 'center',
    width: 62,
    height: 4,
    borderRadius: 2,
    marginTop: 6,
    opacity: 0.35,
  },
  barWrap: {
    width: '100%',
  },
  label: {
    fontFamily: PixelFonts.bodyBold,
    fontSize: 15,
    textAlign: 'center',
  },
  groundWrap: {
    borderTopWidth: 3,
    width: '100%',
  },
  groundRow: {
    flexDirection: 'row',
    width: '100%',
  },
});
