import React, { useEffect, useState } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Platform,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import * as Haptics from 'expo-haptics';

import { FocusPressable, ProgressFill, useMotionValue } from '@/components/journey-motion';
import { PixelFonts, Radii, Space } from '@/constants/journey-theme';
import { useTheme } from '@/context/theme-context';

export type ButtonTone = 'grass' | 'berry' | 'coin' | 'sky' | 'dusk' | 'neutral';

export function GameButton({
  label,
  onPress,
  tone = 'grass',
  disabled = false,
  accessibilityLabel,
  style,
}: {
  label: string;
  onPress: () => void;
  tone?: ButtonTone;
  disabled?: boolean;
  accessibilityLabel?: string;
  style?: ViewStyle;
}) {
  const { palette, hapticsEnabled, reduceMotion } = useTheme();
  const [pressed, setPressed] = useState(false);
  const travel = useMotionValue(pressed && !disabled && !reduceMotion ? 2 : 0, 80);
  const bg = disabled ? palette.disabledSurface : tone === 'neutral' ? palette.card : palette.primary;
  const textColor = disabled ? palette.disabledText : tone === 'neutral' ? palette.text : palette.onAccent;

  const handlePress = () => {
    if (disabled) return;
    if (hapticsEnabled && Platform.OS !== 'web') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    }
    onPress();
  };

  return (
    <FocusPressable
      onPress={handlePress}
      onPressIn={() => setPressed(true)}
      onPressOut={() => setPressed(false)}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      accessibilityLabel={accessibilityLabel ?? label}
      style={[
        styles.btnOuter,
        { backgroundColor: disabled ? palette.disabledSurface : palette.borderStrong },
        style,
      ]}>
      <Animated.View
        style={[
          styles.btnFace,
          {
            backgroundColor: bg,
            borderColor: pressed && !disabled ? textColor : tone === 'neutral' || disabled ? palette.borderStrong : bg,
            transform: [{ translateY: travel }],
          },
        ]}>
        <Text style={[styles.btnText, { color: textColor }]}>{label}</Text>
      </Animated.View>
    </FocusPressable>
  );
}

export function QuestCard({
  title,
  xp,
  coins,
  done,
  onPress,
}: {
  title: string;
  xp: number;
  coins: number;
  done: boolean;
  onPress: () => void;
}) {
  const { palette, hapticsEnabled } = useTheme();
  return (
    <FocusPressable
      onPress={() => {
        if (hapticsEnabled && Platform.OS !== 'web') {
          Haptics.selectionAsync().catch(() => {});
        }
        onPress();
      }}
      accessibilityRole="button"
      accessibilityLabel={`${title}, ${done ? 'completed' : 'not completed'}, ${xp} XP and ${coins} coins`}
      style={({ pressed }) => [
        styles.questCard,
        {
          backgroundColor: done ? palette.grassSoft : palette.card,
          borderColor: done ? palette.grass : palette.border,
        },
        pressed && styles.pressed,
      ]}>
      <View
        style={[
          styles.questCheck,
          {
            borderColor: done ? palette.grass : palette.borderStrong,
            backgroundColor: done ? palette.grass : 'transparent',
          },
        ]}>
        {done ? (
          <Text style={[styles.questCheckMark, { color: palette.onAccent }]}>✓</Text>
        ) : null}
      </View>
      <View style={styles.questBody}>
        <Text
          style={[
            styles.questTitle,
            { color: palette.text },
            done && styles.questTitleDone,
          ]}>
          {title}
        </Text>
        <Text style={[styles.questReward, { color: palette.coin }]}>
          +{xp} XP · +{coins} COINS
        </Text>
      </View>
    </FocusPressable>
  );
}

export function XPBar({
  level,
  current,
  max,
}: {
  level: number;
  current: number;
  max: number;
}) {
  const { palette } = useTheme();
  const pct = Math.max(0, Math.min(100, (current / Math.max(1, max)) * 100));
  return (
    <View
      style={styles.xpWrap}
      accessible
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(pct) }}
      accessibilityLabel={`Level ${level}, ${current} of ${max} XP`}>
      <View style={styles.xpRow}>
        <Text style={[styles.pixelTag, { color: palette.grass }]}>LV {level}</Text>
        <Text style={[styles.pixelTag, { color: palette.muted }]}>
          {current}/{max} XP
        </Text>
      </View>
      <View
        style={[
          styles.xpTrack,
          { backgroundColor: palette.cardSoft, borderColor: palette.border },
        ]}>
        <ProgressFill percent={pct} color={palette.grass} />
      </View>
    </View>
  );
}

