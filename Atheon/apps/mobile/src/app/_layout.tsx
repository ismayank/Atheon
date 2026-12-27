import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { Image } from 'expo-image';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  DarkTheme,
  DefaultTheme,
  Stack,
  Redirect,
  ThemeProvider as NavThemeProvider,
  usePathname,
  useRouter,
} from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useFonts } from 'expo-font';
import { PressStart2P_400Regular } from '@expo-google-fonts/press-start-2p';
import {
  Newsreader_500Medium,
  Newsreader_600SemiBold,
} from '@expo-google-fonts/newsreader';
import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
} from '@expo-google-fonts/inter';
import {
  NotoSansDevanagari_400Regular,
  NotoSansDevanagari_600SemiBold,
} from '@expo-google-fonts/noto-sans-devanagari';
import {
  NotoSansTamil_400Regular,
  NotoSansTamil_600SemiBold,
} from '@expo-google-fonts/noto-sans-tamil';
import {
  NotoSansTelugu_400Regular,
  NotoSansTelugu_600SemiBold,
} from '@expo-google-fonts/noto-sans-telugu';
import {
  NotoSansKannada_400Regular,
  NotoSansKannada_600SemiBold,
} from '@expo-google-fonts/noto-sans-kannada';
import {
  NotoSansBengali_400Regular,
  NotoSansBengali_600SemiBold,
} from '@expo-google-fonts/noto-sans-bengali';
import {
  NotoSansGujarati_400Regular,
  NotoSansGujarati_600SemiBold,
} from '@expo-google-fonts/noto-sans-gujarati';
import {
  NotoSansMalayalam_400Regular,
  NotoSansMalayalam_600SemiBold,
} from '@expo-google-fonts/noto-sans-malayalam';
import {
  NotoSansGurmukhi_400Regular,
  NotoSansGurmukhi_600SemiBold,
} from '@expo-google-fonts/noto-sans-gurmukhi';
import {
  NotoSansOriya_400Regular,
  NotoSansOriya_600SemiBold,
} from '@expo-google-fonts/noto-sans-oriya';

import { AppIcon, AppIconName } from '@/components/app-icon';
import { AmbientBlobs, GlassSurface } from '@/components/glass-surface';
import { triggerHaptic } from '@/components/motion-ui';
import { PixelIcon } from '@/components/pixel-icon';
import { LoadingScreen } from '@/components/loading-screen';
import { gatedScreen, setupRoute } from '@/services/onboarding';
import OnboardingCheck from '@/components/onboarding-check';
import { Toast } from '@/components/pixel-ui';
import { PixelFonts, Radii, Space } from '@/constants/journey-theme';
import { JourneyProvider, useJourney } from '@/context/journey-context';
import { RewardsProvider, useRewards } from '@/context/rewards-context';
import { VoiceReplyProvider, useVoiceReply } from '@/context/voice-reply-context';
import { PixelThemeProvider, useTheme } from '@/context/theme-context';
import { TranslationKey, useT } from '@/i18n';
import { SARVAM_LANGUAGES } from '@/services/sarvam-ai';

SplashScreen.preventAutoHideAsync();

type TabKey = 'train' | 'food' | 'coach' | 'recover' | 'me';

type TileDef = { labelKey: TranslationKey; icon: AppIconName; route: string };

const SUB_TILES: Record<TabKey, TileDef[]> = {
  train: [
    { labelKey: 'tiles.home', icon: 'home', route: '/home' },
    { labelKey: 'tiles.workout', icon: 'dumbbell', route: '/push' },
    { labelKey: 'tiles.progress', icon: 'trend', route: '/overload' },
    { labelKey: 'tiles.reports', icon: 'chart', route: '/analytics' },
  ],
  food: [
    { labelKey: 'tiles.today', icon: 'food', route: '/nutrition' },
    { labelKey: 'tiles.voiceLog', icon: 'mic', route: '/voicelog' },
    { labelKey: 'tiles.search', icon: 'search', route: '/foodsearch' },
  ],
  coach: [
    { labelKey: 'tiles.chat', icon: 'message', route: '/coach' },
    { labelKey: 'tiles.voiceDeck', icon: 'wave', route: '/voicecoach' },
  ],
  recover: [
    { labelKey: 'tiles.sleep', icon: 'moon', route: '/sleep' },
    { labelKey: 'tiles.steps', icon: 'steps', route: '/steps' },
    { labelKey: 'tiles.water', icon: 'droplet', route: '/hydration' },
  ],
  me: [
    { labelKey: 'tiles.profile', icon: 'person', route: '/profile' },
    { labelKey: 'tiles.goals', icon: 'target', route: '/goal' },
    { labelKey: 'tiles.targets', icon: 'sliders', route: '/targets' },
    { labelKey: 'tiles.sensors', icon: 'heart', route: '/permissions' },
    { labelKey: 'tiles.help', icon: 'help', route: '/help' },
  ],
};

function activeTabForPath(pathname: string): TabKey {
  if (['/home', '/push', '/overload', '/analytics'].includes(pathname)) return 'train';
  if (['/nutrition', '/voicelog', '/foodsearch'].includes(pathname)) return 'food';
  if (['/coach', '/voicecoach'].includes(pathname)) return 'coach';
  if (['/sleep', '/steps', '/hydration'].includes(pathname)) return 'recover';
  return 'me';
}

