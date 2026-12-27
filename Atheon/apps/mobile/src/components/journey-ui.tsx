import React, { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View, ViewStyle } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';

import { PixelIcon } from '@/components/pixel-icon';
import { GameButton } from '@/components/pixel-ui';
import { PixelFonts, Radii, Space } from '@/constants/journey-theme';
import { useTheme } from '@/context/theme-context';

export { GameButton, QuestCard, XPBar, CoinBadge, ReadinessRing, StatTile, EmptyState, ErrorState, Skeleton, Toast } from '@/components/pixel-ui';

export function ScreenTopRow({
  left,
  right,
  icon,
}: {
  left: string;
  right: string;
  icon?: React.ReactNode;
  dark?: boolean;
}) {
  const { palette } = useTheme();
  return (
    <View style={styles.topRow}>
      <View style={styles.topLeft}>
        {icon}
        <Text style={[styles.topText, { color: palette.subtle }]}>{left}</Text>
      </View>
      <Text style={[styles.topText, { color: palette.subtle }]}>{right}</Text>
    </View>
  );
}

export function ScreenTitle({ children }: { children: React.ReactNode; dark?: boolean }) {
  const { palette } = useTheme();
  return <Text style={[styles.title, { color: palette.text }]}>{children}</Text>;
}

export function ScreenSub({ children, center = false }: { children: React.ReactNode; dark?: boolean; center?: boolean }) {
  const { palette } = useTheme();
  return (
    <Text style={[styles.sub, { color: palette.muted }, center && { textAlign: 'center' }]}>
      {children}
    </Text>
  );
}

export function ScreenLabel({ children }: { children: React.ReactNode; dark?: boolean }) {
  const { palette } = useTheme();
  return <Text style={[styles.label, { color: palette.subtle }]}>{children}</Text>;
}

export function StatHero({
  value,
  unit,
  color,
}: {
  value: string;
  unit?: string;
  color?: string;
  dark?: boolean;
}) {
  const { palette } = useTheme();
  return (
    <View style={styles.statRow}>
      <Text style={[styles.statNum, { color: color ?? palette.text }]}>{value}</Text>
      {unit ? <Text style={[styles.statUnit, { color: palette.muted }]}>{unit}</Text> : null}
    </View>
  );
}