export function CoinBadge({ coins }: { coins: number }) {
  const { palette } = useTheme();
  return (
    <View
      style={[
        styles.coinBadge,
        { backgroundColor: palette.coinSoft, borderColor: palette.coin },
      ]}
      accessible accessibilityLabel={`${coins} coins`}>
      <View style={[styles.coinDot, { backgroundColor: palette.coin }]} />
      <Text style={[styles.pixelTag, { color: palette.coin }]}>{coins}</Text>
    </View>
  );
}

export function ReadinessRing({
  score,
  label = 'READY',
  size = 136,
  color,
}: {
  score: number;
  label?: string;
  size?: number;
  color?: string;
}) {
  const { palette } = useTheme();
  const clamped = Math.max(0, Math.min(100, score));
  const stroke = 12;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - clamped / 100);
  const ringColor =
    color ??
    (clamped >= 70 ? palette.grass : clamped >= 45 ? palette.coin : palette.berry);

  return (
    <View
      style={[styles.ringWrap, { width: size, height: size }]}
      accessible
      accessibilityLabel={`${label} ${clamped} percent`}>
      <Svg width={size} height={size}>
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={palette.cardSoft}
          strokeWidth={stroke}
          fill="none"
        />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={ringColor}
          strokeWidth={stroke}
          strokeDasharray={`${circumference} ${circumference}`}
          strokeDashoffset={dashOffset}
          strokeLinecap="round"
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
          fill="none"
        />
      </Svg>
      <View style={styles.ringCenter}>
        <Text style={[styles.ringNum, { color: ringColor }]}>{clamped}%</Text>
        <Text style={[styles.statLabel, { color: palette.muted }]}>{label}</Text>
      </View>
    </View>
  );
}