const SEARCH_ITEMS = [
  { title: 'Quest Home', keywords: 'home quests xp level streak', route: '/home' },
  { title: 'Workout (Push Day)', keywords: 'workout gym bench press sets', route: '/push' },
  { title: 'Progressive Overload', keywords: 'strength bench pr history', route: '/overload' },
  { title: 'Weekly Analytics', keywords: 'volume muscle split chart', route: '/analytics' },
  { title: 'Daily Nutrition', keywords: 'calories protein carbs fat meal', route: '/nutrition' },
  { title: 'Voice Food Log', keywords: 'mic audio saaras roti dal paneer', route: '/voicelog' },
  { title: 'Indian Food Search', keywords: 'search food custom recipe', route: '/foodsearch' },
  { title: 'Sleep & Recovery', keywords: 'readiness deep rem soreness', route: '/sleep' },
  { title: 'Step Tracking', keywords: 'steps walk activity health connect', route: '/steps' },
  { title: 'Hydration', keywords: 'water glasses ml goal', route: '/hydration' },
  { title: 'AI Coach Chat', keywords: 'sarvam llm diet plan ask', route: '/coach' },
  { title: 'Voice Deck', keywords: 'bulbul hindi speech talk mic deck', route: '/voicecoach' },
  { title: 'Daily Targets', keywords: 'edit calories macro goal', route: '/targets' },
  { title: 'Goal Preset', keywords: 'bulking cutting maintenance', route: '/goal' },
  { title: 'Sensors & Permissions', keywords: 'microphone apple health connect', route: '/permissions' },
  { title: 'Profile & Settings', keywords: 'name weight height theme sound haptics', route: '/profile' },
  { title: 'Help & Privacy', keywords: 'guide support export delete', route: '/help' },
];

function AccountScreenGate({ name, children }: { name: string; children: React.ReactNode }) {
  const { authUser, sessionRestored, onboarding, profileLoaded, profileError, needsProfileSetup } = useJourney();
  const required = setupRoute(onboarding.phase, profileLoaded, profileError, needsProfileSetup, onboarding.draft.step);
  const destination = gatedScreen(name, sessionRestored, Boolean(authUser), required);
  if (destination === 'wait') return sessionRestored ? <OnboardingCheck /> : <LoadingScreen label="Restoring your session..." />;
  return destination === 'show' ? <>{children}</> : <Redirect href={destination as never} />;
}

function screenLayout({ route, children }: { route: { name: string }; children: React.ReactNode }) {
  return <AccountScreenGate name={route.name}>{children}</AccountScreenGate>;
}

function SessionNavigation() {
  const { sessionRestored, authUser } = useJourney();
  if (!sessionRestored) return <LoadingScreen label="Restoring your session..." />;
  return <RewardsProvider><VoiceReplyProvider key={authUser?.id}><PersistentAppChrome /></VoiceReplyProvider></RewardsProvider>;
}