export function ScoreBadge({
  score,
  label,
  sub,
  color,
}: {
  score: number;
  label: string;
  sub?: string;
  color?: string;
}) {
  const { palette, reduceMotion } = useTheme();
  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  const ring = color ?? palette.accent;
  const [displayScore, setDisplayScore] = useState(reduceMotion ? clamped : 0);
  const lastRef = useRef(reduceMotion ? clamped : 0);

  useEffect(() => {
    if (reduceMotion) {
      lastRef.current = clamped;
      const t = setTimeout(() => setDisplayScore(clamped), 0);
      return () => clearTimeout(t);
    }
    const from = lastRef.current;
    lastRef.current = clamped;
    const duration = 800;
    const start = Date.now();
    let rafId = 0;
    const tick = () => {
      const t = Math.min(1, (Date.now() - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplayScore(Math.round(from + (clamped - from) * eased));
      if (t < 1) rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [clamped, reduceMotion]);

  return (
    <View style={[styles.scoreRing, { borderColor: ring, backgroundColor: palette.card }]}>
      <Text style={[styles.scoreValue, { color: palette.textPrimary }]}>{displayScore}%</Text>
      <View style={styles.topLeft}>
        <PixelIcon name="readiness" size={14} fill={clamped / 100} color={palette.textSecondary} />
        <Text style={[styles.scoreLabel, { color: palette.textSecondary }]}>{label}</Text>
      </View>
      {sub ? <Text style={[styles.scoreSub, { color: palette.textSecondary }]}>{sub}</Text> : null}
    </View>
  );
}

export function ProgressBar({
  pct,
  color,
  large = false,
}: {
  pct: number;
  color?: string;
  large?: boolean;
  dark?: boolean;
}) {
  const { palette, reduceMotion } = useTheme();
  const clamped = Math.max(0, Math.min(100, pct));
  const fillPct = useSharedValue(reduceMotion ? clamped : 0);

  useEffect(() => {
    if (reduceMotion) {
      fillPct.value = clamped;
      return;
    }
    fillPct.value = withTiming(clamped, {
      duration: 500,
      easing: Easing.out(Easing.cubic),
    });
  }, [clamped, reduceMotion, fillPct]);

  const fillStyle = useAnimatedStyle(() => ({
    width: `${fillPct.value}%`,
  }));

  return (
    <View
      style={[
        styles.barTrack,
        large && styles.barLarge,
        { backgroundColor: palette.cardSoft, borderColor: palette.border },
      ]}>
      <Animated.View
        style={[
          styles.barFill,
          { backgroundColor: color ?? palette.accent },
          fillStyle,
        ]}
      />
    </View>
  );
}

export function MacroRow({
  label,
  value,
  pct,
  color,
}: {
  label: string;
  value: string;
  pct: number;
  color?: string;
  dark?: boolean;
}) {
  const { palette } = useTheme();
  return (
    <View style={styles.macroBlock}>
      <View style={styles.macroRow}>
        <Text style={[styles.macroLabel, { color: palette.muted }]}>{label}</Text>
        <Text style={[styles.macroValue, { color: palette.text }]}>{value}</Text>
      </View>
      <ProgressBar pct={pct} color={color ?? palette.accent} />
    </View>
  );
}

export function KeyValueRow({
  label,
  value,
  first = false,
  accent,
}: {
  label: string;
  value: string;
  first?: boolean;
  dark?: boolean;
  accent?: string;
}) {
  const { palette } = useTheme();
  return (
    <View
      style={[
        styles.kvRow,
        !first && { borderTopWidth: 1.5, borderTopColor: palette.border },
        first && { paddingTop: 0 },
      ]}>
      <Text style={[styles.kvLabel, { color: palette.muted }]}>{label}</Text>
      <Text style={[styles.kvValue, { color: accent ?? palette.text }]}>{value}</Text>
    </View>
  );
}

export function ScreenCard({
  children,
  style,
}: {
  children: React.ReactNode;
  dark?: boolean;
  style?: ViewStyle;
}) {
  const { palette } = useTheme();
  return (
    <View
      style={[
        styles.card,
        { backgroundColor: palette.card, borderColor: palette.border },
        style,
      ]}>
      {children}
    </View>
  );
}

export function ScreenChip({
  label,
  active = false,
  color,
  onPress,
}: {
  label: string;
  dark?: boolean;
  active?: boolean;
  color?: string;
  onPress?: () => void;
}) {
  const { palette } = useTheme();
  const accent = color ?? palette.borderStrong;
  const chipStyle = [
    styles.chip,
    { backgroundColor: palette.cardSoft, borderColor: palette.border },
    active && { backgroundColor: palette.card, borderColor: palette.borderStrong },
  ];
  const textStyle = [styles.chipText, { color: active ? palette.textPrimary : palette.textSecondary }];
  if (onPress) {
    return (
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        style={({ pressed }) => [...chipStyle, pressed && styles.pressed]}>
        <Text style={textStyle}>{label}</Text>
      </Pressable>
    );
  }
  return (
    <View style={[...chipStyle, color ? { borderColor: accent } : undefined]}>
      <Text style={textStyle}>{label}</Text>
    </View>
  );
}

export function JourneyButton({
  label,
  onPress,
  variant = 'accent',
  done = false,
  style,
}: {
  label: string;
  onPress: () => void;
  variant?: 'dark' | 'accent' | 'ghost' | 'coral';
  done?: boolean;
  style?: ViewStyle;
}) {
  const tone = done
    ? 'grass'
    : variant === 'coral'
      ? 'berry'
      : variant === 'ghost'
        ? 'neutral'
        : 'grass';
  return <GameButton label={label} onPress={onPress} tone={tone} style={style} />;
}

export function StepperControl({
  label,
  value,
  onDec,
  onInc,
  accent,
}: {
  label: string;
  value: string;
  onDec: () => void;
  onInc: () => void;
  accent?: string;
}) {
  const { palette } = useTheme();
  const color = accent ?? palette.grass;
  return (
    <View style={styles.stepperRow}>
      <Text style={[styles.stepperLabel, { color: palette.text }]}>{label}</Text>
      <View style={styles.stepperRight}>
        <Pressable
          onPress={onDec}
          accessibilityRole="button"
          accessibilityLabel={`Decrease ${label}`}
          style={({ pressed }) => [
            styles.stepBtn,
            { backgroundColor: palette.cardSoft, borderColor: palette.borderStrong },
            pressed && styles.pressed,
          ]}>
          <Text style={[styles.stepBtnText, { color: palette.text }]}>−</Text>
        </Pressable>
        <Text style={[styles.stepperVal, { color }]}>{value}</Text>
        <Pressable
          onPress={onInc}
          accessibilityRole="button"
          accessibilityLabel={`Increase ${label}`}
          style={({ pressed }) => [
            styles.stepBtn,
            { backgroundColor: palette.cardSoft, borderColor: palette.borderStrong },
            pressed && styles.pressed,
          ]}>
          <Text style={[styles.stepBtnText, { color: palette.text }]}>+</Text>
        </Pressable>
      </View>
    </View>
  );
}

function AnimatedChartBar({
  pct,
  hi,
  accent,
  neutral,
  index,
  reduceMotion,
}: {
  pct: number;
  hi?: boolean;
  accent: string;
  neutral: string;
  index: number;
  reduceMotion: boolean;
}) {
  const clamped = Math.max(8, Math.min(100, pct));
  const barHeight = useSharedValue(reduceMotion ? clamped : 0);

  useEffect(() => {
    if (reduceMotion) {
      barHeight.value = clamped;
      return;
    }
    barHeight.value = withDelay(
      index * 40,
      withTiming(clamped, {
        duration: 500,
        easing: Easing.out(Easing.cubic),
      }),
    );
  }, [clamped, index, reduceMotion, barHeight]);

  const animStyle = useAnimatedStyle(() => ({
    height: `${barHeight.value}%`,
  }));

  return (
    <Animated.View
      style={[
        styles.vbarFill,
        {
          backgroundColor: hi ? accent : neutral,
        },
        animStyle,
      ]}
    />
  );
}

export function VerticalBars({
  bars,
  height = 88,
  activeColor,
}: {
  bars: { label: string; pct: number; hi?: boolean }[];
  height?: number;
  activeColor?: string;
}) {
  const { palette, reduceMotion } = useTheme();
  const accent = activeColor ?? palette.accent;
  return (
    <View style={[styles.vbars, { height }]}>
      {bars.map((b, i) => (
        <View key={`${b.label}-${i}`} style={styles.vbarCol}>
          <View style={styles.vbarTrack}>
            <AnimatedChartBar
              pct={b.pct}
              hi={b.hi}
              accent={accent}
              neutral={palette.border}
              index={i}
              reduceMotion={reduceMotion}
            />
          </View>
          <Text style={[styles.vbarLabel, { color: b.hi ? accent : palette.textSecondary }]}>
            {b.label}
          </Text>
        </View>
      ))}
    </View>
  );
}

export function Waveform({
  heights,
  color,
  height = 48,
}: {
  heights: number[];
  color?: string;
  height?: number;
}) {
  const { palette } = useTheme();
  const barColor = color ?? palette.textSecondary;
  return (
    <View style={[styles.wave, { height }]}>
      {heights.map((h, i) => (
        <View
          key={i}
          style={[
            styles.waveBar,
            {
              height: `${Math.max(10, Math.min(100, h))}%`,
              backgroundColor: barColor,
            },
          ]}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  topLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  topText: {
    fontSize: 8.5,
    fontFamily: PixelFonts.pixel,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  title: {
    fontSize: 28,
    lineHeight: 33,
    fontFamily: PixelFonts.displayBold,
  },
  sub: {
    fontSize: 14,
    lineHeight: 20,
    fontFamily: PixelFonts.body,
  },
  label: {
    fontSize: 8.5,
    fontFamily: PixelFonts.pixel,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  statRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 8,
  },
  statNum: {
    fontSize: 40,
    lineHeight: 46,
    fontFamily: PixelFonts.displayBold,
    fontVariant: ['tabular-nums'],
  },
  statUnit: {
    fontSize: 14,
    fontFamily: PixelFonts.bodySemi,
  },
  scoreRing: {
    width: 132,
    height: 132,
    borderRadius: 66,
    borderWidth: 6,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    gap: 2,
  },
  scoreValue: {
    fontSize: 30,
    fontFamily: PixelFonts.displayBold,
    fontVariant: ['tabular-nums'],
  },
  scoreLabel: {
    fontSize: 8.5,
    fontFamily: PixelFonts.pixel,
    textTransform: 'uppercase',
  },
  scoreSub: {
    fontSize: 10.5,
    fontFamily: PixelFonts.bodySemi,
  },
  barTrack: {
    height: 8,
    borderRadius: Radii.pill,
    borderWidth: 1.5,
    overflow: 'hidden',
  },
  barLarge: {
    height: 12,
  },
  barFill: {
    height: '100%',
    borderRadius: Radii.pill,
  },
  macroBlock: {
    gap: 6,
  },
  macroRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
  },
  macroLabel: {
    fontSize: 13,
    fontFamily: PixelFonts.bodySemi,
  },
  macroValue: {
    fontSize: 13,
    fontFamily: PixelFonts.bodyBold,
    fontVariant: ['tabular-nums'],
  },
  kvRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    paddingVertical: 10,
  },
  kvLabel: {
    fontSize: 13.5,
    fontFamily: PixelFonts.bodySemi,
  },
  kvValue: {
    fontSize: 14,
    fontFamily: PixelFonts.displayBold,
    fontVariant: ['tabular-nums'],
  },
  card: {
    borderWidth: 2,
    borderRadius: Radii.card,
    paddingHorizontal: Space.md,
    paddingVertical: 14,
  },
  chip: {
    minHeight: 36,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: Radii.pill,
    borderWidth: 2,
    justifyContent: 'center',
  },
  chipText: {
    fontSize: 11.5,
    fontFamily: PixelFonts.bodyBold,
  },
  stepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 6,
  },
  stepperLabel: {
    fontSize: 14,
    fontFamily: PixelFonts.bodyBold,
  },
  stepperRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  stepBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepBtnText: {
    fontSize: 20,
    fontFamily: PixelFonts.displayBold,
    lineHeight: 22,
  },
  stepperVal: {
    minWidth: 74,
    textAlign: 'center',
    fontSize: 14,
    fontFamily: PixelFonts.displayBold,
    fontVariant: ['tabular-nums'],
  },
  vbars: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
  },
  vbarCol: {
    flex: 1,
    height: '100%',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 6,
  },
  vbarTrack: {
    flex: 1,
    width: '100%',
    justifyContent: 'flex-end',
  },
  vbarFill: {
    width: '100%',
    borderRadius: 8,
  },
  vbarLabel: {
    fontSize: 9,
    fontFamily: PixelFonts.pixel,
  },
  wave: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  waveBar: {
    flex: 1,
    minWidth: 3,
    borderRadius: 3,
    opacity: 0.92,
  },
  pressed: {
    opacity: 0.78,
  },
});