export function StatTile({
  label,
  value,
  sub,
  color,
  onPress,
}: {
  label: string;
  value: string;
  sub?: string;
  color?: string;
  onPress?: () => void;
}) {
  const { palette } = useTheme();
  const accent = color ?? palette.grass;
  const content = (
    <View
      style={[
        styles.statTile,
        { backgroundColor: palette.card, borderColor: palette.border },
      ]}>
      <Text style={[styles.statLabel, { color: accent }]}>{label}</Text>
      <Text style={[styles.statTileVal, { color: palette.text }]}>{value}</Text>
      {sub ? <Text style={[styles.statTileSub, { color: palette.muted }]}>{sub}</Text> : null}
    </View>
  );

  if (onPress) {
    return (
      <FocusPressable
        onPress={onPress}
        style={({ pressed }) => [{ flex: 1 }, pressed && styles.pressed]}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${value}`}>
        {content}
      </FocusPressable>
    );
  }
  return <View style={{ flex: 1 }}>{content}</View>;
}

export function EmptyState({
  title,
  body,
  actionLabel,
  onAction,
}: {
  title: string;
  body: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  const { palette } = useTheme();
  return (
    <View
      style={[
        styles.stateBox,
        { backgroundColor: palette.card, borderColor: palette.border },
      ]}>
      <Text style={[styles.stateTitle, { color: palette.text }]}>{title}</Text>
      <Text style={[styles.stateBody, { color: palette.muted }]}>{body}</Text>
      {actionLabel && onAction ? (
        <GameButton label={actionLabel} onPress={onAction} tone="sky" />
      ) : null}
    </View>
  );
}

export function ErrorState({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  const { palette } = useTheme();
  return (
    <View
      style={[
        styles.errorBlock,
        { backgroundColor: palette.card, borderLeftColor: palette.subtle },
      ]}>
      <Text accessibilityRole="alert" style={[styles.errorTitle, { color: palette.text }]}>Something went wrong</Text>
      <Text style={{ color: palette.muted, fontFamily: PixelFonts.body, lineHeight: 20 }}>{message}</Text>
      {onRetry ? <FocusPressable accessibilityRole="button" onPress={onRetry}
        style={({ pressed }) => [{ minHeight: 44, alignSelf: 'flex-start', justifyContent: 'center' }, pressed && styles.pressed]}>
        <Text style={{ color: palette.text, fontFamily: PixelFonts.bodyBold, textDecorationLine: 'underline' }}>Try again</Text>
      </FocusPressable> : null}
    </View>
  );
}

export function Skeleton({ height = 20, width = '100%' }: { height?: number; width?: number | `${number}%` }) {
  const { palette, reduceMotion } = useTheme();
  const [opacity] = useState(() => new Animated.Value(0.45));

  useEffect(() => {
    if (reduceMotion) {
      opacity.setValue(1);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 0.9, duration: 850, useNativeDriver: Platform.OS !== 'web', isInteraction: false }),
        Animated.timing(opacity, { toValue: 0.45, duration: 850, useNativeDriver: Platform.OS !== 'web', isInteraction: false }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [opacity, reduceMotion]);

  return (
    <Animated.View
      style={[
        styles.skeleton,
        { height, width, backgroundColor: palette.cardSoft, opacity },
      ]}
    />
  );
}

export function Toast({
  message,
  onHide,
}: {
  message: string | null;
  onHide: () => void;
}) {
  const { palette, reduceMotion } = useTheme();
  const opacity = useMotionValue(message ? 1 : 0, 160);

  useEffect(() => {
    if (!message) return;
    const t = setTimeout(onHide, Math.max(3500, message.length * 65));
    return () => clearTimeout(t);
  }, [message, onHide]);

  useEffect(() => {
    if (message && Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility(message);
  }, [message]);

  if (!message) return null;

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.toast,
        { backgroundColor: palette.card, borderColor: palette.grass, opacity: reduceMotion ? 1 : opacity,
          transform: [{ translateY: reduceMotion ? 0 : opacity.interpolate({ inputRange: [0, 1], outputRange: [-6, 0] }) }] },
      ]}
      accessibilityLiveRegion="polite">
      {message.startsWith('✓ ') ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Text style={{ color: palette.onPrimary, backgroundColor: palette.signature, paddingHorizontal: 4 }}>✓</Text>
        <Text style={[styles.toastText, { color: palette.text }]}>{message.slice(2)}</Text>
      </View> : <Text style={[styles.toastText, { color: palette.text }]}>{message}</Text>}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  btnOuter: {
    borderRadius: Radii.md,
    paddingBottom: 2,
    width: '100%',
  },
  btnFace: {
    minHeight: 46,
    borderRadius: Radii.md,
    borderWidth: 2,
    paddingHorizontal: Space.md,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnText: {
    fontSize: 16,
    fontFamily: PixelFonts.displayBold,
    letterSpacing: 0.2,
  },
  questCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.sm + 4,
    padding: Space.md,
    minHeight: 60,
    borderRadius: Radii.card,
    borderWidth: 2,
  },
  questCheck: {
    width: 28,
    height: 28,
    borderRadius: 10,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  questCheckMark: {
    fontSize: 16,
    fontWeight: '800',
  },
  questBody: {
    flex: 1,
    gap: 4,
  },
  questTitle: {
    fontSize: 15,
    fontFamily: PixelFonts.bodyBold,
  },
  questTitleDone: {
    textDecorationLine: 'line-through',
  },
  questReward: {
    fontSize: 10,
    fontFamily: PixelFonts.pixel,
  },
  xpWrap: {
    gap: 6,
  },
  xpRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  pixelTag: {
    fontSize: 10,
    fontFamily: PixelFonts.pixel,
    letterSpacing: 0.4,
  },
  xpTrack: {
    height: 12,
    borderRadius: 0,
    borderWidth: 2,
    overflow: 'hidden',
  },
  statLabel: {
    fontSize: 12,
    fontFamily: PixelFonts.bodyBold,
  },
  coinBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: Radii.pill,
    borderWidth: 2,
  },
  coinDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  ringWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
  },
  ringCenter: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  ringNum: {
    fontSize: 30,
    fontFamily: PixelFonts.displayBold,
    fontVariant: ['tabular-nums'],
  },
  statTile: {
    minHeight: 48,
    borderRadius: Radii.card,
    borderWidth: 2,
    padding: Space.md,
    gap: 4,
  },
  statTileVal: {
    fontSize: 22,
    fontFamily: PixelFonts.displayBold,
    fontVariant: ['tabular-nums'],
  },
  statTileSub: {
    fontSize: 12,
    fontFamily: PixelFonts.bodySemi,
  },
  stateBox: {
    borderRadius: Radii.card,
    borderWidth: 2,
    padding: Space.md,
    gap: Space.sm,
    alignItems: 'center',
  },
  stateTitle: {
    fontSize: 17,
    fontFamily: PixelFonts.displayBold,
    textAlign: 'center',
  },
  errorBlock: { borderLeftWidth: 2, paddingHorizontal: Space.md, paddingTop: Space.md, paddingBottom: Space.sm, gap: 4 },
  errorTitle: { fontSize: 16, fontFamily: PixelFonts.displayBold },
  stateBody: {
    fontSize: 13.5,
    fontFamily: PixelFonts.body,
    textAlign: 'center',
    lineHeight: 19,
  },
  skeleton: {
    borderRadius: Radii.md,
  },
  toast: {
    position: 'absolute',
    bottom: 84,
    alignSelf: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: Radii.pill,
    borderWidth: 2,
    zIndex: 100,
    maxWidth: '90%',
  },
  toastText: {
    fontSize: 12.5,
    fontFamily: PixelFonts.bodyBold,
    textAlign: 'center',
  },
  pressed: {
    opacity: 0.94,
  },
});
