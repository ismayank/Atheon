import React, { useEffect, useRef, useState } from 'react';
import {
  Animated as RNAnimated,
  Pressable,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from 'react-native';
import Reanimated, {
  Easing,
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';

import { GlassSurface } from '@/components/glass-surface';
import { triggerHaptic } from '@/components/motion-ui';
import { PixelIcon, PixelIconName } from '@/components/pixel-icon';
import { PixelFonts, Radii, Space } from '@/constants/journey-theme';
import { useTheme } from '@/context/theme-context';
import { useT } from '@/i18n';

const AnimatedCircle = Reanimated.createAnimatedComponent(Circle);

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
  const { font, isIndic } = useT();
  const [pressed, setPressed] = useState(false);
  const scale = useSharedValue(1);

  const isPrimary = tone === 'grass' || tone === 'berry';
  const bg = isPrimary ? palette.accent : palette.cardSoft;
  const textColor = isPrimary ? palette.onAccent : palette.textPrimary;

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const handlePress = () => {
    if (disabled) return;
    triggerHaptic('light', hapticsEnabled);
    onPress();
  };

  return (
    <Reanimated.View style={[{ width: '100%' }, animStyle, style]}>
      <Pressable
        onPress={handlePress}
        onPressIn={() => {
          setPressed(true);
          if (!reduceMotion && !disabled) {
            scale.set(
              withTiming(0.96, {
                duration: 90,
                easing: Easing.out(Easing.quad),
              }),
            );
          }
        }}
        onPressOut={() => {
          setPressed(false);
          if (!reduceMotion) {
            scale.set(
              withTiming(1, {
                duration: 140,
                easing: Easing.out(Easing.cubic),
              }),
            );
          }
        }}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel ?? label}
        style={[
          styles.btnOuter,
          { backgroundColor: bg },
          disabled && styles.disabled,
        ]}>
        <View
          style={[
            styles.btnFace,
            {
              backgroundColor: bg,
              borderColor: isPrimary ? palette.accent : palette.border,
              opacity: pressed ? 0.88 : 1,
            },
          ]}>
          <Text
            style={[
              styles.btnText,
              {
                color: textColor,
                fontFamily: isIndic ? font('bold') : PixelFonts.displayBold,
              },
            ]}>
            {label}
          </Text>
        </View>
      </Pressable>
    </Reanimated.View>
  );
}

export function QuestCard({
  title,
  xp,
  coins,
  done,
  iconName,
  onPress,
}: {
  title: string;
  xp: number;
  coins: number;
  done: boolean;
  iconName?: PixelIconName;
  onPress: () => void;
}) {
  const { palette, hapticsEnabled, reduceMotion } = useTheme();
  const { t, font, isIndic } = useT();
  const prevDoneRef = useRef(done);
  const cardScale = useSharedValue(1);
  const checkScale = useSharedValue(1);
  const floatY = useSharedValue(0);
  const floatOpacity = useSharedValue(0);

  useEffect(() => {
    const justCompleted = !prevDoneRef.current && done;
    prevDoneRef.current = done;
    if (!justCompleted) return;

    triggerHaptic('success', hapticsEnabled);
    if (reduceMotion) return;

    cardScale.value = withSequence(
      withTiming(1.03, { duration: 110, easing: Easing.out(Easing.quad) }),
      withTiming(1, { duration: 180, easing: Easing.out(Easing.cubic) }),
    );
    checkScale.value = withSequence(
      withTiming(1.26, { duration: 120, easing: Easing.out(Easing.quad) }),
      withTiming(1, { duration: 180, easing: Easing.out(Easing.cubic) }),
    );
    floatY.value = 0;
    floatOpacity.value = 1;
    floatY.value = withTiming(-28, {
      duration: 720,
      easing: Easing.out(Easing.cubic),
    });
    floatOpacity.value = withTiming(0, {
      duration: 720,
      easing: Easing.in(Easing.quad),
    });
  }, [done, hapticsEnabled, reduceMotion, cardScale, checkScale, floatY, floatOpacity]);

  const cardAnimStyle = useAnimatedStyle(() => ({
    transform: [{ scale: cardScale.value }],
  }));
  const checkAnimStyle = useAnimatedStyle(() => ({
    transform: [{ scale: checkScale.value }],
  }));
  const floatAnimStyle = useAnimatedStyle(() => ({
    opacity: floatOpacity.value,
    transform: [{ translateY: floatY.value }],
  }));

  return (
    <Reanimated.View style={[{ position: 'relative' }, cardAnimStyle]}>
      <Pressable
        onPress={onPress}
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
        <Reanimated.View
          style={[
            styles.questCheck,
            {
              borderColor: done ? palette.grass : palette.borderStrong,
              backgroundColor: done ? palette.grass : 'transparent',
            },
            checkAnimStyle,
          ]}>
          {done ? (
            <Text style={[styles.questCheckMark, { color: palette.onAccent }]}>✓</Text>
          ) : null}
        </Reanimated.View>
        <View style={styles.questBody}>
          <View style={styles.inlineRow}>
            {iconName ? (
              <PixelIcon
                name={done ? 'completed' : iconName}
                size={14}
                color={
                  done
                    ? palette.metrics.completed
                    : (iconName in palette.metrics
                        ? palette.metrics[iconName as keyof typeof palette.metrics]
                        : palette.accent)
                }
              />
            ) : null}
            <Text
              style={[
                styles.questTitle,
                { color: palette.text, flexShrink: 1, fontFamily: font('bold') },
                done && styles.questTitleDone,
              ]}>
              {title}
            </Text>
          </View>
          <View style={styles.inlineRow}>
            <PixelIcon name="xp" size={11} color={palette.metrics.xp} />
            <Text
              style={[
                styles.questReward,
                {
                  color: palette.textSecondary,
                  fontFamily: isIndic ? font('semi') : PixelFonts.pixel,
                  fontSize: isIndic ? 11 : 8.5,
                },
              ]}>
              +{xp} {t('home.xp')} · +{coins} {t('home.coins')}
            </Text>
          </View>
        </View>
      </Pressable>
      <Reanimated.Text
        pointerEvents="none"
        style={[
          styles.xpFloat,
          { color: palette.accent },
          floatAnimStyle,
        ]}>
        +{xp} XP
      </Reanimated.Text>
    </Reanimated.View>
  );
}