function PersistentAppChrome() {
  const voice = useVoiceReply();
  const router = useRouter();
  const pathname = usePathname() || '/';
  const isCoachChat = pathname === '/coach';
  const [webKeyboardInset, setWebKeyboardInset] = useState(0);
  useEffect(() => {
    if (!isCoachChat || Platform.OS !== 'web') return;
    const viewport = window.visualViewport;
    if (!viewport) return;
    // Mobile browsers can resize only the visual viewport, leaving the app behind the keyboard.
    const update = () => setWebKeyboardInset(viewport.scale === 1
      ? Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop)
      : 0);
    update();
    viewport.addEventListener('resize', update);
    viewport.addEventListener('scroll', update);
    return () => {
      viewport.removeEventListener('resize', update);
      viewport.removeEventListener('scroll', update);
    };
  }, [isCoachChat]);
  const { palette, mode, toggleMode, hapticsEnabled, reduceMotion } = useTheme();
  const {
    authUser,
    logout,
    addWaterMl,
    profilePhotoUri,
    profileLoaded,
    profileError,
    onboarding,
    needsProfileSetup,
    appLanguage,
    setAppLanguage,
  } = useJourney();
  const { streakDays, restDayActive, reloadQuests, showToast, toastMsg, clearToast } =
    useRewards();
  const { t, font, isIndic } = useT();

  const prevStreakRef = useRef(streakDays);
  const streakScale = useSharedValue(1);
  const fabScale = useSharedValue(1);

  useEffect(() => {
    const increased = streakDays > prevStreakRef.current;
    prevStreakRef.current = streakDays;
    if (!increased) return;
    triggerHaptic('success', hapticsEnabled);
    if (!reduceMotion) {
      streakScale.value = withSequence(
        withTiming(1.18, { duration: 120, easing: Easing.out(Easing.quad) }),
        withTiming(1, { duration: 180, easing: Easing.out(Easing.cubic) }),
      );
    }
  }, [streakDays, hapticsEnabled, reduceMotion, streakScale]);

  const streakAnimStyle = useAnimatedStyle(() => ({
    transform: [{ scale: streakScale.value }],
  }));
  const fabAnimStyle = useAnimatedStyle(() => ({
    transform: [{ scale: fabScale.value }],
  }));

  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [langOpen, setLangOpen] = useState(false);

  const requiredRoute = authUser ? setupRoute(onboarding.phase, profileLoaded, profileError, needsProfileSetup, onboarding.draft.step) : null;
  const inApp = Boolean(authUser && !requiredRoute);
  const isAuthScreen = !inApp ||
    pathname === '/' ||
    pathname === '/index' ||
    pathname === '/verify-code' ||
    pathname === '/setup-profile';
  const hideFab = isAuthScreen || pathname === '/voicecoach' || pathname === '/coach';

  const activeTab = activeTabForPath(pathname);
  const tiles = SUB_TILES[activeTab];
  const scrollTiles = tiles.length > 4;

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return SEARCH_ITEMS.slice(0, 6);
    return SEARCH_ITEMS.filter(
      (i) => i.title.toLowerCase().includes(q) || i.keywords.toLowerCase().includes(q),
    ).slice(0, 6);
  }, [searchQuery]);

  const confirmSignOut = () => {
    if (Platform.OS === 'web') {
      logout().then(() => router.replace('/'));
      return;
    }
    Alert.alert('Sign out?', 'This clears your local session and cached data.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign out',
        style: 'destructive',
        onPress: async () => {
          await logout();
          router.replace('/');
        },
      },
    ]);
  };

  const navTheme = useMemo(
    () => ({
      ...(mode === 'day' ? DefaultTheme : DarkTheme),
      colors: {
        ...(mode === 'day' ? DefaultTheme.colors : DarkTheme.colors),
        background: 'transparent',
        card: 'transparent',
      },
    }),
    [mode],
  );

  return (
    <NavThemeProvider value={navTheme}>
    <KeyboardAvoidingView
      behavior={isCoachChat && Platform.OS !== 'web' ? 'padding' : undefined}
      style={[styles.rootBg, { backgroundColor: palette.canvas, marginBottom: isCoachChat ? webKeyboardInset : 0 }]}>
      <AmbientBlobs />
      <SafeAreaView
        style={[styles.safe, { backgroundColor: 'transparent' }]}
        edges={['top', 'bottom']}>
        <StatusBar barStyle={mode === 'day' ? 'dark-content' : 'light-content'} />

        {/* Retro status-bar persistent Header */}
        {!isAuthScreen ? (
          <>
            <View
              style={[
                styles.headerChrome,
                {
                  backgroundColor: mode === 'day' ? '#EAF6FF' : '#0B1030',
                  borderBottomWidth: 2,
                  borderBottomColor: mode === 'day' ? '#111827' : '#050814',
                },
              ]}>
              <View style={styles.header}>
                {/* Left: 44px square avatar -> Profile */}
                <Pressable
                  onPress={() => {
                    if (pathname !== '/profile') router.navigate('/profile' as never);
                  }}
                  onLongPress={confirmSignOut}
                  accessibilityRole="button"
                  accessibilityLabel={t('header.profile')}
                  style={({ pressed }) => [
                    styles.avatarBtn,
                    {
                      backgroundColor: '#2E9BFF',
                      borderColor: mode === 'day' ? '#111827' : '#050814',
                    },
                    pressed && styles.pressed,
                  ]}>
                  {profilePhotoUri ? (
                    <Image
                      source={{ uri: profilePhotoUri }}
                      style={styles.avatarImg}
                      contentFit="cover"
                    />
                  ) : (
                    <Text style={[styles.avatarText, { color: '#111827' }]}>
                      {(authUser?.displayName?.trim() || authUser?.email?.trim() || 'A')
                        .charAt(0)
                        .toUpperCase()}
                    </Text>
                  )}
                </Pressable>

                {/* Middle: greeting + yellow streak chip */}
                <View style={styles.headerMid}>
                  <Text
                    style={[
                      styles.greeting,
                      {
                        color: mode === 'day' ? '#111827' : '#FFFFFF',
                        fontFamily: isIndic ? font('bold') : PixelFonts.displayBold,
                      },
                    ]}
                    numberOfLines={1}
                    ellipsizeMode="tail">
                    {authUser?.displayName
                      ? `${t('header.hi')}, ${authUser.displayName}`
                      : t('app.name')}
                  </Text>
                  <Animated.View
                    style={[
                      styles.streakChip,
                      {
                        backgroundColor: '#FFD12E',
                        borderColor: mode === 'day' ? '#111827' : '#050814',
                      },
                      streakAnimStyle,
                    ]}>
                    <PixelIcon
                      name={restDayActive ? 'sleep' : 'streak'}
                      size={12}
                      color="#111827"
                    />
                    <Text
                      style={[
                        styles.streakText,
                        {
                          color: '#111827',
                          fontFamily: font('bold'),
                        },
                      ]}
                      numberOfLines={1}>
                      {restDayActive
                        ? t('header.restDaySafe')
                        : `${streakDays}d ${t('header.streakSuffix')}`}
                    </Text>
                  </Animated.View>
                </View>

                {/* Right: 40px square globe, search, theme buttons with 3px hard shadow */}
                <View style={styles.headerRight}>
                  <HeaderSquareButton
                    icon="globe"
                    isDay={mode === 'day'}
                    iconColor="#111827"
                    accessibilityLabel={t('header.language')}
                    onPress={() => setLangOpen(true)}
                  />
                  <HeaderSquareButton
                    icon="search"
                    isDay={mode === 'day'}
                    iconColor="#111827"
                    accessibilityLabel={t('header.search')}
                    onPress={() => setSearchOpen(true)}
                  />
                  <HeaderSquareButton
                    icon={mode === 'night' ? 'sun' : 'moon'}
                    isDay={mode === 'day'}
                    iconColor={mode === 'night' ? '#CA8A04' : '#5B3DF5'}
                    accessibilityLabel={t('header.theme')}
                    onPress={toggleMode}
                  />
                </View>
              </View>
            </View>

          {activeTab === 'coach' ? (
            <RetroCoachNav
              pathname={pathname}
              isDay={mode === 'day'}
              isIndic={isIndic}
              fontFamily={font('bold')}
              chatLabel={isIndic ? t('tiles.chat') : 'CHAT'}
              voiceLabel={isIndic ? t('tiles.voiceDeck') : 'VOICE'}
              onNavigate={(route) => {
                if (pathname !== route) router.navigate(route as never);
              }}
            />
          ) : (
            <RetroSubNav
              tiles={tiles}
              scrollTiles={scrollTiles}
              pathname={pathname}
              isDay={mode === 'day'}
              fontFamily={font('bold')}
              labelFor={(key) => t(key)}
              onNavigate={(route) => {
                if (pathname !== route) router.navigate(route as never);
              }}
            />
          )}
        </>
      ) : null}

      {/* Main Screen Area — instant switch, transparent over ambient blobs */}
      <View style={[styles.stackWrap, { backgroundColor: 'transparent' }]}>
        <Stack
          screenLayout={screenLayout}
          screenOptions={{
            headerShown: false,
            animation: 'none',
            contentStyle: { backgroundColor: 'transparent' },
          }}>
          <Stack.Screen name="index" />
          <Stack.Screen name="verify-code" />
          <Stack.Screen name="setup-profile" />
          <Stack.Screen name="home" />
          <Stack.Screen name="permissions" />
          <Stack.Screen name="explore" />
          <Stack.Screen name="push" />
          <Stack.Screen name="overload" />
          <Stack.Screen name="steps" />
          <Stack.Screen name="analytics" />
          <Stack.Screen name="voicelog" />
          <Stack.Screen name="foodsearch" />
          <Stack.Screen name="nutrition" />
          <Stack.Screen name="sleep" />
          <Stack.Screen name="hydration" />
          <Stack.Screen name="coach" />
          <Stack.Screen name="voicecoach" />
          <Stack.Screen name="help" />
          <Stack.Screen name="profile" />
          <Stack.Screen name="goal" />
          <Stack.Screen name="preferences" />
          <Stack.Screen name="targets" />
        </Stack>
      </View>

      {/* Solid, persistent FAB + thin pixel ground strip + 5-Tab Bar */}
      {!isAuthScreen ? (
        <>
          {!hideFab ? (
            <Animated.View style={[styles.fab, fabAnimStyle]}>
              <View
                pointerEvents="none"
                style={[
                  styles.fabShadow,
                  { backgroundColor: mode === 'day' ? '#111827' : '#04060F' },
                ]}
              />
              <Pressable
                onPress={() => {
                  triggerHaptic('light', hapticsEnabled);
                  setQuickAddOpen(true);
                }}
                onPressIn={() => {
                  if (!reduceMotion) {
                    fabScale.set(withTiming(0.95, { duration: 90 }));
                  }
                }}
                onPressOut={() => {
                  if (!reduceMotion) {
                    fabScale.set(withTiming(1, { duration: 140 }));
                  }
                }}
                accessibilityRole="button"
                accessibilityLabel="Quick add log"
                style={[
                  styles.fabInner,
                  {
                    backgroundColor: '#FFD12E',
                    borderColor: mode === 'day' ? '#111827' : '#050814',
                  },
                ]}>
                <Text style={[styles.fabText, { color: '#111827' }]}>+</Text>
              </Pressable>
            </Animated.View>
          ) : null}

          {pathname !== '/coach' ? (
            <GlobalPixelGround isDay={mode === 'day'} />
          ) : null}

          <PixelTabBar
            activeTab={activeTab}
            isIndic={isIndic}
            fontFamily={font('bold')}
            onNavigate={(tab) => {
              const routeMap: Record<TabKey, string> = {
                train: '/home',
                food: '/nutrition',
                coach: voice.isSpeaking || voice.thinking ? '/voicecoach' : '/coach',
                recover: '/sleep',
                me: '/profile',
              };
              const target = routeMap[tab];
              if (pathname !== target) router.navigate(target as never);
            }}
            labels={{
              train: t('tabs.train'),
              food: t('tabs.food'),
              coach: t('tabs.coach'),
              recover: t('tabs.recover'),
              me: t('tabs.me'),
            }}
          />
        </>
      ) : null}

      {/* Search Modal */}
      <Modal
        visible={searchOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setSearchOpen(false)}>
        <Pressable
          style={[styles.modalBackdrop, { backgroundColor: palette.scrim }]}
          onPress={() => setSearchOpen(false)}>
          <Pressable onPress={() => {}} style={styles.modalCardWrap}>
            <GlassSurface
              radius={Radii.card}
              blurPx={24}
              intensity={38}
              borderColor={palette.borderStrong}
              contentStyle={styles.modalCard}>
              <Text style={[styles.modalTitle, { color: palette.text, fontFamily: font('bold') }]}>
                {t('search.title')}
              </Text>
              <TextInput
                style={[
                  styles.modalInput,
                  {
                    backgroundColor: palette.cardSoft,
                    borderColor: palette.border,
                    color: palette.text,
                    fontFamily: font('semi'),
                  },
                ]}
                value={searchQuery}
                onChangeText={setSearchQuery}
                placeholder={t('search.placeholder')}
                placeholderTextColor={palette.subtle}
                autoFocus
              />
              {searchResults.map((item) => (
                <Pressable
                  key={item.route}
                  onPress={() => {
                    setSearchOpen(false);
                    setSearchQuery('');
                    router.navigate(item.route as never);
                  }}
                  style={[styles.modalRow, { borderTopColor: palette.border }]}>
                  <Text style={[styles.modalRowText, { color: palette.text }]}>
                    {item.title}
                  </Text>
                  <Text style={[styles.modalArrow, { color: palette.muted }]}>›</Text>
                </Pressable>
              ))}
            </GlassSurface>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Header Language Picker Modal */}
      <Modal
        visible={langOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setLangOpen(false)}>
        <Pressable
          style={[styles.modalBackdrop, { backgroundColor: palette.scrim }]}
          onPress={() => setLangOpen(false)}>
          <Pressable onPress={() => {}} style={styles.modalCardWrap}>
            <GlassSurface
              radius={Radii.card}
              blurPx={24}
              intensity={38}
              borderColor={palette.borderStrong}
              contentStyle={styles.modalCard}>
              <Text style={[styles.modalTitle, { color: palette.text, fontFamily: font('bold') }]}>
                {t('profile.language')}
              </Text>
              <ScrollView style={{ maxHeight: 360 }} showsVerticalScrollIndicator={false}>
                {SARVAM_LANGUAGES.map((l, idx) => {
                  const active = appLanguage === l.code;
                  return (
                    <Pressable
                      key={l.code}
                      onPress={() => {
                        setAppLanguage(l.code);
                        setLangOpen(false);
                      }}
                      accessibilityRole="button"
                      accessibilityState={{ selected: active }}
                      style={[
                        styles.modalRow,
                        idx === 0 && { borderTopWidth: 0 },
                        { borderTopColor: palette.border },
                      ]}>
                      <Text
                        style={[
                          styles.modalRowText,
                          { color: active ? palette.accent : palette.text },
                        ]}>
                        {l.short} · {l.label}
                      </Text>
                      {active ? (
                        <Text style={{ color: palette.accent, fontWeight: '700' }}>✓</Text>
                      ) : null}
                    </Pressable>
                  );
                })}
              </ScrollView>
            </GlassSurface>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Quick Add Sheet */}
      <Modal
        visible={quickAddOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setQuickAddOpen(false)}>
        <Pressable
          style={[styles.sheetBackdrop, { backgroundColor: palette.scrim }]}
          onPress={() => setQuickAddOpen(false)}>
          <Pressable onPress={() => {}} style={styles.sheetCardWrap}>
            <View
              style={[
                styles.retroSheetFrame,
                {
                  backgroundColor: mode === 'day' ? '#EAF6FF' : '#0B1030',
                  borderColor: mode === 'day' ? '#111827' : '#050814',
                },
              ]}>
              <GlobalPixelGround isDay={mode === 'day'} />
              <View style={styles.sheetCard}>
                <View style={styles.retroSheetHeader}>
                  <View style={styles.retroSheetTitleRow}>
                    <PixelIcon name="xp" size={16} color="#FFD12E" />
                    <Text
                      style={[
                        styles.retroSheetTitle,
                        {
                          color: mode === 'day' ? '#111827' : '#FFFFFF',
                          fontFamily: isIndic ? font('bold') : PixelFonts.pixel,
                          fontSize: isIndic ? 16 : 12,
                        },
                      ]}>
                      {isIndic ? t('quick.title') : 'QUICK ADD'}
                    </Text>
                  </View>
                  <Pressable
                    onPress={() => setQuickAddOpen(false)}
                    accessibilityRole="button"
                    accessibilityLabel={t('common.close')}
                    style={[
                      styles.retroCloseBtn,
                      { borderColor: mode === 'day' ? '#111827' : '#050814' },
                    ]}>
                    <Text style={styles.retroCloseText}>×</Text>
                  </Pressable>
                </View>

                <View style={styles.sheetGrid}>
                  <QuickAddTile
                    label={t('quick.logSet')}
                    icon="workout"
                    bg="#E52521"
                    fg="#FFFFFF"
                    isDay={mode === 'day'}
                    fontFamily={font('bold')}
                    isIndic={isIndic}
                    onPress={() => {
                      setQuickAddOpen(false);
                      router.navigate('/push' as never);
                    }}
                  />
                  <QuickAddTile
                    label={t('quick.logMeal')}
                    icon="calories"
                    bg="#FFD12E"
                    fg="#111827"
                    isDay={mode === 'day'}
                    fontFamily={font('bold')}
                    isIndic={isIndic}
                    onPress={() => {
                      setQuickAddOpen(false);
                      router.navigate('/foodsearch' as never);
                    }}
                  />
                  <QuickAddTile
                    label={t('quick.addWater')}
                    icon="water"
                    bg="#2E9BFF"
                    fg="#111827"
                    isDay={mode === 'day'}
                    fontFamily={font('bold')}
                    isIndic={isIndic}
                    onPress={async () => {
                      if (!(await addWaterMl(250, true))) {
                        setQuickAddOpen(false);
                        router.navigate('/hydration');
                        return;
                      }
                      showToast('+10 XP · +5 coins · Water logged');
                      reloadQuests();
                      setQuickAddOpen(false);
                    }}
                  />
                  <QuickAddTile
                    label={t('quick.logSleep')}
                    icon="sleep"
                    bg="#35C759"
                    fg="#111827"
                    isDay={mode === 'day'}
                    fontFamily={font('bold')}
                    isIndic={isIndic}
                    onPress={() => {
                      setQuickAddOpen(false);
                      router.navigate('/sleep' as never);
                    }}
                  />
                </View>
              </View>
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      <Toast message={toastMsg} onHide={clearToast} />
      </SafeAreaView>
    </KeyboardAvoidingView>
    </NavThemeProvider>
  );
}

