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
 * Minimal flat themes (Night default, Day toggle supported).
 * Flat colours only — no gradients or glows. Accent is reserved strictly for
 * main actions, active tab/sub-pill, progress indicators, and selected items.
 */
export const NIGHT_PALETTE: PixelPalette = {
  mode: 'night',
  background: '#0A0A0A',
  canvas: '#0A0A0A',
  card: '#141414',
  cardSoft: '#141414',
  border: '#262626',
  borderStrong: '#383838',
  textPrimary: '#FFFFFF',
  textSecondary: '#A1A1A1',
  text: '#FFFFFF',
  muted: '#A1A1A1',
  subtle: '#A1A1A1',
  accent: '#FF5A1F',
  accentDark: '#FF5A1F',
  accentSoft: '#141414',
  // Neutral semantic aliases so non-accent UI stays strictly neutral.
  grass: '#FFFFFF',
  grassDark: '#262626',
  grassSoft: '#141414',
  berry: '#FFFFFF',
  berryDark: '#262626',
  berrySoft: '#141414',
  coin: '#FFFFFF',
  coinDark: '#262626',
  coinSoft: '#141414',
  sky: '#FFFFFF',
  skyDark: '#262626',
  skySoft: '#141414',
  dusk: '#FFFFFF',
  duskDark: '#262626',
  duskSoft: '#141414',
  onAccent: '#0A0A0A',
  scrim: 'rgba(10, 10, 10, 0.85)',
};

export const DAY_PALETTE: PixelPalette = {
  mode: 'day',
  background: '#FFFFFF',
  canvas: '#FFFFFF',
  card: '#F6F6F4',
  cardSoft: '#F6F6F4',
  border: '#E5E5E2',
  borderStrong: '#CFCEC9',
  textPrimary: '#0A0A0A',
  textSecondary: '#5C5C5C',
  text: '#0A0A0A',
  muted: '#5C5C5C',
  subtle: '#5C5C5C',
  accent: '#C2410C',
  accentDark: '#C2410C',
  accentSoft: '#F6F6F4',
  // Neutral semantic aliases so non-accent UI stays strictly neutral.
  grass: '#0A0A0A',
  grassDark: '#E5E5E2',
  grassSoft: '#F6F6F4',
  berry: '#0A0A0A',
  berryDark: '#E5E5E2',
  berrySoft: '#F6F6F4',
  coin: '#0A0A0A',
  coinDark: '#E5E5E2',
  coinSoft: '#F6F6F4',
  sky: '#0A0A0A',
  skyDark: '#E5E5E2',
  skySoft: '#F6F6F4',
  dusk: '#0A0A0A',
  duskDark: '#E5E5E2',
  duskSoft: '#F6F6F4',
  onAccent: '#FFFFFF',
  scrim: 'rgba(10, 10, 10, 0.48)',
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
