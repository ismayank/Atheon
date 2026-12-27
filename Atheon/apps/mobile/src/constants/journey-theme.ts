export type ThemeMode = 'night' | 'day';

export function arcadeTheme(mode: ThemeMode) {
  const day = mode === 'day';
  const ink = day ? '#111827' : '#050814';
  const shadow = day ? '#111827' : '#04060F';
  return {
    sky: day ? '#EAF6FF' : '#0B1030',
    ink,
    face: {
      borderColor: ink, borderWidth: 3, borderRadius: 6,
      backgroundColor: day ? '#FFFFFF' : '#141B44',
      boxShadow: `4px 4px 0px ${shadow}`,
    },
  };
}

export type MetricTokenKey =
  | 'steps'
  | 'water'
  | 'sleep'
  | 'protein'
  | 'calories'
  | 'streak'
  | 'workout'
  | 'readiness'
  | 'xp'
  | 'completed';

export type PixelPalette = {
  mode: ThemeMode;
  background: string;
  canvas: string;
  card: string;
  cardSolid: string;
  cardSoft: string;
  glassFill: string;
  glassHighlight: string;
  glassBorder: string;
  border: string;
  borderStrong: string;
  focus: string;
  textPrimary: string;
  textSecondary: string;
  text: string;
  muted: string;
  subtle: string;
  accent: string;
  accentDark: string;
  accentSoft: string;
  // Ambient background colour blobs so liquid glass reads cleanly.
  blob1: string;
  blob2: string;
  blob3: string;
  // One colour token per fitness metric (icons, rings, bars, chips — not body text).
  metrics: Record<MetricTokenKey, string>;
  // Semantic arcade aliases mapped to metric tokens.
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
 * Arcade Liquid-Glass theme — Night (default).
 * High-contrast neutral text on translucent glass over subtle ambient blobs.
 * Metric tokens belong on icons, rings, bars, and chips (never body text).
 */
export const NIGHT_PALETTE: PixelPalette = {
  mode: 'night',
  background: '#0B0E1A',
  canvas: '#0B0E1A',
  card: 'rgba(22, 28, 52, 0.62)',
  cardSolid: '#161C34',
  cardSoft: 'rgba(255, 255, 255, 0.06)',
  glassFill: 'rgba(18, 24, 46, 0.58)',
  glassHighlight: 'rgba(255, 255, 255, 0.24)',
  glassBorder: 'rgba(255, 255, 255, 0.14)',
  border: 'rgba(255, 255, 255, 0.14)',
  borderStrong: '#8390AC',
  focus: '#BCAEFF',
  textPrimary: '#F8FAFC',
  textSecondary: '#B8C2D8',
  text: '#F8FAFC',
  muted: '#B8C2D8',
  subtle: '#B8C2D8',
  accent: '#6A46F5',
  accentDark: '#5230DB',
  accentSoft: 'rgba(106, 70, 245, 0.22)',
  blob1: 'rgba(124, 92, 255, 0.30)',
  blob2: 'rgba(56, 189, 248, 0.22)',
  blob3: 'rgba(251, 113, 133, 0.18)',
  metrics: {
    steps: '#34D399',
    water: '#38BDF8',
    sleep: '#A78BFA',
    protein: '#2DD4BF',
    calories: '#FB923C',
    streak: '#FACC15',
    workout: '#FB7185',
    readiness: '#4ADE80',
    xp: '#E879F9',
    completed: '#4ADE80',
  },
  grass: '#4ADE80',
  grassDark: '#16A34A',
  grassSoft: 'rgba(74, 222, 128, 0.14)',
  berry: '#FB7185',
  berryDark: '#E11D48',
  berrySoft: 'rgba(251, 113, 133, 0.14)',
  coin: '#FACC15',
  coinDark: '#CA8A04',
  coinSoft: 'rgba(250, 204, 21, 0.14)',
  sky: '#38BDF8',
  skyDark: '#0284C7',
  skySoft: 'rgba(56, 189, 248, 0.14)',
  dusk: '#A78BFA',
  duskDark: '#7C3AED',
  duskSoft: 'rgba(167, 139, 250, 0.14)',
  onAccent: '#FFFFFF',
  scrim: 'rgba(6, 8, 18, 0.72)',
};

/**
 * Arcade Liquid-Glass theme — Day.
 */
export const DAY_PALETTE: PixelPalette = {
  mode: 'day',
  background: '#F4F6FB',
  canvas: '#F4F6FB',
  card: 'rgba(255, 255, 255, 0.72)',
  cardSolid: '#FFFFFF',
  cardSoft: 'rgba(15, 23, 42, 0.05)',
  glassFill: 'rgba(255, 255, 255, 0.68)',
  glassHighlight: 'rgba(255, 255, 255, 0.92)',
  glassBorder: 'rgba(15, 23, 42, 0.10)',
  border: 'rgba(15, 23, 42, 0.10)',
  borderStrong: '#69758A',
  focus: '#4325D1',
  textPrimary: '#0F172A',
  textSecondary: '#475569',
  text: '#0F172A',
  muted: '#475569',
  subtle: '#475569',
  accent: '#5B3DF5',
  accentDark: '#4325D1',
  accentSoft: 'rgba(91, 61, 245, 0.12)',
  blob1: 'rgba(124, 92, 255, 0.18)',
  blob2: 'rgba(56, 189, 248, 0.20)',
  blob3: 'rgba(251, 146, 60, 0.15)',
  metrics: {
    steps: '#059669',
    water: '#0284C7',
    sleep: '#6D28D9',
    protein: '#0D9488',
    calories: '#EA580C',
    streak: '#CA8A04',
    workout: '#E11D48',
    readiness: '#16A34A',
    xp: '#C026D3',
    completed: '#15803D',
  },
  grass: '#16A34A',
  grassDark: '#15803D',
  grassSoft: 'rgba(22, 163, 74, 0.11)',
  berry: '#E11D48',
  berryDark: '#BE123C',
  berrySoft: 'rgba(225, 29, 72, 0.11)',
  coin: '#CA8A04',
  coinDark: '#A16207',
  coinSoft: 'rgba(202, 138, 4, 0.12)',
  sky: '#0284C7',
  skyDark: '#0369A1',
  skySoft: 'rgba(2, 132, 199, 0.11)',
  dusk: '#6D28D9',
  duskDark: '#5B21B6',
  duskSoft: 'rgba(109, 40, 217, 0.11)',
  onAccent: '#FFFFFF',
  scrim: 'rgba(15, 23, 42, 0.36)',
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

// Legacy alias mapped to NIGHT_PALETTE tokens (prefer useTheme().palette in components).
export const JourneyColors = {
  bg: NIGHT_PALETTE.background,
  bgElevated: NIGHT_PALETTE.background,
  card: NIGHT_PALETTE.card,
  cardSoft: NIGHT_PALETTE.cardSoft,
  cardHover: NIGHT_PALETTE.cardSoft,
  border: NIGHT_PALETTE.border,
  borderStrong: NIGHT_PALETTE.borderStrong,
  text: NIGHT_PALETTE.textPrimary,
  textMuted: NIGHT_PALETTE.textSecondary,
  textSubtle: NIGHT_PALETTE.textSecondary,
  emerald: NIGHT_PALETTE.accent,
  emeraldSoft: NIGHT_PALETTE.accentSoft,
  emeraldBorder: NIGHT_PALETTE.borderStrong,
  coral: NIGHT_PALETTE.textPrimary,
  coralSoft: NIGHT_PALETTE.cardSoft,
  amber: NIGHT_PALETTE.textPrimary,
  amberSoft: NIGHT_PALETTE.cardSoft,
  cyan: NIGHT_PALETTE.textPrimary,
  cyanSoft: NIGHT_PALETTE.cardSoft,
  violet: NIGHT_PALETTE.textSecondary,
  violetSoft: NIGHT_PALETTE.cardSoft,
  accent: NIGHT_PALETTE.accent,
  accentSoft: NIGHT_PALETTE.accentSoft,
  ink: NIGHT_PALETTE.textPrimary,
  dim: NIGHT_PALETTE.textSecondary,
  line: NIGHT_PALETTE.border,
  carbs: NIGHT_PALETTE.textSecondary,
  fat: NIGHT_PALETTE.borderStrong,
  sleepDeep: NIGHT_PALETTE.textPrimary,
  sleepLight: NIGHT_PALETTE.textSecondary,
  sleepRem: NIGHT_PALETTE.borderStrong,
  sleepAwake: NIGHT_PALETTE.cardSoft,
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
  { step: '15', route: '/voicecoach', title: 'Voice Deck', module: 'Coach' },
  { step: '16', route: '/help', title: 'Help', module: 'Me' },
  { step: '17', route: '/profile', title: 'Profile', module: 'Me' },
];