function HeaderSquareButton({
  icon,
  isDay,
  iconColor,
  accessibilityLabel,
  onPress,
}: {
  icon: AppIconName;
  isDay: boolean;
  iconColor: string;
  accessibilityLabel: string;
  onPress: () => void;
}) {
  const [down, setDown] = useState(false);
  const border = isDay ? '#111827' : '#050814';
  const shadow = isDay ? '#111827' : '#04060F';
  return (
    <Pressable
      onPress={onPress}
      onPressIn={() => setDown(true)}
      onPressOut={() => setDown(false)}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={styles.hdrBtnOuter}>
      <View
        pointerEvents="none"
        style={[styles.hdrBtnShadow, { backgroundColor: shadow }]}
      />
      <View
        style={[
          styles.hdrBtnFace,
          {
            backgroundColor: '#FFFFFF',
            borderColor: border,
            transform: [{ translateX: down ? 2 : 0 }, { translateY: down ? 2 : 0 }],
          },
        ]}>
        <AppIcon name={icon} size={18} color={iconColor} />
      </View>
    </Pressable>
  );
}

function QuickAddTile({
  label,
  icon,
  bg,
  fg,
  isDay,
  fontFamily,
  isIndic,
  onPress,
}: {
  label: string;
  icon: 'workout' | 'calories' | 'water' | 'sleep';
  bg: string;
  fg: string;
  isDay: boolean;
  fontFamily?: string;
  isIndic?: boolean;
  onPress: () => void;
}) {
  const [down, setDown] = useState(false);
  const border = isDay ? '#111827' : '#050814';
  const shadow = isDay ? '#111827' : '#04060F';
  return (
    <Pressable
      onPress={onPress}
      onPressIn={() => setDown(true)}
      onPressOut={() => setDown(false)}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={styles.quickTileOuter}>
      <View
        pointerEvents="none"
        style={[styles.quickTileShadow, { backgroundColor: shadow }]}
      />
      <View
        style={[
          styles.quickTileFace,
          {
            backgroundColor: bg,
            borderColor: border,
            transform: [{ translateX: down ? 3 : 0 }, { translateY: down ? 3 : 0 }],
          },
        ]}>
        <PixelIcon name={icon} size={24} color={fg} />
        <Text
          style={[
            styles.quickTileText,
            {
              color: fg,
              fontFamily: isIndic ? fontFamily : PixelFonts.pixel,
              fontSize: isIndic ? 12 : 8.5,
            },
          ]}
          numberOfLines={2}>
          {label}
        </Text>
      </View>
    </Pressable>
  );
}

