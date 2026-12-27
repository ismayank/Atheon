export type ThemeMode = 'night' | 'day';

export type PixelPalette = {
  mode: ThemeMode;
  canvas: string;
  card: string;
  cardSoft: string;
  border: string;
  borderStrong: string;
  text: string;
  muted: string;
  subtle: string;
  grass: string;
  grassDark: string;
  grassSoft: string;
  berry: string;
  berryDark: string;
  berrySoft: string;
  coin: string;
  coinDark: string;
  coinSoft: string;
  sky: string;
  skyDark: string;
  skySoft: string;
  dusk: string;
  duskDark: string;
  duskSoft: string;
  onAccent: string;
  scrim: string;
};

/**
 * Pure monochrome black & white themes (Night = Black canvas, Day = White canvas).
 */
export const NIGHT_PALETTE: PixelPalette = {
  mode: 'night',
  canvas: '#000000',
  card: '#0D0D0D',
  cardSoft: '#1A1A1A',
  border: 'rgba(255, 255, 255, 0.16)',
  borderStrong: 'rgba(255, 255, 255, 0.34)',
  text: '#FFFFFF',
  muted: '#A3A3A3',
  subtle: '#737373',
  grass: '#FFFFFF',
  grassDark: '#B3B3B3',
  grassSoft: 'rgba(255, 255, 255, 0.10)',
  berry: '#FFFFFF',
  berryDark: '#B3B3B3',
  berrySoft: 'rgba(255, 255, 255, 0.10)',
  coin: '#FFFFFF',
  coinDark: '#B3B3B3',
  coinSoft: 'rgba(255, 255, 255, 0.10)',
  sky: '#E5E5E5',
  skyDark: '#A3A3A3',
  skySoft: 'rgba(255, 255, 255, 0.08)',
  dusk: '#D4D4D4',
  duskDark: '#8F8F8F',
  duskSoft: 'rgba(255, 255, 255, 0.08)',
  onAccent: '#000000',
  scrim: 'rgba(0, 0, 0, 0.80)',
};

export const DAY_PALETTE: PixelPalette = {
  mode: 'day',
  canvas: '#FFFFFF',
  card: '#FAFAFA',
  cardSoft: '#F0F0F0',
  border: 'rgba(0, 0, 0, 0.14)',
  borderStrong: 'rgba(0, 0, 0, 0.30)',
  text: '#000000',
  muted: '#525252',
  subtle: '#737373',
  grass: '#000000',
  grassDark: '#404040',
  grassSoft: 'rgba(0, 0, 0, 0.06)',
  berry: '#000000',
  berryDark: '#404040',
  berrySoft: 'rgba(0, 0, 0, 0.06)',
  coin: '#000000',
  coinDark: '#404040',
  coinSoft: 'rgba(0, 0, 0, 0.06)',
  sky: '#171717',
  skyDark: '#525252',
  skySoft: 'rgba(0, 0, 0, 0.06)',
  dusk: '#262626',
  duskDark: '#525252',
  duskSoft: 'rgba(0, 0, 0, 0.06)',
  onAccent: '#FFFFFF',
  scrim: 'rgba(0, 0, 0, 0.45)',
};

export function getPalette(mode: ThemeMode): PixelPalette {
  return mode === 'day' ? DAY_PALETTE : NIGHT_PALETTE;
}

export const Space = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
} as const;

export const Radii = {
  sm: 10,
  md: 14,
  card: 20,
  pill: 999,
} as const;

export const PixelFonts = {
  pixel: 'PressStart2P_400Regular',
  display: 'Newsreader_500Medium',
  displayBold: 'Newsreader_600SemiBold',
  body: 'Inter_400Regular',
  bodySemi: 'Inter_500Medium',
  bodyBold: 'Inter_600SemiBold',
} as const;

// Legacy alias mapped strictly to monochrome black & white.
export const JourneyColors = {
  bg: NIGHT_PALETTE.canvas,
  bgElevated: NIGHT_PALETTE.canvas,
  card: NIGHT_PALETTE.card,
  cardSoft: NIGHT_PALETTE.cardSoft,
  cardHover: NIGHT_PALETTE.cardSoft,
  border: NIGHT_PALETTE.border,
  borderStrong: NIGHT_PALETTE.borderStrong,
  text: NIGHT_PALETTE.text,
  textMuted: NIGHT_PALETTE.muted,
  textSubtle: NIGHT_PALETTE.subtle,
  emerald: '#FFFFFF',
  emeraldSoft: 'rgba(255, 255, 255, 0.10)',
  emeraldBorder: 'rgba(255, 255, 255, 0.30)',
  coral: '#FFFFFF',
  coralSoft: 'rgba(255, 255, 255, 0.10)',
  amber: '#E5E5E5',
  amberSoft: 'rgba(255, 255, 255, 0.08)',
  cyan: '#E5E5E5',
  cyanSoft: 'rgba(255, 255, 255, 0.08)',
  violet: '#D4D4D4',
  violetSoft: 'rgba(255, 255, 255, 0.08)',
  accent: '#FFFFFF',
  accentSoft: 'rgba(255, 255, 255, 0.10)',
  ink: '#FFFFFF',
  dim: '#A3A3A3',
  line: 'rgba(255, 255, 255, 0.16)',
  carbs: '#A3A3A3',
  fat: '#737373',
  sleepDeep: '#FFFFFF',
  sleepLight: '#A3A3A3',
  sleepRem: '#737373',
  sleepAwake: '#404040',
} as const;

export const JourneyRadii = {
  xs: 6,
  s: 10,
  m: 16,
  l: 20,
  pill: 999,
} as const;

export const JourneyFonts = {
  sans: PixelFonts.body,
  mono: PixelFonts.bodyBold,
} as const;

export type JourneyStepMeta = {
  step: string;
  route: string;
  title: string;
  module: string;
  nextRoute?: string;
  accent?: string;
};

export const JOURNEY_STEPS: JourneyStepMeta[] = [
  { step: '00', route: '/home', title: 'Quest Home', module: 'Train' },
  { step: '01', route: '/', title: 'Sign In', module: 'Account' },
  { step: '02', route: '/permissions', title: 'Permissions', module: 'Me' },
  { step: '03', route: '/goal', title: 'Goal', module: 'Me' },
  { step: '04', route: '/targets', title: 'Targets', module: 'Me' },
  { step: '05', route: '/push', title: 'Workout', module: 'Train' },
  { step: '06', route: '/overload', title: 'Overload', module: 'Train' },
  { step: '07', route: '/steps', title: 'Steps', module: 'Recover' },
  { step: '08', route: '/analytics', title: 'Analytics', module: 'Train' },
  { step: '09', route: '/voicelog', title: 'Voice Log', module: 'Food' },
  { step: '10', route: '/foodsearch', title: 'Food Search', module: 'Food' },
  { step: '11', route: '/nutrition', title: 'Nutrition', module: 'Food' },
  { step: '12', route: '/sleep', title: 'Sleep', module: 'Recover' },
  { step: '13', route: '/hydration', title: 'Hydration', module: 'Recover' },
  { step: '14', route: '/coach', title: 'AI Coach', module: 'Coach' },
  { step: '15', route: '/voicecoach', title: 'Voice Orb', module: 'Coach' },
  { step: '16', route: '/help', title: 'Help', module: 'Me' },
  { step: '17', route: '/profile', title: 'Profile', module: 'Me' },
];
