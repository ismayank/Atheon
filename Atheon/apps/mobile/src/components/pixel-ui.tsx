import React, { useEffect, useState } from 'react';
import {
  Animated,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import * as Haptics from 'expo-haptics';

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
  const { palette, hapticsEnabled } = useTheme();
  const [pressed, setPressed] = useState(false);

  const bg =
    tone === 'berry'
      ? palette.berry
      : tone === 'coin'
        ? palette.coin
        : tone === 'sky'
          ? palette.sky
          : tone === 'dusk'
            ? palette.dusk
            : tone === 'neutral'
              ? palette.cardSoft
              : palette.grass;

  const ledge =
    tone === 'berry'
      ? palette.berryDark
      : tone === 'coin'
        ? palette.coinDark
        : tone === 'sky'
          ? palette.skyDark
          : tone === 'dusk'
            ? palette.duskDark
            : tone === 'neutral'
              ? palette.borderStrong
              : palette.grassDark;

  const textColor = tone === 'neutral' ? palette.text : palette.onAccent;

  const handlePress = () => {
    if (disabled) return;
    if (hapticsEnabled && Platform.OS !== 'web') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    }
    onPress();
  };

  return (
    <Pressable
      onPress={handlePress}
      onPressIn={() => setPressed(true)}
      onPressOut={() => setPressed(false)}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      style={[
        styles.btnOuter,
        { backgroundColor: ledge },
        disabled && styles.disabled,
        style,
      ]}>
      <View
        style={[
          styles.btnFace,
          {
            backgroundColor: bg,
            borderColor: palette.borderStrong,
            transform: [{ translateY: pressed ? 3 : 0 }],
            marginBottom: pressed ? 1 : 4,
          },
        ]}>
        <Text style={[styles.btnText, { color: textColor }]}>{label}</Text>
      </View>
    </Pressable>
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
    <Pressable
      onPress={() => {
        if (hapticsEnabled && Platform.OS !== 'web') {
          Haptics.selectionAsync().catch(() => {});
        }
        onPress();
      }}
      accessibilityRole="button"
      accessibilityLabel={`${title}, ${done ? 'completed' : 'tap to complete'}, plus ${xp} XP`}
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
    </Pressable>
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
        <View
          style={[
            styles.xpFill,
            { width: `${pct}%`, backgroundColor: palette.grass },
          ]}
        />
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
      accessibilityLabel={`${coins} coins`}>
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
        <Text style={[styles.pixelTag, { color: palette.muted }]}>{label}</Text>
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
      <Text style={[styles.pixelTag, { color: accent }]}>{label}</Text>
      <Text style={[styles.statTileVal, { color: palette.text }]}>{value}</Text>
      {sub ? <Text style={[styles.statTileSub, { color: palette.muted }]}>{sub}</Text> : null}
    </View>
  );

  if (onPress) {
    return (
      <Pressable
        onPress={onPress}
        style={({ pressed }) => [{ flex: 1 }, pressed && styles.pressed]}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${value}`}>
        {content}
      </Pressable>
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
        styles.stateBox,
        { backgroundColor: palette.berrySoft, borderColor: palette.berry },
      ]}>
      <Text style={[styles.stateTitle, { color: palette.berry }]}>Something went wrong</Text>
      <Text style={[styles.stateBody, { color: palette.text }]}>{message}</Text>
      {onRetry ? <GameButton label="Try again" onPress={onRetry} tone="berry" /> : null}
    </View>
  );
}

export function Skeleton({ height = 20, width = '100%' }: { height?: number; width?: number | `${number}%` }) {
  const { palette } = useTheme();
  const [opacity] = useState(() => new Animated.Value(0.45));

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 0.9, duration: 600, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 0.45, duration: 600, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [opacity]);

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
  const { palette } = useTheme();

  useEffect(() => {
    if (!message) return;
    const t = setTimeout(onHide, 2800);
    return () => clearTimeout(t);
  }, [message, onHide]);

  if (!message) return null;

  return (
    <View
      style={[
        styles.toast,
        { backgroundColor: palette.card, borderColor: palette.grass },
      ]}
      accessibilityLiveRegion="polite">
      <Text style={[styles.toastText, { color: palette.text }]}>{message}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  btnOuter: {
    borderRadius: Radii.card,
    width: '100%',
  },
  btnFace: {
    minHeight: 48,
    borderRadius: Radii.card,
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
  disabled: {
    opacity: 0.55,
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
    opacity: 0.72,
  },
  questReward: {
    fontSize: 8.5,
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
    fontSize: 9,
    fontFamily: PixelFonts.pixel,
    letterSpacing: 0.4,
  },
  xpTrack: {
    height: 12,
    borderRadius: Radii.pill,
    borderWidth: 2,
    overflow: 'hidden',
  },
  xpFill: {
    height: '100%',
    borderRadius: Radii.pill,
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
    opacity: 0.78,
  },
});