function RetroSubNav({
  tiles,
  scrollTiles,
  pathname,
  isDay,
  fontFamily,
  labelFor,
  onNavigate,
}: {
  tiles: TileDef[];
  scrollTiles: boolean;
  pathname: string;
  isDay: boolean;
  fontFamily: string;
  labelFor: (key: TranslationKey) => string;
  onNavigate: (route: string) => void;
}) {
  const [pressedRoute, setPressedRoute] = useState<string | null>(null);
  const border = isDay ? '#111827' : '#050814';
  const shadow = isDay ? '#111827' : '#04060F';

  const renderTile = (tile: TileDef) => {
    const isOn = pathname === tile.route;
    const down = pressedRoute === tile.route;
    const label = labelFor(tile.labelKey);
    return (
      <Pressable
        key={tile.route}
        onPress={() => onNavigate(tile.route)}
        onPressIn={() => setPressedRoute(tile.route)}
        onPressOut={() => setPressedRoute(null)}
        accessibilityRole="tab"
        accessibilityLabel={label}
        accessibilityState={{ selected: isOn }}
        style={[
          styles.retroSubOuter,
          scrollTiles ? styles.subTileFixed : styles.subTileFlex,
        ]}>
        <View
          pointerEvents="none"
          style={[styles.retroTileShadow, { backgroundColor: shadow }]}
        />
        <View
          style={[
            styles.retroSubFace,
            {
              backgroundColor: isOn ? '#FFD12E' : '#FFFFFF',
              borderColor: border,
              transform: [{ translateX: down ? 3 : 0 }, { translateY: down ? 3 : 0 }],
            },
          ]}>
          <AppIcon name={tile.icon} size={19} color="#111827" />
          <Text
            numberOfLines={2}
            style={[
              styles.subTileText,
              {
                color: '#111827',
                fontFamily,
              },
            ]}>
            {label}
          </Text>
        </View>
      </Pressable>
    );
  };

  return (
    <View style={styles.pillsWrap}>
      {scrollTiles ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.subTilesScroll}>
          {tiles.map(renderTile)}
        </ScrollView>
      ) : (
        <View style={styles.subTilesRow}>{tiles.map(renderTile)}</View>
      )}
    </View>
  );
}

