import React from 'react';
import Svg, { Circle, Ellipse, Path } from 'react-native-svg';
import { useTheme } from '@/context/theme-context';

export type PipMood = 'idle' | 'cheering' | 'sleeping' | 'thirsty';

/**
 * Pip — ATEHON's original round spark creature mascot.
 * Drawn with clean vector shapes in react-native-svg.
 */
export function PipMascot({
  mood = 'idle',
  size = 64,
}: {
  mood?: PipMood;
  size?: number;
}) {
  const { palette } = useTheme();

  const bodyColor =
    mood === 'cheering'
      ? palette.coin
      : mood === 'sleeping'
        ? palette.dusk
        : mood === 'thirsty'
          ? palette.sky
          : palette.grass;

  const cheekColor = mood === 'cheering' ? palette.berry : palette.cardSoft;
  const eyeColor = palette.onAccent;

  return (
    <Svg width={size} height={size} viewBox="0 0 80 80" accessibilityLabel={`Pip mascot (${mood})`}>
      {/* Spark crown */}
      <Path
        d="M40 6 L44 18 L52 14 L46 24 L34 24 L28 14 L36 18 Z"
        fill={palette.coin}
      />

      {/* Round body */}
      <Circle cx="40" cy="44" r="24" fill={bodyColor} stroke={palette.text} strokeWidth="2.5" />

      {/* Inner highlight */}
      <Ellipse cx="31" cy="34" rx="7" ry="4" fill={palette.cardSoft} opacity={0.4} />

      {/* Cheeks */}
      <Circle cx="26" cy="49" r="3.5" fill={cheekColor} opacity={0.65} />
      <Circle cx="54" cy="49" r="3.5" fill={cheekColor} opacity={0.65} />

      {/* Eyes & mouth by mood */}
      {mood === 'sleeping' ? (
        <>
          <Path d="M27 42 Q31 46 35 42" stroke={eyeColor} strokeWidth="3" strokeLinecap="round" fill="none" />
          <Path d="M45 42 Q49 46 53 42" stroke={eyeColor} strokeWidth="3" strokeLinecap="round" fill="none" />
          <Circle cx="40" cy="52" r="2.5" fill={eyeColor} />
        </>
      ) : mood === 'cheering' ? (
        <>
          <Path d="M27 43 Q31 37 35 43" stroke={eyeColor} strokeWidth="3" strokeLinecap="round" fill="none" />
          <Path d="M45 43 Q49 37 53 43" stroke={eyeColor} strokeWidth="3" strokeLinecap="round" fill="none" />
          <Path d="M31 50 Q40 60 49 50" stroke={eyeColor} strokeWidth="3" strokeLinecap="round" fill="none" />
        </>
      ) : mood === 'thirsty' ? (
        <>
          <Circle cx="31" cy="42" r="3.5" fill={eyeColor} />
          <Circle cx="49" cy="42" r="3.5" fill={eyeColor} />
          <Path d="M35 53 Q40 49 45 53" stroke={eyeColor} strokeWidth="2.8" strokeLinecap="round" fill="none" />
          <Path d="M62 28 C62 28 67 35 67 39 A5 5 0 0 1 57 39 C57 35 62 28 62 28 Z" fill={palette.sky} stroke={palette.text} strokeWidth="1.5" />
        </>
      ) : (
        <>
          <Circle cx="31" cy="42" r="3.5" fill={eyeColor} />
          <Circle cx="49" cy="42" r="3.5" fill={eyeColor} />
          <Path d="M33 51 Q40 56 47 51" stroke={eyeColor} strokeWidth="2.8" strokeLinecap="round" fill="none" />
        </>
      )}

      {/* Little feet */}
      <Ellipse cx="30" cy="68" rx="6" ry="3.5" fill={palette.text} />
      <Ellipse cx="50" cy="68" rx="6" ry="3.5" fill={palette.text} />
    </Svg>
  );
}
