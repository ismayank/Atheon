import React, { useEffect } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';

import { PixelFonts, Radii } from '@/constants/journey-theme';
import { useTheme } from '@/context/theme-context';

export function triggerHaptic(
  kind: 'light' | 'success',
  hapticsEnabled: boolean,
) {
  if (!hapticsEnabled || Platform.OS === 'web') return;
  if (kind === 'success') {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
      () => {},
    );
  } else {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
  }
}

/**
 * Compact 5-block pixel loader for AI calls (respects Reduce Motion).
 */
export function PixelLoader({
  color,
  size = 6,
  label,
}: {
  color?: string;
  size?: number;
  label?: string;
}) {
  const { palette, reduceMotion } = useTheme();
  const blockColor = color ?? palette.accent;

  return (
    <View
      style={styles.loaderRow}
      accessibilityRole="progressbar"
      accessibilityLabel={label ?? 'Loading'}>
      {[0, 1, 2, 3, 4].map((idx) => (
        <PixelBlock
          key={idx}
          index={idx}
          size={size}
          color={blockColor}
          reduceMotion={reduceMotion}
        />
      ))}
    </View>
  );
}

function PixelBlock({
  index,
  size,
  color,
  reduceMotion,
}: {
  index: number;
  size: number;
  color: string;
  reduceMotion: boolean;
}) {
  const progress = useSharedValue(reduceMotion ? 1 : 0.25);

  useEffect(() => {
    if (reduceMotion) {
      progress.value = 0.7;
      return;
    }
    progress.value = withDelay(
      index * 90,
      withRepeat(
        withSequence(
          withTiming(1, { duration: 280, easing: Easing.out(Easing.quad) }),
          withTiming(0.25, { duration: 360, easing: Easing.in(Easing.quad) }),
        ),
        -1,
        false,
      ),
    );
  }, [index, progress, reduceMotion]);

  const animStyle = useAnimatedStyle(() => ({
    opacity: progress.value,
    transform: [{ scaleY: 0.55 + progress.value * 0.45 }],
  }));

  return (
    <Animated.View
      style={[
        {
          width: size,
          height: size,
          backgroundColor: color,
        },
        animStyle,
      ]}
    />
  );
}

/**
 * Swipe-left row for meals (with delete button behind + smooth collapse/reveal).
 * Preserves existing children layout and honours Reduce Motion.
 */
export function SwipeableMealRow({
  children,
  onDelete,
  borderTop = false,
}: {
  children: React.ReactNode;
  onDelete: () => void;
  borderTop?: boolean;
}) {
  const { palette, reduceMotion, hapticsEnabled } = useTheme();
  const translateX = useSharedValue(0);
  const THRESHOLD = -84;

  const fireDelete = () => {
    triggerHaptic('light', hapticsEnabled);
    onDelete();
  };

  const pan = Gesture.Pan()
    .activeOffsetX([-12, 12])
    .failOffsetY([-10, 10])
    .onUpdate((e) => {
      if (e.translationX < 0) {
        translateX.value = Math.max(-130, e.translationX);
      } else {
        translateX.value = 0;
      }
    })
    .onEnd((e) => {
      if (e.translationX <= THRESHOLD) {
        if (reduceMotion) {
          translateX.value = 0;
          runOnJS(fireDelete)();
        } else {
          translateX.value = withTiming(-240, { duration: 180 }, (finished) => {
            if (finished) runOnJS(fireDelete)();
          });
        }
      } else {
        translateX.value = reduceMotion
          ? 0
          : withTiming(0, { duration: 180, easing: Easing.out(Easing.cubic) });
      }
    });

  const rowStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.value }],
  }));

  const actionOpacity = useAnimatedStyle(() => ({
    opacity: Math.min(1, Math.max(0, -translateX.value / 56)),
  }));

  return (
    <View
      style={[
        styles.swipeOuter,
        borderTop && {
          borderTopWidth: StyleSheet.hairlineWidth,
          borderTopColor: palette.border,
        },
      ]}>
      <Animated.View
        pointerEvents="none"
        style={[
          styles.swipeAction,
          { backgroundColor: palette.accent },
          actionOpacity,
        ]}>
        <Text style={[styles.swipeActionText, { color: palette.onAccent }]}>
          Delete
        </Text>
      </Animated.View>
      <GestureDetector gesture={pan}>
        <Animated.View
          style={[{ backgroundColor: palette.card }, rowStyle]}>
          {children}
        </Animated.View>
      </GestureDetector>
    </View>
  );
}

/**
 * Pressable wrapper that scales cleanly to 0.96 on press (Reanimated, no layout shift).
 */
export function ScalePressable({
  children,
  onPress,
  disabled = false,
  accessibilityRole = 'button',
  accessibilityLabel,
  containerStyle,
  style,
}: {
  children: React.ReactNode;
  onPress: () => void;
  disabled?: boolean;
  accessibilityRole?: 'button' | 'tab';
  accessibilityLabel?: string;
  containerStyle?: object | object[];
  style?: object | object[];
}) {
  const { reduceMotion, hapticsEnabled } = useTheme();
  const scale = useSharedValue(1);

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return (
    <Animated.View style={[containerStyle, animStyle]}>
      <Pressable
        onPress={() => {
          if (disabled) return;
          triggerHaptic('light', hapticsEnabled);
          onPress();
        }}
        onPressIn={() => {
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
        accessibilityRole={accessibilityRole}
        accessibilityLabel={accessibilityLabel}
        style={style}>
        {children}
      </Pressable>
    </Animated.View>
  );
}

/**
 * Undo snackbar for deleted meals (minimal flat style).
 */
export function UndoBanner({
  label,
  onUndo,
  onDismiss,
}: {
  label: string;
  onUndo: () => void;
  onDismiss: () => void;
}) {
  const { palette } = useTheme();
  return (
    <View
      style={[
        styles.undoBar,
        { backgroundColor: palette.card, borderColor: palette.borderStrong },
      ]}>
      <Text
        style={[styles.undoText, { color: palette.textPrimary }]}
        numberOfLines={1}>
        {label}
      </Text>
      <View style={styles.undoActions}>
        <Pressable
          onPress={onUndo}
          accessibilityRole="button"
          accessibilityLabel="Undo delete"
          style={[styles.undoBtn, { backgroundColor: palette.accent }]}>
          <Text style={[styles.undoBtnText, { color: palette.onAccent }]}>
            Undo
          </Text>
        </Pressable>
        <Pressable
          onPress={onDismiss}
          accessibilityRole="button"
          accessibilityLabel="Dismiss"
          style={styles.undoDismiss}>
          <Text style={[styles.undoDismissText, { color: palette.textSecondary }]}>
            ×
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  loaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 2,
  },
  swipeOuter: {
    position: 'relative',
    overflow: 'hidden',
  },
  swipeAction: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    right: 0,
    left: 0,
    justifyContent: 'center',
    alignItems: 'flex-end',
    paddingHorizontal: 16,
  },
  swipeActionText: {
    fontSize: 12,
    fontFamily: PixelFonts.bodyBold,
  },
  undoBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: Radii.md,
    borderWidth: 1,
  },
  undoText: {
    flex: 1,
    fontSize: 12.5,
    fontFamily: PixelFonts.bodySemi,
  },
  undoActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  undoBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Radii.pill,
  },
  undoBtnText: {
    fontSize: 12,
    fontFamily: PixelFonts.bodyBold,
  },
  undoDismiss: {
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  undoDismissText: {
    fontSize: 16,
    fontWeight: '700',
  },
});