function RetroCoachNav({
  pathname,
  isDay,
  isIndic,
  fontFamily,
  chatLabel,
  voiceLabel,
  onNavigate,
}: {
  pathname: string;
  isDay: boolean;
  isIndic: boolean;
  fontFamily?: string;
  chatLabel: string;
  voiceLabel: string;
  onNavigate: (route: string) => void;
}) {
  const [pressedKey, setPressedKey] = useState<'chat' | 'voice' | null>(null);
  const bg = isDay ? '#EAF6FF' : '#0B1030';
  const border = isDay ? '#111827' : '#050814';
  const shadow = isDay ? '#111827' : '#04060F';
  const isChat = pathname === '/coach';
  const isVoice = pathname === '/voicecoach';

  const items: { key: 'chat' | 'voice'; route: string; label: string; active: boolean }[] = [
    { key: 'chat', route: '/coach', label: chatLabel, active: isChat },
    { key: 'voice', route: '/voicecoach', label: voiceLabel, active: isVoice },
  ];

  return (
    <View style={[styles.retroNavWrap, { backgroundColor: bg }]}>
      {items.map((item) => {
        const down = pressedKey === item.key;
        return (
          <Pressable
            key={item.key}
            onPress={() => onNavigate(item.route)}
            onPressIn={() => setPressedKey(item.key)}
            onPressOut={() => setPressedKey(null)}
            accessibilityRole="tab"
            accessibilityLabel={item.label}
            accessibilityState={{ selected: item.active }}
            style={styles.retroTileOuter}>
            <View style={[styles.retroTileShadow, { backgroundColor: shadow }]} />
            <View
              style={[
                styles.retroTileFace,
                {
                  backgroundColor: item.active ? '#FFD12E' : '#FFFFFF',
                  borderColor: border,
                  transform: [{ translateX: down ? 3 : 0 }, { translateY: down ? 3 : 0 }],
                },
              ]}>
              <PixelIcon
                name={item.key === 'chat' ? 'bubble' : 'speaker'}
                size={19}
                color="#111827"
              />
              <Text
                numberOfLines={1}
                style={[
                  styles.retroTileText,
                  {
                    color: '#111827',
                    fontFamily: isIndic ? fontFamily : PixelFonts.pixel,
                    fontSize: isIndic ? 12 : 9,
                  },
                ]}>
                {item.label}
              </Text>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

function GlobalPixelGround({ isDay }: { isDay: boolean }) {
  const turf = isDay ? '#35C759' : '#2B8E4A';
  const turfDark = isDay ? '#249A43' : '#1D6B36';
  const soil = isDay ? '#8D5A36' : '#3B2C4A';
  const soilAlt = isDay ? '#734628' : '#2C1F38';
  const border = isDay ? '#111827' : '#050814';
  const cols = 18;
  return (
    <View
      pointerEvents="none"
      style={[styles.groundStripWrap, { borderTopColor: border }]}>
      <View style={styles.groundStripRow}>
        {Array.from({ length: cols }).map((_, i) => (
          <View
            key={`gt-${i}`}
            style={{ flex: 1, height: 5, backgroundColor: i % 3 === 0 ? turfDark : turf }}
          />
        ))}
      </View>
      <View style={styles.groundStripRow}>
        {Array.from({ length: cols }).map((_, i) => (
          <View
            key={`gs-${i}`}
            style={{ flex: 1, height: 6, backgroundColor: i % 2 === 0 ? soil : soilAlt }}
          />
        ))}
      </View>
    </View>
  );
}

const TAB_ORDER: { key: TabKey; icon: AppIconName }[] = [
  { key: 'train', icon: 'dumbbell' },
  { key: 'food', icon: 'food' },
  { key: 'coach', icon: 'sparkles' },
  { key: 'recover', icon: 'moon' },
  { key: 'me', icon: 'person' },
];

function PixelTabBar({
  activeTab,
  isIndic,
  fontFamily,
  labels,
  onNavigate,
}: {
  activeTab: TabKey;
  isIndic: boolean;
  fontFamily?: string;
  labels: Record<TabKey, string>;
  onNavigate: (tab: TabKey) => void;
}) {
  const { palette, hapticsEnabled, reduceMotion } = useTheme();
  const [innerWidth, setInnerWidth] = useState(0);
  const activeIdx = Math.max(
    0,
    TAB_ORDER.findIndex((item) => item.key === activeTab),
  );
  const slotWidth = innerWidth > 0 ? innerWidth / TAB_ORDER.length : 0;

  const slideX = useSharedValue(0);
  const stretchX = useSharedValue(1);
  const prevIdxRef = useRef(activeIdx);

  useEffect(() => {
    if (slotWidth <= 0) return;
    const targetX = activeIdx * slotWidth;
    if (reduceMotion) {
      slideX.set(targetX);
      stretchX.set(1);
      prevIdxRef.current = activeIdx;
      return;
    }
    const moved = prevIdxRef.current !== activeIdx;
    prevIdxRef.current = activeIdx;
    if (moved) {
      slideX.set(
        withSpring(targetX, {
          damping: 16,
          stiffness: 220,
          mass: 0.72,
        }),
      );
      stretchX.set(
        withSequence(
          withTiming(1.18, { duration: 100, easing: Easing.out(Easing.quad) }),
          withSpring(1, { damping: 14, stiffness: 280 }),
        ),
      );
    } else {
      slideX.set(targetX);
    }
  }, [activeIdx, slotWidth, reduceMotion, slideX, stretchX]);

  const indicatorStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: slideX.value }, { scaleX: stretchX.value }],
  }));

  return (
    <GlassSurface
      radius={4}
      edges="top"
      blurPx={20}
      intensity={32}
      borderColor={palette.borderStrong}
      style={styles.tabBarChrome}>
      <View
        style={styles.tabBar}
        onLayout={(e) => {
          const w = e.nativeEvent.layout.width - 12;
          if (w > 0 && Math.abs(w - innerWidth) > 0.5) setInnerWidth(w);
        }}>
        <View style={styles.tabTrackInner}>
          {slotWidth > 0 ? (
            <Animated.View
              pointerEvents="none"
              style={[
                styles.liquidIndicator,
                {
                  width: slotWidth,
                  backgroundColor: palette.accent,
                  borderColor: palette.glassHighlight,
                },
                indicatorStyle,
              ]}>
              <View
                style={[
                  styles.liquidHighlight,
                  { backgroundColor: palette.glassHighlight },
                ]}
              />
            </Animated.View>
          ) : null}

          {TAB_ORDER.map((item) => {
            const isOn = activeTab === item.key;
            const label = labels[item.key];
            return (
              <Pressable
                key={item.key}
                onPress={() => {
                  triggerHaptic('light', hapticsEnabled);
                  onNavigate(item.key);
                }}
                accessibilityRole="tab"
                accessibilityLabel={label}
                accessibilityState={{ selected: isOn }}
                style={({ pressed }) => [styles.tabItem, pressed && styles.pressed]}>
                <AppIcon
                  name={item.icon}
                  size={19}
                  color={isOn ? palette.onAccent : palette.textSecondary}
                />
                <Text
                  numberOfLines={1}
                  style={[
                    styles.tabLabel,
                    {
                      color: isOn ? palette.onAccent : palette.textSecondary,
                      fontFamily: isIndic ? fontFamily : PixelFonts.pixel,
                      fontSize: isIndic ? 10.5 : 7.5,
                    },
                  ]}>
                  {label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>
    </GlassSurface>
  );
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    PressStart2P_400Regular,
    Newsreader_500Medium,
    Newsreader_600SemiBold,
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    NotoSansDevanagari_400Regular,
    NotoSansDevanagari_600SemiBold,
    NotoSansTamil_400Regular,
    NotoSansTamil_600SemiBold,
    NotoSansTelugu_400Regular,
    NotoSansTelugu_600SemiBold,
    NotoSansKannada_400Regular,
    NotoSansKannada_600SemiBold,
    NotoSansBengali_400Regular,
    NotoSansBengali_600SemiBold,
    NotoSansGujarati_400Regular,
    NotoSansGujarati_600SemiBold,
    NotoSansMalayalam_400Regular,
    NotoSansMalayalam_600SemiBold,
    NotoSansGurmukhi_400Regular,
    NotoSansGurmukhi_600SemiBold,
    NotoSansOriya_400Regular,
    NotoSansOriya_600SemiBold,
  });

  useEffect(() => {
    if (fontsLoaded || fontError) {
      SplashScreen.hideAsync().catch(() => {});
    }
  }, [fontsLoaded, fontError]);

  useEffect(() => {
    // Safety fallback so splash never stalls if a font is slow or blocked.
    const t = setTimeout(() => {
      SplashScreen.hideAsync().catch(() => {});
    }, 1200);
    return () => clearTimeout(t);
  }, []);

  // Render immediately with system fallbacks; custom fonts swap in seamlessly.
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <PixelThemeProvider>
        <JourneyProvider>
          <SessionNavigation />
        </JourneyProvider>
      </PixelThemeProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  rootBg: {
    flex: 1,
  },
  safe: {
    flex: 1,
  },
  headerChrome: {
    maxWidth: 480,
    width: '100%',
    alignSelf: 'center',
  },
  header: {
    height: 64,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Space.md,
    gap: 10,
  },
  headerMid: {
    flex: 1,
    minWidth: 0,
    justifyContent: 'center',
    gap: 3,
  },
  greeting: {
    fontSize: 18,
    lineHeight: 22,
    fontFamily: PixelFonts.displayBold,
  },
  streakChip: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 4,
    borderWidth: 2,
    maxWidth: '100%',
  },
  streakText: {
    fontSize: 11,
    lineHeight: 14,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  hdrBtnOuter: {
    width: 40,
    height: 40,
    position: 'relative',
  },
  hdrBtnShadow: {
    position: 'absolute',
    top: 3,
    left: 3,
    width: 40,
    height: 40,
    borderRadius: 6,
  },
  hdrBtnFace: {
    width: 40,
    height: 40,
    borderRadius: 6,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarBtn: {
    width: 44,
    height: 44,
    borderRadius: 6,
    borderWidth: 3,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 18,
    fontFamily: PixelFonts.displayBold,
  },
  avatarImg: {
    width: '100%',
    height: '100%',
  },
  pillsWrap: {
    maxWidth: 480,
    width: '100%',
    alignSelf: 'center',
    paddingTop: Space.sm,
    paddingBottom: 6,
  },
  subTilesRow: {
    flexDirection: 'row',
    paddingHorizontal: Space.md,
    gap: 8,
  },
  subTilesScroll: {
    paddingHorizontal: Space.md,
    gap: 8,
  },
  retroSubOuter: {
    position: 'relative',
    paddingRight: 4,
    paddingBottom: 4,
  },
  retroSubFace: {
    minHeight: 64,
    borderRadius: 6,
    borderWidth: 3,
    paddingHorizontal: 4,
    paddingVertical: 8,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  subTileFlex: {
    flex: 1,
    flexBasis: 0,
  },
  subTileFixed: {
    width: 76,
  },
  retroNavWrap: {
    flexDirection: 'row',
    gap: 10,
    maxWidth: 480,
    width: '100%',
    alignSelf: 'center',
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 6,
  },
  retroTileOuter: {
    flex: 1,
    position: 'relative',
    paddingRight: 4,
    paddingBottom: 4,
  },
  retroTileShadow: {
    position: 'absolute',
    top: 4,
    left: 4,
    right: 0,
    bottom: 0,
    borderRadius: 6,
  },
  retroTileFace: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    minHeight: 44,
    borderWidth: 3,
    borderRadius: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  retroTileText: {
    fontSize: 9,
    letterSpacing: 0.5,
  },
  subTileText: {
    fontSize: 12,
    lineHeight: 14,
    textAlign: 'center',
    fontFamily: PixelFonts.bodyBold,
  },
  stackWrap: {
    flex: 1,
  },
  fab: {
    position: 'absolute',
    right: 18,
    bottom: 92,
    width: 52,
    height: 52,
    zIndex: 20,
  },
  fabShadow: {
    position: 'absolute',
    top: 4,
    left: 4,
    right: -4,
    bottom: -4,
    borderRadius: 6,
  },
  fabInner: {
    width: 52,
    height: 52,
    borderRadius: 6,
    borderWidth: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fabText: {
    fontSize: 28,
    lineHeight: 30,
    fontFamily: PixelFonts.displayBold,
  },
  groundStripWrap: {
    maxWidth: 480,
    width: '100%',
    alignSelf: 'center',
    borderTopWidth: 2,
  },
  groundStripRow: {
    flexDirection: 'row',
    width: '100%',
  },
  tabBarChrome: {
    maxWidth: 480,
    width: '100%',
    alignSelf: 'center',
  },
  tabBar: {
    paddingHorizontal: 6,
    paddingVertical: 6,
  },
  tabTrackInner: {
    flexDirection: 'row',
    alignItems: 'stretch',
    position: 'relative',
  },
  liquidIndicator: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    borderRadius: 4,
    borderWidth: 2,
    overflow: 'hidden',
  },
  liquidHighlight: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 2,
    opacity: 0.55,
  },
  tabItem: {
    flex: 1,
    minHeight: 50,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 6,
    paddingHorizontal: 2,
    zIndex: 2,
  },
  tabLabel: {
    fontSize: 7.5,
    letterSpacing: 0.2,
    textAlign: 'center',
  },
  modalBackdrop: {
    flex: 1,
    justifyContent: 'flex-start',
    alignItems: 'center',
    paddingTop: 72,
    paddingHorizontal: Space.md,
  },
  modalCardWrap: {
    width: '100%',
    maxWidth: 440,
  },
  modalCard: {
    padding: Space.md,
    gap: Space.sm,
  },
  modalTitle: {
    fontSize: 18,
    fontFamily: PixelFonts.displayBold,
  },
  modalInput: {
    minHeight: 44,
    borderRadius: Radii.md,
    borderWidth: 2,
    paddingHorizontal: 12,
    fontSize: 14,
    fontFamily: PixelFonts.bodySemi,
  },
  modalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    minHeight: 44,
    borderTopWidth: 1.5,
    paddingVertical: 10,
  },
  modalRowText: {
    fontSize: 14,
    fontFamily: PixelFonts.bodyBold,
  },
  modalArrow: {
    fontSize: 18,
  },
  sheetBackdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  sheetCardWrap: {
    width: '100%',
    maxWidth: 480,
  },
  retroSheetFrame: {
    borderTopWidth: 3,
    borderLeftWidth: 3,
    borderRightWidth: 3,
    borderTopLeftRadius: 8,
    borderTopRightRadius: 8,
    overflow: 'hidden',
  },
  retroSheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  retroSheetTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  retroSheetTitle: {
    fontSize: 12,
    letterSpacing: 0.6,
  },
  retroCloseBtn: {
    width: 34,
    height: 34,
    borderRadius: 4,
    borderWidth: 3,
    backgroundColor: '#E52521',
    alignItems: 'center',
    justifyContent: 'center',
  },
  retroCloseText: {
    color: '#FFFFFF',
    fontSize: 20,
    lineHeight: 22,
    fontWeight: '800',
  },
  sheetCard: {
    padding: Space.md,
    paddingBottom: Space.lg + 6,
    gap: Space.md,
  },
  sheetGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 12,
  },
  quickTileOuter: {
    width: '48%',
    position: 'relative',
    paddingRight: 4,
    paddingBottom: 4,
  },
  quickTileShadow: {
    position: 'absolute',
    top: 4,
    left: 4,
    right: 0,
    bottom: 0,
    borderRadius: 6,
  },
  quickTileFace: {
    minHeight: 82,
    borderRadius: 6,
    borderWidth: 3,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 8,
    paddingVertical: 12,
  },
  quickTileText: {
    fontSize: 8.5,
    lineHeight: 12,
    textAlign: 'center',
  },
  pressed: {
    opacity: 0.78,
  },
});
