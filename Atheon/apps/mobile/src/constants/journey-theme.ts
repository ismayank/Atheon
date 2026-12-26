export type ThemeMode = 'night' | 'day';

export const BrandColors = {
  mist: '#DEE5C9', sage: '#9EB47F', performance: '#527354', forest: '#253E2F',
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
    primary: base.grass, success: base.grass, error: base.berry,
    reward: base.coin, hydration: base.sky, recovery: base.dusk,
    focus: base.sky, onPrimary: base.onAccent,
    disabledSurface: base.cardSoft, disabledText: base.subtle,
  };
}

export type PixelPalette = ReturnType<typeof withSemantics>;

export const NIGHT_PALETTE = withSemantics({
  mode: 'night',
  canvas: '#101C16',
  card: '#192A20',
  cardSoft: BrandColors.forest,
  border: '#3A5140',
  borderStrong: '#83967C',
  text: '#F2F5E9',
  muted: '#CAD4BC',
  subtle: '#ABBBA2',
  grass: BrandColors.sage,
  grassDark: BrandColors.performance,
  grassSoft: BrandColors.forest,
  berry: '#FDA8A8',
  berryDark: '#975B61',
  berrySoft: '#38292C',
  coin: '#E6C079',
  coinDark: '#8D703C',
  coinSoft: '#352F22',
  sky: '#9CCEDD',
  skyDark: '#517789',
  skySoft: '#20343B',
  dusk: '#C7B6E3',
  duskDark: '#827194',
  duskSoft: '#302D3B',
  onAccent: '#142219',
  scrim: 'rgba(8, 17, 11, 0.78)',
});

export const DAY_PALETTE = withSemantics({
  mode: 'day',
  canvas: '#F3F5EB',
  card: '#FDFEF9',
  cardSoft: BrandColors.mist,
  border: '#CCD5BE',
  borderStrong: '#72816A',
  text: BrandColors.forest,
  muted: '#445543',
  subtle: '#54644F',
  grass: '#425F44',
  grassDark: BrandColors.forest,
  grassSoft: BrandColors.mist,
  berry: '#913C48',
  berryDark: '#632E37',
  berrySoft: '#FBE7E8',
  coin: '#785517',
  coinDark: '#5B4217',
  coinSoft: '#F6EBCD',
  sky: '#376479',
  skyDark: '#294A5A',
  skySoft: '#E0EEF2',
  dusk: '#644E7F',
  duskDark: '#483A5C',
  duskSoft: '#EFE8F5',
  onAccent: '#FFFFFF',
  scrim: 'rgba(12, 26, 18, 0.48)',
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
  sm: 10,
  md: 14,
  card: 20,
  pill: 999,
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
