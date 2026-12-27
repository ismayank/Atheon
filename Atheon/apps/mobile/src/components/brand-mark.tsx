import Svg, { G, Path, Rect, Text } from 'react-native-svg';
import { PixelFonts } from '@/constants/journey-theme';
import { useTheme } from '@/context/theme-context';

// Geometry from the supplied Atheon master, with the empty artboard margins trimmed.
export function BrandMark({ variant = 'emblem', width }: { variant?: 'emblem' | 'wordmark'; width?: number }) {
  const { palette } = useTheme();
  const wordmark = variant === 'wordmark';
  const size = width ?? (wordmark ? 160 : 54);
  return <Svg width={size} height={size / (wordmark ? 4 : 1.6)}
    viewBox={wordmark ? '10 27 665 174' : '18 43 364 230'}
    accessibilityRole="image" accessibilityLabel="Atheon">
    <G transform={wordmark ? 'scale(.72)' : undefined} fill={palette.textPrimary}>
      <Path d="M82 246L176 55C182 43 196 43 202 55L296 246C300 254 295 261 286 261H264L190 111L116 261H93C83 261 78 255 82 246Z" />
      <Path d="M34 170H366" stroke={palette.textPrimary} strokeWidth={12} strokeLinecap="round" />
      <Rect x={20} y={144} width={13} height={52} rx={6} />
      <Rect x={40} y={132} width={16} height={76} rx={7} />
      <Rect x={64} y={121} width={19} height={98} rx={8} />
      <Rect x={317} y={121} width={19} height={98} rx={8} />
      <Rect x={340} y={132} width={16} height={76} rx={7} />
      <Rect x={367} y={144} width={13} height={52} rx={6} />
      <Path fill={palette.textSecondary} d="M67 270C113 209 178 173 248 166C289 162 326 168 350 180C297 175 248 184 203 204C151 228 108 255 67 270Z" />
    </G>
    {wordmark && <Text x={315} y={153} fontFamily={PixelFonts.displayBold} fontSize={104} letterSpacing={-4} fill={palette.textPrimary}>Atheon</Text>}
  </Svg>;
}
