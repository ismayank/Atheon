import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform, Pressable, View, type PressableProps } from 'react-native';

import { useTheme } from '@/context/theme-context';

export function PixelCorners({ outside, edge }: { outside: string; edge: string }) {
  const corner = { position: 'absolute', width: 5, height: 5, backgroundColor: outside, borderColor: edge } as const;
  return <>
    <View pointerEvents="none" style={[corner, { top: -1, left: -1, borderRightWidth: 1, borderBottomWidth: 1 }]} />
    <View pointerEvents="none" style={[corner, { top: -1, right: -1, borderLeftWidth: 1, borderBottomWidth: 1 }]} />
    <View pointerEvents="none" style={[corner, { bottom: -1, left: -1, borderRightWidth: 1, borderTopWidth: 1 }]} />
    <View pointerEvents="none" style={[corner, { bottom: -1, right: -1, borderLeftWidth: 1, borderTopWidth: 1 }]} />
  </>;
}

/** A keyboard-focus ring that doesn't change the control's dimensions. */
export function FocusPressable({ style, onFocus, onBlur, ...props }: PressableProps) {
  const { palette } = useTheme();
  const [focused, setFocused] = useState(false);
  return (
    <Pressable
      {...props}
      onFocus={(event) => { setFocused(true); onFocus?.(event); }}
      onBlur={(event) => { setFocused(false); onBlur?.(event); }}
      style={(state) => [
        typeof style === 'function' ? style(state) : style,
        focused && { outlineColor: palette.focus, outlineStyle: 'solid', outlineOffset: 2, outlineWidth: 2 },
      ]}
    />
  );
}

/** Animate changes, never the initial render or a reduced-motion update. */
export function useMotionValue(target: number, duration: number, native = true) {
  const { reduceMotion } = useTheme();
  const [value] = useState(() => new Animated.Value(target));
  const previous = useRef(target);
  useEffect(() => {
    const changed = target !== previous.current;
    previous.current = target;
    if (reduceMotion) {
      value.setValue(target);
      return;
    }
    if (!changed) {
      value.setValue(target);
      return;
    }
    const tween = Animated.timing(value, {
      toValue: target, duration, useNativeDriver: native && Platform.OS !== 'web',
      easing: Easing.out(Easing.cubic), isInteraction: false,
    });
    tween.start();
    return () => tween.stop();
  }, [duration, native, reduceMotion, target, value]);
  return value;
}

export function ProgressFill({ percent, color }: { percent: number; color: string }) {
  const clamped = Number.isFinite(percent) ? Math.max(0, Math.min(100, percent)) : 0;
  const value = useMotionValue(clamped, 220, false);
  return (
    <Animated.View
      style={{
        height: '100%', backgroundColor: color,
        width: value.interpolate({ inputRange: [0, 100], outputRange: ['0%', '100%'] }),
      }}
    />
  );
}
