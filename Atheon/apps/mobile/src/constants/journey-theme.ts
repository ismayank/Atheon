export type ThemeMode = 'night' | 'day';

export type PixelPalette = {
  mode: ThemeMode;
  background: string;
  canvas: string;
  card: string;
  cardSoft: string;
  border: string;
  borderStrong: string;
  textPrimary: string;
  textSecondary: string;
  text: string;
  muted: string;
  subtle: string;
  accent: string;
  accentDark: string;
  accentSoft: string;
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
 * Black + electric lime themes (Night default, Day toggle supported).
 * Electric lime accent is reserved strictly for primary CTAs, active nav/sub-pill,
 * centre Coach button, floating +, progress/XP bars, readiness ring, live waveform,
 * and selected chart day.
 */
export const NIGHT_PALETTE: PixelPalette = {
  mode: 'night',
  background: '#0B0D0A',
  canvas: '#0B0D0A',
  card: '#151912',
  cardSoft: '#1D2318',
  border: '#2A3124',
  borderStrong: '#3B4533',
  textPrimary: '#F4F7EE',
  textSecondary: '#A3AD96',
  text: '#F4F7EE',
  muted: '#A3AD96',
  subtle: '#A3AD96',
  accent: '#C6F432',
  accentDark: '#96BA1C',
  accentSoft: 'rgba(198, 244, 50, 0.14)',
  // Neutral semantic aliases so non-accent UI never bleeds lime.
  grass: '#F4F7EE',
  grassDark: '#A3AD96',
  grassSoft: 'rgba(244, 247, 238, 0.08)',
  berry: '#F4F7EE',
  berryDark: '#A3AD96',
  berrySoft: 'rgba(244, 247, 238, 0.08)',
  coin: '#F4F7EE',
  coinDark: '#A3AD96',
  coinSoft: 'rgba(244, 247, 238, 0.08)',
  sky: '#F4F7EE',
  skyDark: '#A3AD96',
  skySoft: 'rgba(244, 247, 238, 0.08)',
  dusk: '#F4F7EE',
  duskDark: '#A3AD96',
  duskSoft: 'rgba(244, 247, 238, 0.08)',
  onAccent: '#0B0D0A',
  scrim: 'rgba(11, 13, 10, 0.82)',
};

export const DAY_PALETTE: PixelPalette = {
  mode: 'day',
  background: '#FAFBF7',
  canvas: '#FAFBF7',
  card: '#FFFFFF',
  cardSoft: '#F1F4EC',
  border: '#DDE3D3',
  borderStrong: '#C2CCB4',
  textPrimary: '#11140E',
  textSecondary: '#56604A',
  text: '#11140E',
  muted: '#56604A',
  subtle: '#56604A',
  accent: '#4D7C0F',
  accentDark: '#36580A',
  accentSoft: 'rgba(77, 124, 15, 0.12)',
  // Neutral semantic aliases so non-accent UI stays crisp in Day mode.
  grass: '#11140E',
  grassDark: '#56604A',
  grassSoft: 'rgba(17, 20, 14, 0.06)',
  berry: '#11140E',
  berryDark: '#56604A',
  berrySoft: 'rgba(17, 20, 14, 0.06)',
  coin: '#11140E',
  coinDark: '#56604A',
  coinSoft: 'rgba(17, 20, 14, 0.06)',
  sky: '#11140E',
  skyDark: '#56604A',
  skySoft: 'rgba(17, 20, 14, 0.06)',
  dusk: '#11140E',
  duskDark: '#56604A',
  duskSoft: 'rgba(17, 20, 14, 0.06)',
  onAccent: '#FFFFFF',
  scrim: 'rgba(17, 20, 14, 0.48)',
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
  { step: '15', route: '/voicecoach', title: 'Voice Orb', module: 'Coach' },
  { step: '16', route: '/help', title: 'Help', module: 'Me' },
  { step: '17', route: '/profile', title: 'Profile', module: 'Me' },
];
