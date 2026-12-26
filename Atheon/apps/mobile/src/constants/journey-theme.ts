export type ThemeMode = 'night' | 'day';

export const BrandColors = {
  paper: '#F4F3EF', graphite: '#242424', rule: '#757575',
} as const;

type PaletteBase = {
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

function withSemantics(base: PaletteBase) {
  return {
    ...base,
    primary: base.text, success: base.grass, error: base.berry,
    signature: base.mode === 'day' ? '#795B36' : '#D0AF81',
    reward: base.mode === 'day' ? '#795B36' : '#D0AF81', hydration: base.sky, recovery: base.dusk,
    focus: base.text, onPrimary: base.onAccent,
    disabledSurface: base.cardSoft, disabledText: base.subtle,
  };
}

export type PixelPalette = ReturnType<typeof withSemantics>;

export const NIGHT_PALETTE = withSemantics({
  mode: 'night',
  canvas: '#000000', card: '#161616', cardSoft: '#1C1C1C',
  border: '#333333', borderStrong: '#828282',
  text: BrandColors.paper, muted: '#CECECE', subtle: '#ABABAB',
  grass: '#E5E5E5', grassDark: '#777777', grassSoft: '#161616',
  berry: '#EEEEEE', berryDark: '#777777', berrySoft: '#161616',
  coin: '#C9C9C9', coinDark: '#777777', coinSoft: '#161616',
  sky: '#AEAEAE', skyDark: '#666666', skySoft: '#161616',
  dusk: '#CBCBCB', duskDark: '#777777', duskSoft: '#161616',
  onAccent: '#161616', scrim: 'rgba(0, 0, 0, 0.78)',
});

export const DAY_PALETTE = withSemantics({
  mode: 'day',
  canvas: BrandColors.paper, card: '#FFFFFF', cardSoft: '#E6E6E6',
  border: '#C0C0C0', borderStrong: '#787878',
  text: BrandColors.graphite, muted: '#444444', subtle: '#5A5A5A',
  grass: '#363636', grassDark: '#161616', grassSoft: '#E8E8E8',
  berry: '#303030', berryDark: '#181818', berrySoft: '#EAEAEA',
  coin: '#4A4A4A', coinDark: '#303030', coinSoft: '#EFEFEF',
  sky: '#606060', skyDark: '#333333', skySoft: '#EBEBEB',
  dusk: '#474747', duskDark: '#282828', duskSoft: '#EAEAEA',
  onAccent: '#FFFFFF', scrim: 'rgba(0, 0, 0, 0.48)',
});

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
  sm: 2,
  md: 3,
  card: 4,
  pill: 3,
} as const;

export const PixelFonts = {
  pixel: 'PressStart2P_400Regular',
  display: 'Inter_500Medium',
  displayBold: 'Inter_700Bold',
  body: 'Inter_400Regular',
  bodySemi: 'Inter_500Medium',
  bodyBold: 'Inter_600SemiBold',
} as const;

export function getJourneyColors(p: PixelPalette) {
  return {
    bg: p.canvas, bgElevated: p.card, card: p.card, cardSoft: p.cardSoft, cardHover: p.cardSoft,
    border: p.border, borderStrong: p.borderStrong, text: p.text, textMuted: p.muted, textSubtle: p.subtle,
    emerald: p.grass, emeraldSoft: p.grassSoft, emeraldBorder: p.grass,
    coral: p.berry, coralSoft: p.berrySoft, amber: p.coin, amberSoft: p.coinSoft,
    cyan: p.sky, cyanSoft: p.skySoft, violet: p.dusk, violetSoft: p.duskSoft,
    accent: p.primary, accentSoft: p.grassSoft, ink: p.text, dim: p.muted, line: p.border,
    carbs: p.coin, fat: p.dusk, sleepDeep: p.dusk, sleepLight: p.sky, sleepRem: p.grass, sleepAwake: p.coin,
  };
}

/** Legacy static styles only. Live UI should use useTheme().palette instead. */
export const JourneyColors = getJourneyColors(NIGHT_PALETTE);

export const JourneyRadii = {
  xs: 1,
  s: Radii.sm,
  m: Radii.md,
  l: Radii.card,
  pill: Radii.pill,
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
