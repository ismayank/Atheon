import React from 'react';
import { StyleSheet, Text, View, ViewStyle } from 'react-native';

import { FocusPressable, PixelCorners, ProgressFill } from '@/components/journey-motion';
import { GameButton } from '@/components/pixel-ui';
import { PixelFonts, Radii, Space } from '@/constants/journey-theme';
import { useTheme } from '@/context/theme-context';

export { GameButton, QuestCard, XPBar, CoinBadge, ReadinessRing, StatTile, EmptyState, ErrorState, Skeleton, Toast } from '@/components/pixel-ui';

export function ScreenTopRow({ left, right }: { left: string; right: string; dark?: boolean }) {
  const { palette } = useTheme();
  return (
    <View style={styles.topRow}>
      <Text style={[styles.topText, { color: palette.subtle }]}>{left}</Text>
      <Text style={[styles.topText, { color: palette.subtle }]}>{right}</Text>
    </View>
  );
}

export function ScreenTitle({ children }: { children: React.ReactNode; dark?: boolean }) {
  const { palette } = useTheme();
  return <Text accessibilityRole="header" style={[styles.title, { color: palette.text }]}>{children}</Text>;
}

export function ScreenSub({ children, center = false }: { children: React.ReactNode; dark?: boolean; center?: boolean }) {
  const { palette } = useTheme();
  return (
    <Text style={[styles.sub, { color: palette.muted }, center && { textAlign: 'center' }]}>
      {children}
      <PixelCorners outside={palette.canvas} edge={palette.border} />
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
  const { palette } = useTheme();
  const ring = color ?? palette.grass;
  return (
    <View style={[styles.scoreRing, { borderColor: ring, backgroundColor: palette.card }]}>
      <Text style={[styles.scoreValue, { color: ring }]}>{score}%</Text>
      <Text style={[styles.scoreLabel, { color: palette.muted }]}>{label}</Text>
      {sub ? <Text style={[styles.scoreSub, { color: palette.subtle }]}>{sub}</Text> : null}
    </View>
  );
}

export function ProgressBar({
  pct,
  color,
  large = false,
  label,
}: {
  pct: number;
  color?: string;
  large?: boolean;
  label?: string;
  dark?: boolean;
}) {
  const { palette } = useTheme();
  const clamped = Number.isFinite(pct) ? Math.max(0, Math.min(100, pct)) : 0;
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={label ?? 'Progress'}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(clamped) }}
      style={[
        styles.barTrack,
        large && styles.barLarge,
        { backgroundColor: palette.cardSoft, borderColor: palette.border },
      ]}>
      <ProgressFill percent={clamped} color={color ?? palette.grass} />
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
      <ProgressBar pct={pct} color={color ?? palette.grass} label={label} />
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
  active,
  color,
  onPress,
  disabled = false,
}: {
  label: string;
  dark?: boolean;
  active?: boolean;
  color?: string;
  onPress?: () => void;
  disabled?: boolean;
}) {
  const { palette } = useTheme();
  const accent = color ?? palette.grass;
  const chipStyle = [
    styles.chip,
    { backgroundColor: palette.card, borderColor: onPress ? palette.borderStrong : palette.border },
    active && { backgroundColor: palette.grassSoft, borderColor: accent },
    disabled && { backgroundColor: palette.disabledSurface, borderColor: palette.border },
  ];
  const textStyle = [styles.chipText, { color: disabled ? palette.disabledText : active ? accent : palette.muted }];
  if (onPress) {
    return (
      <FocusPressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={label}
        disabled={disabled}
        accessibilityState={{ selected: active, disabled }}
        style={({ pressed }) => [...chipStyle, styles.chipTarget, pressed && styles.pressed]}>
        <Text style={textStyle}>{active ? '✓ ' : ''}{label}</Text>
      </FocusPressable>
    );
  }
  return (
    <View style={chipStyle}>
      <Text style={textStyle}>{label}</Text>
    </View>
  );
}

export function JourneyButton({
  label,
  onPress,
  variant = 'accent',
  done = false,
  disabled = false,
  style,
}: {
  label: string;
  onPress: () => void;
  variant?: 'dark' | 'accent' | 'ghost' | 'coral';
  done?: boolean;
  disabled?: boolean;
  style?: ViewStyle;
}) {
  const tone = done
    ? 'grass'
    : variant === 'coral'
      ? 'berry'
      : variant === 'ghost'
        ? 'neutral'
        : 'grass';
  return <GameButton label={label} onPress={onPress} tone={tone} style={style} disabled={disabled} />;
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
        <FocusPressable
          onPress={onDec}
          accessibilityRole="button"
          accessibilityLabel={`Decrease ${label}`}
          style={({ pressed }) => [
            styles.stepBtn,
            { backgroundColor: palette.cardSoft, borderColor: palette.borderStrong },
            pressed && styles.pressed,
          ]}>
          <Text style={[styles.stepBtnText, { color: palette.text }]}>−</Text>
        </FocusPressable>
        <Text style={[styles.stepperVal, { color }]}>{value}</Text>
        <FocusPressable
          onPress={onInc}
          accessibilityRole="button"
          accessibilityLabel={`Increase ${label}`}
          style={({ pressed }) => [
            styles.stepBtn,
            { backgroundColor: palette.cardSoft, borderColor: palette.borderStrong },
            pressed && styles.pressed,
          ]}>
          <Text style={[styles.stepBtnText, { color: palette.text }]}>+</Text>
        </FocusPressable>
      </View>
    </View>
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
  const { palette } = useTheme();
  const accent = activeColor ?? palette.grass;
  return (
    <View style={[styles.vbars, { height }]}>
      {bars.map((b, i) => (
        <View key={`${b.label}-${i}`} accessible accessibilityLabel={`${b.label}, ${Math.round(b.pct)} percent`} style={styles.vbarCol}>
          <View style={styles.vbarTrack}>
            <View
              style={[
                styles.vbarFill,
                {
                  height: `${Math.max(0, Math.min(100, b.pct))}%`,
                  backgroundColor: b.hi ? accent : palette.borderStrong,
                },
              ]}
            />
          </View>
          <Text style={[styles.vbarLabel, { color: b.hi ? accent : palette.subtle }]}>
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
  const barColor = color ?? palette.grass;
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
  topText: {
    flexShrink: 1,
    fontSize: 9,
    lineHeight: 16,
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
    fontSize: 10,
    lineHeight: 17,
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
    fontSize: 12,
    fontFamily: PixelFonts.bodyBold,
    textTransform: 'uppercase',
  },
  scoreSub: {
    fontSize: 12,
    fontFamily: PixelFonts.bodySemi,
  },
  barTrack: {
    height: 8,
    borderRadius: 0,
    borderWidth: 1.5,
    overflow: 'hidden',
  },
  barLarge: {
    height: 12,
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
    flexWrap: 'wrap',
    gap: 8,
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
    borderWidth: 1,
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
    fontSize: 13,
    fontFamily: PixelFonts.bodyBold,
  },
  chipTarget: {
    minHeight: 48,
    minWidth: 48,
    alignItems: 'center',
  },
  stepperRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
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
    width: 48,
    height: 48,
    borderRadius: Radii.md,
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
    borderRadius: 0,
  },
  vbarLabel: {
    fontSize: 12,
    fontFamily: PixelFonts.bodySemi,
  },
  wave: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  waveBar: {
    flex: 1,
    borderRadius: 3,
    opacity: 0.92,
  },
  pressed: {
    opacity: 0.94,
  },
});
