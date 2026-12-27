import React from 'react';
import {
  Platform,
  StyleProp,
  StyleSheet,
  View,
  ViewStyle,
} from 'react-native';
import { BlurView } from 'expo-blur';
import Svg, { Circle, Defs, G, RadialGradient, Rect as SvgRect, Stop } from 'react-native-svg';

import { Radii } from '@/constants/journey-theme';
import { useTheme } from '@/context/theme-context';

let cachedWebBlurSupport: boolean | null = null;
function webSupportsBackdropFilter(): boolean {
  if (Platform.OS !== 'web') return false;
  if (cachedWebBlurSupport !== null) return cachedWebBlurSupport;
  try {
    const css = (globalThis as { CSS?: { supports?: (prop: string, val: string) => boolean } }).CSS;
    cachedWebBlurSupport = Boolean(
      css?.supports &&
        (css.supports('backdrop-filter', 'blur(1px)') ||
          css.supports('-webkit-backdrop-filter', 'blur(1px)')),
    );
  } catch {
    cachedWebBlurSupport = false;
  }
  return cachedWebBlurSupport;
}

export type GlassSurfaceProps = {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  contentStyle?: StyleProp<ViewStyle>;
  radius?: number;
  intensity?: number;
  blurPx?: number;
  fillColor?: string;
  borderColor?: string;
  edges?: 'all' | 'top' | 'bottom';
  topHighlight?: boolean;
  solidFallback?: boolean;
};

/**
 * Liquid-glass surface:
 * - Native (iOS/Android): expo-blur BlurView + translucent tint + 1px light border + top highlight.
 * - Web: CSS backdrop-filter blur + translucent fill + solid fallback if unsupported.
 * Use ONLY on header, tab bar, sheets/modals, and main cards — never on every list row.
 */
export function GlassSurface({
  children,
  style,
  contentStyle,
  radius = Radii.card,
  intensity = 28,
  blurPx = 18,
  fillColor,
  borderColor,
  edges = 'all',
  topHighlight = true,
  solidFallback = false,
}: GlassSurfaceProps) {
  const { palette, mode } = useTheme();
  const useBlurWeb = Platform.OS === 'web' && !solidFallback && webSupportsBackdropFilter();
  const useBlurNative = Platform.OS !== 'web' && !solidFallback;

  const resolvedFill = fillColor ?? (useBlurWeb || useBlurNative ? palette.glassFill : palette.cardSolid);
  const resolvedBorder = borderColor ?? palette.glassBorder;

  const borderStyle: ViewStyle =
    edges === 'top'
      ? { borderTopWidth: 1, borderTopColor: resolvedBorder }
      : edges === 'bottom'
        ? { borderBottomWidth: 1, borderBottomColor: resolvedBorder }
        : { borderWidth: 1, borderColor: resolvedBorder };

  const webBackdropStyle = useBlurWeb
    ? ({
        backdropFilter: `blur(${blurPx}px) saturate(145%)`,
        WebkitBackdropFilter: `blur(${blurPx}px) saturate(145%)`,
      } as unknown as ViewStyle)
    : undefined;

  if (useBlurNative) {
    return (
      <View
        style={[
          styles.clip,
          { borderRadius: radius },
          borderStyle,
          style,
        ]}>
        <BlurView
          intensity={intensity}
          tint={mode === 'day' ? 'light' : 'dark'}
          style={StyleSheet.absoluteFill}
        />
        <View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, { backgroundColor: resolvedFill }]}
        />
        {topHighlight ? (
          <View
            pointerEvents="none"
            style={[styles.highlight, { backgroundColor: palette.glassHighlight }]}
          />
        ) : null}
        <View style={[styles.content, contentStyle]}>{children}</View>
      </View>
    );
  }

  return (
    <View
      style={[
        styles.clip,
        {
          borderRadius: radius,
          backgroundColor: resolvedFill,
        },
        borderStyle,
        webBackdropStyle,
        style,
      ]}>
      {topHighlight ? (
        <View
          pointerEvents="none"
          style={[styles.highlight, { backgroundColor: palette.glassHighlight }]}
        />
      ) : null}
      <View style={[styles.content, contentStyle]}>{children}</View>
    </View>
  );
}

/**
 * Three soft radial colour blobs rendered behind app content so liquid glass shows through.
 * Uses SVG RadialGradient (fast GPU/canvas composite, zero scroll-time CSS blur cost).
 */
export function AmbientBlobs() {
  const { palette, mode } = useTheme();
  const cloudColor = mode === 'day' ? 'rgba(255, 255, 255, 0.72)' : 'rgba(130, 155, 235, 0.14)';
  const starColor = mode === 'day' ? 'rgba(124, 92, 255, 0.14)' : 'rgba(255, 209, 46, 0.28)';

  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: palette.canvas }]}>
      <Svg
        width="100%"
        height="100%"
        viewBox="0 0 360 800"
        preserveAspectRatio="xMidYMid slice">
        <Defs>
          <RadialGradient id="blobA" cx="50%" cy="50%" r="50%">
            <Stop offset="0%" stopColor={palette.blob1} stopOpacity="1" />
            <Stop offset="100%" stopColor={palette.blob1} stopOpacity="0" />
          </RadialGradient>
          <RadialGradient id="blobB" cx="50%" cy="50%" r="50%">
            <Stop offset="0%" stopColor={palette.blob2} stopOpacity="1" />
            <Stop offset="100%" stopColor={palette.blob2} stopOpacity="0" />
          </RadialGradient>
          <RadialGradient id="blobC" cx="50%" cy="50%" r="50%">
            <Stop offset="0%" stopColor={palette.blob3} stopOpacity="1" />
            <Stop offset="100%" stopColor={palette.blob3} stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Circle cx="52" cy="110" r="210" fill="url(#blobA)" />
        <Circle cx="320" cy="390" r="200" fill="url(#blobB)" />
        <Circle cx="95" cy="705" r="215" fill="url(#blobC)" />

        {/* Subtle original pixel clouds so every page shares the retro platform atmosphere */}
        <G transform="translate(16 138) scale(4)">
          <SvgRect x={5} y={0} width={5} height={2} fill={cloudColor} />
          <SvgRect x={2} y={2} width={11} height={2} fill={cloudColor} />
          <SvgRect x={0} y={4} width={16} height={3} fill={cloudColor} />
        </G>
        <G transform="translate(268 248) scale(3.5)">
          <SvgRect x={5} y={0} width={5} height={2} fill={cloudColor} />
          <SvgRect x={2} y={2} width={11} height={2} fill={cloudColor} />
          <SvgRect x={0} y={4} width={16} height={3} fill={cloudColor} />
        </G>
        <G transform="translate(108 548) scale(3)">
          <SvgRect x={5} y={0} width={5} height={2} fill={cloudColor} />
          <SvgRect x={2} y={2} width={11} height={2} fill={cloudColor} />
          <SvgRect x={0} y={4} width={16} height={3} fill={cloudColor} />
        </G>

        {/* Minimal pixel sparkles */}
        <SvgRect x={306} y={128} width={4} height={4} fill={starColor} />
        <SvgRect x={42} y={392} width={4} height={4} fill={starColor} />
        <SvgRect x={294} y={620} width={4} height={4} fill={starColor} />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  clip: {
    overflow: 'hidden',
    position: 'relative',
  },
  highlight: {
    position: 'absolute',
    top: 0,
    left: 1,
    right: 1,
    height: 1,
    zIndex: 2,
  },
  content: {
    zIndex: 1,
  },
});