export function PixelProgressBar({
  pct,
  color,
  segments = 16,
  height = 12,
  borderColor,
}: {
  pct: number;
  color?: string;
  segments?: number;
  height?: number;
  borderColor?: string;
}) {
  const { palette, reduceMotion } = useTheme();
  const clamped = Math.max(0, Math.min(100, pct));
  const targetFilled = Math.round((clamped / 100) * segments);
  const [filledCount, setFilledCount] = useState(reduceMotion ? targetFilled : 0);

  useEffect(() => {
    if (reduceMotion) {
      const t = setTimeout(() => setFilledCount(targetFilled), 0);
      return () => clearTimeout(t);
    }
    const start = Date.now();
    const duration = 450;
    const from = filledCount;
    if (from === targetFilled) return;
    let rafId = 0;
    const tick = () => {
      const t = Math.min(1, (Date.now() - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setFilledCount(Math.round(from + (targetFilled - from) * eased));
      if (t < 1) rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [targetFilled, reduceMotion]);

  const fillColor = color ?? palette.accent;
  const frameBorder = borderColor ?? palette.borderStrong;

  return (
    <View
      style={[
        styles.pxBarTrack,
        {
          height,
          borderColor: frameBorder,
          backgroundColor: palette.cardSoft,
        },
      ]}>
      {Array.from({ length: segments }).map((_, i) => {
        const lit = i < filledCount;
        return (
          <View
            key={i}
            style={[
              styles.pxBarBlock,
              {
                backgroundColor: lit ? fillColor : palette.border,
                opacity: lit ? 1 : 0.35,
              },
            ]}
          />
        );
      })}
    </View>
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
        <View style={styles.inlineRow}>
          <PixelIcon name="xp" size={12} color={palette.metrics.xp} />
          <Text style={[styles.pixelTag, { color: palette.textPrimary }]}>LV {level}</Text>
        </View>
        <Text style={[styles.pixelTag, { color: palette.muted }]}>
          {current}/{max} XP
        </Text>
      </View>
      <PixelProgressBar pct={pct} color={palette.metrics.xp} segments={16} height={14} />
    </View>
  );
}

export function CoinBadge({ coins }: { coins: number }) {
  const { palette } = useTheme();
  return (
    <View
      style={[
        styles.coinBadge,
        { backgroundColor: palette.coinSoft, borderColor: palette.metrics.streak },
      ]}
      accessibilityLabel={`${coins} coins`}>
      <View style={[styles.coinDot, { backgroundColor: palette.metrics.streak }]} />
      <Text style={[styles.pixelTag, { color: palette.textPrimary }]}>{coins}</Text>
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
  const { palette, reduceMotion } = useTheme();
  const { font, isIndic } = useT();
  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  const stroke = 12;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const ringColor = color ?? palette.metrics.readiness;

  const progress = useSharedValue(reduceMotion ? clamped / 100 : 0);
  const [displayScore, setDisplayScore] = useState(reduceMotion ? clamped : 0);
  const lastTargetRef = useRef(reduceMotion ? clamped : 0);

  useEffect(() => {
    if (reduceMotion) {
      progress.value = clamped / 100;
      lastTargetRef.current = clamped;
      const t = setTimeout(() => setDisplayScore(clamped), 0);
      return () => clearTimeout(t);
    }

    const from = lastTargetRef.current;
    lastTargetRef.current = clamped;
    const duration = 800;

    progress.value = withTiming(clamped / 100, {
      duration,
      easing: Easing.out(Easing.cubic),
    });

    const startTime = Date.now();
    let rafId = 0;
    const tick = () => {
      const elapsed = Date.now() - startTime;
      const t = Math.min(1, elapsed / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplayScore(Math.round(from + (clamped - from) * eased));
      if (t < 1) {
        rafId = requestAnimationFrame(tick);
      }
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [clamped, reduceMotion, progress]);

  const animatedCircleProps = useAnimatedProps(() => ({
    strokeDashoffset: circumference * (1 - progress.value),
  }));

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
        <AnimatedCircle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={ringColor}
          strokeWidth={stroke}
          strokeDasharray={`${circumference} ${circumference}`}
          animatedProps={animatedCircleProps}
          strokeLinecap="round"
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
          fill="none"
        />
      </Svg>
      <View style={styles.ringCenter}>
        <Text style={[styles.ringNum, { color: palette.textPrimary }]}>
          {displayScore}%
        </Text>
        <View style={styles.inlineRow}>
          <PixelIcon
            name="readiness"
            size={14}
            fill={clamped / 100}
            color={ringColor}
          />
          <Text
            style={[
              styles.pixelTag,
              {
                color: palette.textSecondary,
                fontFamily: isIndic ? font('bold') : PixelFonts.pixel,
                fontSize: isIndic ? 11 : 9,
              },
            ]}>
            {label}
          </Text>
        </View>
      </View>
    </View>
  );
}

export function StatTile({
  label,
  value,
  sub,
  color,
  icon,
  onPress,
}: {
  label: string;
  value: string;
  sub?: string;
  color?: string;
  icon?: React.ReactNode;
  onPress?: () => void;
}) {
  const { palette } = useTheme();
  const { font, isIndic } = useT();
  const metricColor = color ?? palette.metrics.readiness;
  const content = (
    <GlassSurface
      radius={Radii.card}
      intensity={22}
      blurPx={14}
      contentStyle={styles.statTile}>
      <View style={styles.inlineRow}>
        {icon}
        <Text
          style={[
            styles.pixelTag,
            {
              color: palette.textSecondary,
              fontFamily: isIndic ? font('bold') : PixelFonts.pixel,
              fontSize: isIndic ? 11 : 9,
              flexShrink: 1,
            },
          ]}
          numberOfLines={1}>
          {label}
        </Text>
        <View style={[styles.metricDot, { backgroundColor: metricColor }]} />
      </View>
      <Text style={[styles.statTileVal, { color: palette.text }]}>{value}</Text>
      {sub ? (
        <Text style={[styles.statTileSub, { color: palette.muted, fontFamily: font('semi') }]}>
          {sub}
        </Text>
      ) : null}
    </GlassSurface>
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
    <GlassSurface
      radius={Radii.card}
      intensity={24}
      blurPx={16}
      contentStyle={styles.stateBox}>
      <Text style={[styles.stateTitle, { color: palette.text }]}>{title}</Text>
      <Text style={[styles.stateBody, { color: palette.muted }]}>{body}</Text>
      {actionLabel && onAction ? (
        <GameButton label={actionLabel} onPress={onAction} tone="sky" />
      ) : null}
    </GlassSurface>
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
    <GlassSurface
      radius={Radii.card}
      intensity={24}
      blurPx={16}
      borderColor={palette.berry}
      fillColor={palette.berrySoft}
      contentStyle={styles.stateBox}>
      <Text style={[styles.stateTitle, { color: palette.textPrimary }]}>Something went wrong</Text>
      <Text style={[styles.stateBody, { color: palette.textSecondary }]}>{message}</Text>
      {onRetry ? <GameButton label="Try again" onPress={onRetry} tone="berry" /> : null}
    </GlassSurface>
  );
}

export function Skeleton({ height = 20, width = '100%' }: { height?: number; width?: number | `${number}%` }) {
  const { palette, reduceMotion } = useTheme();
  const [opacity] = useState(() => new RNAnimated.Value(reduceMotion ? 0.65 : 0.45));

  useEffect(() => {
    if (reduceMotion) {
      opacity.setValue(0.65);
      return;
    }
    const loop = RNAnimated.loop(
      RNAnimated.sequence([
        RNAnimated.timing(opacity, { toValue: 0.9, duration: 600, useNativeDriver: true }),
        RNAnimated.timing(opacity, { toValue: 0.45, duration: 600, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [opacity, reduceMotion]);

  return (
    <RNAnimated.View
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
    <GlassSurface
      radius={Radii.pill}
      intensity={26}
      blurPx={18}
      borderColor={palette.metrics.completed}
      style={styles.toast}
      contentStyle={styles.toastInner}>
      <Text style={[styles.toastText, { color: palette.text }]} accessibilityLiveRegion="polite">
        {message}
      </Text>
    </GlassSurface>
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
    borderWidth: 1,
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
    borderWidth: 1,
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
  inlineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  xpFloat: {
    position: 'absolute',
    right: 16,
    top: 12,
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
    fontSize: 9,
    fontFamily: PixelFonts.pixel,
    letterSpacing: 0.4,
  },
  pxBarTrack: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: 2,
    padding: 2,
    borderWidth: 2,
    borderRadius: 3,
    width: '100%',
  },
  pxBarBlock: {
    flex: 1,
    borderRadius: 1,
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
    padding: Space.md,
    gap: 4,
  },
  metricDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginLeft: 'auto',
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
    zIndex: 100,
    maxWidth: '90%',
  },
  toastInner: {
    paddingHorizontal: 16,
    paddingVertical: 10,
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
