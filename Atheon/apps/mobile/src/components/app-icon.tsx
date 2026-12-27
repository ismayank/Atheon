import React from 'react';
import Svg, { Circle, Line, Path, Rect } from 'react-native-svg';
import { useTheme } from '@/context/theme-context';

export type AppIconName =
  | 'dumbbell'
  | 'food'
  | 'sparkles'
  | 'moon'
  | 'sun'
  | 'person'
  | 'search'
  | 'mic'
  | 'heart'
  | 'help'
  | 'sliders'
  | 'target'
  | 'gauge'
  | 'trend'
  | 'chart'
  | 'wave'
  | 'camera'
  | 'volume'
  | 'home'
  | 'message'
  | 'steps'
  | 'droplet'
  | 'globe'
  | 'feelFresh'
  | 'feelOkay'
  | 'feelSore'
  | 'feelPain';

/**
 * Reliable cross-platform crisp SVG icon set (renders identically on iOS, Android & Web).
 */
export function AppIcon({
  name,
  size = 20,
  color,
}: {
  name: AppIconName;
  size?: number;
  color?: string;
}) {
  const { palette } = useTheme();
  const strokeColor = color ?? palette.textPrimary;
  const stroke = 2;
  const props = {
    stroke: strokeColor,
    strokeWidth: stroke,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    fill: 'none',
  };

  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {name === 'dumbbell' && (
        <>
          <Path d="M6.5 6.5v11M17.5 6.5v11M3.5 9v6M20.5 9v6M6.5 12h11" {...props} />
        </>
      )}
      {name === 'food' && (
        <>
          <Path d="M7 3v7a2.5 2.5 0 0 0 5 0V3M9.5 10v11" {...props} />
          <Path d="M17 3c-1.5 2-2 4.5-2 7v11M17 3v18" {...props} />
        </>
      )}
      {name === 'sparkles' && (
        <>
          <Path
            d="M12 3l1.9 5.3L19 10.2l-5.1 1.9L12 17.5l-1.9-5.4L5 10.2l5.1-1.9L12 3z"
            {...props}
          />
          <Path d="M19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8L19 16z" {...props} />
        </>
      )}
      {name === 'moon' && (
        <Path d="M20 14.5A8 8 0 1 1 9.5 4a6.2 6.2 0 0 0 10.5 10.5z" {...props} />
      )}
      {name === 'sun' && (
        <>
          <Circle cx="12" cy="12" r="4.2" {...props} />
          <Path d="M12 2.5v2.2M12 19.3v2.2M4.7 4.7l1.6 1.6M17.7 17.7l1.6 1.6M2.5 12h2.2M19.3 12h2.2M4.7 19.3l1.6-1.6M17.7 6.3l1.6-1.6" {...props} />
        </>
      )}
      {name === 'person' && (
        <>
          <Circle cx="12" cy="8.2" r="3.8" {...props} />
          <Path d="M5 20a7 7 0 0 1 14 0" {...props} />
        </>
      )}
      {name === 'search' && (
        <>
          <Circle cx="11" cy="11" r="6.5" {...props} />
          <Line x1="16" y1="16" x2="20.5" y2="20.5" {...props} />
        </>
      )}
      {name === 'mic' && (
        <>
          <Rect x="9" y="3.5" width="6" height="10.5" rx="3" {...props} />
          <Path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3M9 21h6" {...props} />
        </>
      )}
      {name === 'heart' && (
        <Path d="M20 12h-3.5l-2 5.5-4-11-2 5.5H4" {...props} />
      )}
      {name === 'help' && (
        <>
          <Circle cx="12" cy="12" r="9" {...props} />
          <Path d="M9.5 9.2a2.5 2.5 0 1 1 3.7 2.2c-.8.4-1.2 1-1.2 1.9" {...props} />
          <Circle cx="12" cy="17" r="0.7" fill={strokeColor} />
        </>
      )}
      {name === 'sliders' && (
        <>
          <Path d="M4 7h10M18 7h2M4 12h4M12 12h8M4 17h12M20 17h0" {...props} />
          <Circle cx="16" cy="7" r="2" {...props} />
          <Circle cx="10" cy="12" r="2" {...props} />
          <Circle cx="18" cy="17" r="2" {...props} />
        </>
      )}
      {name === 'target' && (
        <>
          <Circle cx="12" cy="12" r="8.5" {...props} />
          <Circle cx="12" cy="12" r="4.5" {...props} />
          <Circle cx="12" cy="12" r="1.2" fill={strokeColor} />
        </>
      )}
      {name === 'gauge' && (
        <>
          <Path d="M4.5 16.5a8.5 8.5 0 1 1 15 0" {...props} />
          <Path d="M12 13l4-4" {...props} />
          <Circle cx="12" cy="13" r="1.4" fill={strokeColor} />
        </>
      )}
      {name === 'trend' && (
        <>
          <Path d="M3.5 17l5.5-5.5 4 4L20.5 8" {...props} />
          <Path d="M15.5 8h5v5" {...props} />
        </>
      )}
      {name === 'chart' && (
        <>
          <Line x1="5" y1="20" x2="5" y2="12" {...props} />
          <Line x1="12" y1="20" x2="12" y2="6" {...props} />
          <Line x1="19" y1="20" x2="19" y2="10" {...props} />
        </>
      )}
      {name === 'wave' && (
        <>
          <Line x1="4" y1="10" x2="4" y2="14" {...props} />
          <Line x1="8" y1="6" x2="8" y2="18" {...props} />
          <Line x1="12" y1="3.5" x2="12" y2="20.5" {...props} />
          <Line x1="16" y1="7" x2="16" y2="17" {...props} />
          <Line x1="20" y1="10.5" x2="20" y2="13.5" {...props} />
        </>
      )}
      {name === 'camera' && (
        <>
          <Path d="M4 8.5A2 2 0 0 1 6 6.5h2l1.5-2h5l1.5 2h2a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z" {...props} />
          <Circle cx="12" cy="12.5" r="3" {...props} />
        </>
      )}
      {name === 'volume' && (
        <>
          <Path d="M11 5L6.5 9H3.5v6h3L11 19V5z" {...props} />
          <Path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13" {...props} />
        </>
      )}
      {name === 'home' && (
        <>
          <Path d="M4 10.5L12 4l8 6.5V20a1 1 0 0 1-1 1h-4.5v-6h-5v6H5a1 1 0 0 1-1-1v-9.5z" {...props} />
        </>
      )}
      {name === 'message' && (
        <Path
          d="M5 5.5h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H9l-4 3v-3H5a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2z"
          {...props}
        />
      )}
      {name === 'steps' && (
        <>
          <Circle cx="13.5" cy="5" r="1.8" {...props} />
          <Path d="M10.5 11l2.5-2.5 2.5 3 2.5 1M12.5 11.5L11 16l-3 4M13.5 15l2.5 5" {...props} />
        </>
      )}
      {name === 'droplet' && (
        <Path
          d="M12 3.5c0 0 6 6.8 6 11a6 6 0 0 1-12 0c0-4.2 6-11 6-11z"
          {...props}
        />
      )}
      {name === 'globe' && (
        <>
          <Circle cx="12" cy="12" r="8.5" {...props} />
          <Path d="M3.8 12h16.4M12 3.5a13 13 0 0 1 0 17M12 3.5a13 13 0 0 0 0 17" {...props} />
        </>
      )}
      {name === 'feelFresh' && (
        <>
          <Circle cx="12" cy="12" r="8.5" {...props} />
          <Circle cx="9" cy="10" r="0.9" fill={strokeColor} stroke="none" />
          <Circle cx="15" cy="10" r="0.9" fill={strokeColor} stroke="none" />
          <Path d="M8.5 14a4.2 4.2 0 0 0 7 0" {...props} />
        </>
      )}
      {name === 'feelOkay' && (
        <>
          <Circle cx="12" cy="12" r="8.5" {...props} />
          <Circle cx="9" cy="10" r="0.9" fill={strokeColor} stroke="none" />
          <Circle cx="15" cy="10" r="0.9" fill={strokeColor} stroke="none" />
          <Line x1="8.8" y1="14.5" x2="15.2" y2="14.5" {...props} />
        </>
      )}
      {name === 'feelSore' && (
        <>
          <Circle cx="12" cy="12" r="8.5" {...props} />
          <Line x1="8" y1="9.8" x2="10.2" y2="10.6" {...props} />
          <Line x1="16" y1="9.8" x2="13.8" y2="10.6" {...props} />
          <Path d="M8.5 15.2q1.75-1.5 3.5 0t3.5 0" {...props} />
        </>
      )}
      {name === 'feelPain' && (
        <>
          <Path d="M12 3.8l9 15.7a1 1 0 0 1-.87 1.5H3.87a1 1 0 0 1-.87-1.5L12 3.8z" {...props} />
          <Line x1="12" y1="9.5" x2="12" y2="13.8" {...props} />
          <Circle cx="12" cy="17.2" r="0.9" fill={strokeColor} stroke="none" />
        </>
      )}
    </Svg>
  );
}
