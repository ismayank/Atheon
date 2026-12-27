import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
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
  withTiming,
} from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  DarkTheme,
  DefaultTheme,
  Stack,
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

import { AppIcon, AppIconName } from '@/components/app-icon';
import { BrandMark } from '@/components/brand-mark';
import { AmbientBlobs, GlassSurface } from '@/components/glass-surface';
import { triggerHaptic } from '@/components/motion-ui';
import { PixelIcon } from '@/components/pixel-icon';
import { Toast } from '@/components/pixel-ui';
import { PixelFonts, Radii, Space } from '@/constants/journey-theme';
import { JourneyProvider, useJourney } from '@/context/journey-context';
import { RewardsProvider, useRewards } from '@/context/rewards-context';
import { PixelThemeProvider, useTheme } from '@/context/theme-context';

SplashScreen.preventAutoHideAsync();

type TabKey = 'train' | 'food' | 'coach' | 'recover' | 'me';

const SUB_PILLS: Record<TabKey, { label: string; route: string }[]> = {
  train: [
    { label: 'Home', route: '/home' },
    { label: 'Workout', route: '/push' },
    { label: 'Overload', route: '/overload' },
    { label: 'Analytics', route: '/analytics' },
  ],
  food: [
    { label: 'Today', route: '/nutrition' },
    { label: 'Voice Log', route: '/voicelog' },
    { label: 'Search', route: '/foodsearch' },
  ],
  coach: [
    { label: 'Chat', route: '/coach' },
    { label: 'Voice Deck', route: '/voicecoach' },
  ],
  recover: [
    { label: 'Sleep', route: '/sleep' },
    { label: 'Steps', route: '/steps' },
    { label: 'Water', route: '/hydration' },
  ],
  me: [
    { label: 'Profile', route: '/profile' },
    { label: 'Goals', route: '/goal' },
    { label: 'Targets', route: '/targets' },
    { label: 'Sensors', route: '/permissions' },
    { label: 'Help', route: '/help' },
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

function PersistentAppChrome() {
  const router = useRouter();
  const pathname = usePathname() || '/';
  const { palette, mode, toggleMode, hapticsEnabled, reduceMotion } = useTheme();
  const { authUser, logout, addWaterMl, profilePhotoUri } = useJourney();
  const { streakDays, restDayActive, awardXP, completeQuest, toastMsg, clearToast } =
    useRewards();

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

  const isAuthScreen = pathname === '/' || pathname === '/index';
  const hideFab = isAuthScreen || pathname === '/voicecoach';
  const activeTab = activeTabForPath(pathname);
  const pills = SUB_PILLS[activeTab];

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
    <View style={[styles.rootBg, { backgroundColor: palette.canvas }]}>
      <AmbientBlobs />
      <SafeAreaView
        style={[styles.safe, { backgroundColor: 'transparent' }]}
        edges={['top', 'bottom']}>
        <StatusBar barStyle={mode === 'day' ? 'dark-content' : 'light-content'} />

        {/* Liquid-glass persistent Header */}
        {!isAuthScreen ? (
          <>
            <GlassSurface
              radius={0}
              edges="bottom"
              blurPx={20}
              intensity={32}
              style={styles.headerChrome}>
              <View style={styles.header}>
                <View style={styles.headerLeft}>
                  <BrandMark variant="emblem" width={40} />
                  <View>
                    <Text style={[styles.greeting, { color: palette.text }]}>
                      {authUser?.displayName ? `Hi, ${authUser.displayName}` : 'ATEHON'}
                    </Text>
                    <View style={styles.streakRow}>
                      <PixelIcon
                        name={restDayActive ? 'sleep' : 'streak'}
                        size={11}
                        color={restDayActive ? palette.metrics.sleep : palette.metrics.streak}
                      />
                      <Animated.Text
                        style={[
                          styles.streakText,
                          { color: palette.textSecondary },
                          streakAnimStyle,
                        ]}>
                        {restDayActive ? 'REST DAY SAFE' : `${streakDays}D STREAK`}
                      </Animated.Text>
                    </View>
                  </View>
                </View>

                <View style={styles.headerRight}>
                  <Pressable
                    onPress={() => setSearchOpen(true)}
                    accessibilityRole="button"
                    accessibilityLabel="Search modules"
                    style={[
                      styles.iconBtn,
                      { backgroundColor: palette.cardSoft, borderColor: palette.border },
                    ]}>
                    <AppIcon name="search" size={18} color={palette.text} />
                  </Pressable>

                  <Pressable
                    onPress={toggleMode}
                    accessibilityRole="button"
                    accessibilityLabel={`Switch to ${mode === 'night' ? 'day' : 'night'} theme`}
                    style={[
                      styles.iconBtn,
                      { backgroundColor: palette.cardSoft, borderColor: palette.border },
                    ]}>
                    <AppIcon
                      name={mode === 'night' ? 'sun' : 'moon'}
                      size={18}
                      color={mode === 'night' ? palette.metrics.streak : palette.metrics.sleep}
                    />
                  </Pressable>

                  <Pressable
                    onPress={() => {
                      if (pathname !== '/profile') router.navigate('/profile' as never);
                    }}
                    onLongPress={confirmSignOut}
                    accessibilityRole="button"
                    accessibilityLabel="Open profile"
                    style={[
                      styles.avatarBtn,
                      { backgroundColor: palette.cardSoft, borderColor: palette.borderStrong, overflow: 'hidden' },
                    ]}>
                    {profilePhotoUri ? (
                      <Image
                        source={{ uri: profilePhotoUri }}
                        style={styles.avatarImg}
                        contentFit="cover"
                      />
                    ) : (
                      <Text style={[styles.avatarText, { color: palette.textPrimary }]}>
                        {(authUser?.displayName ?? 'M').charAt(0).toUpperCase()}
                      </Text>
                    )}
                  </Pressable>
                </View>
              </View>
            </GlassSurface>

          <View style={styles.pillsWrap}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.subPills}>
              {pills.map((p) => {
                const isOn = pathname === p.route;
                return (
                  <Pressable
                    key={p.route}
                    onPress={() => {
                      if (!isOn) router.navigate(p.route as never);
                    }}
                    accessibilityRole="tab"
                    accessibilityState={{ selected: isOn }}
                    style={[
                      styles.subPill,
                      {
                        backgroundColor: isOn ? palette.accent : palette.card,
                        borderColor: isOn ? palette.accent : palette.border,
                      },
                    ]}>
                    <Text
                      style={[
                        styles.subPillText,
                        { color: isOn ? palette.onAccent : palette.textSecondary },
                      ]}>
                      {p.label}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        </>
      ) : null}

      {/* Main Screen Area — instant switch, transparent over ambient blobs */}
      <View style={[styles.stackWrap, { backgroundColor: 'transparent' }]}>
        <Stack
          screenOptions={{
            headerShown: false,
            animation: 'none',
            contentStyle: { backgroundColor: 'transparent' },
          }}>
          <Stack.Screen name="index" />
          <Stack.Screen name="home" />
          <Stack.Screen name="permissions" />
          <Stack.Screen name="goal" />
          <Stack.Screen name="targets" />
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
        </Stack>
      </View>

      {/* Solid, persistent FAB + 5-Tab Bar */}
      {!isAuthScreen ? (
        <>
          {!hideFab ? (
            <Animated.View style={[styles.fab, fabAnimStyle]}>
              <Pressable
                onPress={() => {
                  triggerHaptic('light', hapticsEnabled);
                  setQuickAddOpen(true);
                }}
                onPressIn={() => {
                  if (!reduceMotion) {
                    fabScale.set(withTiming(0.96, { duration: 90 }));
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
                  { backgroundColor: palette.accent, borderColor: palette.accent },
                ]}>
                <Text style={[styles.fabText, { color: palette.onAccent }]}>+</Text>
              </Pressable>
            </Animated.View>
          ) : null}

          <GlassSurface
            radius={0}
            edges="top"
            blurPx={20}
            intensity={32}
            style={styles.tabBarChrome}>
            <View style={styles.tabBar}>
              <TabButton
                label="Train"
                active={activeTab === 'train'}
                icon="dumbbell"
                onPress={() => {
                  if (pathname !== '/home') router.navigate('/home' as never);
                }}
              />
              <TabButton
                label="Food"
                active={activeTab === 'food'}
                icon="food"
                onPress={() => {
                  if (pathname !== '/nutrition') router.navigate('/nutrition' as never);
                }}
              />
              <TabButton
                label="Coach"
                active={activeTab === 'coach'}
                icon="sparkles"
                center
                onPress={() => {
                  if (pathname !== '/coach') router.navigate('/coach' as never);
                }}
              />
              <TabButton
                label="Recover"
                active={activeTab === 'recover'}
                icon="moon"
                onPress={() => {
                  if (pathname !== '/sleep') router.navigate('/sleep' as never);
                }}
              />
              <TabButton
                label="Me"
                active={activeTab === 'me'}
                icon="person"
                onPress={() => {
                  if (pathname !== '/profile') router.navigate('/profile' as never);
                }}
              />
            </View>
          </GlassSurface>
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
              <Text style={[styles.modalTitle, { color: palette.text }]}>Jump to...</Text>
              <TextInput
                style={[
                  styles.modalInput,
                  {
                    backgroundColor: palette.cardSoft,
                    borderColor: palette.border,
                    color: palette.text,
                  },
                ]}
                value={searchQuery}
                onChangeText={setSearchQuery}
                placeholder="Search workout, food, sleep, help..."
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
            <GlassSurface
              radius={Radii.card}
              blurPx={24}
              intensity={38}
              borderColor={palette.borderStrong}
              style={styles.sheetGlass}
              contentStyle={styles.sheetCard}>
              <Text style={[styles.modalTitle, { color: palette.text }]}>Quick Add</Text>
              <View style={styles.sheetGrid}>
                <QuickAddTile
                  label="Log Set"
                  color={palette.metrics.workout}
                  onPress={() => {
                    setQuickAddOpen(false);
                    router.navigate('/push' as never);
                  }}
                />
                <QuickAddTile
                  label="Log Meal"
                  color={palette.metrics.calories}
                  onPress={() => {
                    setQuickAddOpen(false);
                    router.navigate('/foodsearch' as never);
                  }}
                />
                <QuickAddTile
                  label="+250 ml Water"
                  color={palette.metrics.water}
                  onPress={() => {
                    addWaterMl(250);
                    completeQuest('log_water');
                    awardXP(10, 5, 'Water logged');
                    setQuickAddOpen(false);
                  }}
                />
                <QuickAddTile
                  label="Log Sleep"
                  color={palette.metrics.sleep}
                  onPress={() => {
                    setQuickAddOpen(false);
                    router.navigate('/sleep' as never);
                  }}
                />
              </View>
            </GlassSurface>
          </Pressable>
        </Pressable>
      </Modal>

      <Toast message={toastMsg} onHide={clearToast} />
      </SafeAreaView>
    </View>
    </NavThemeProvider>
  );
}

function QuickAddTile({
  label,
  color,
  onPress,
}: {
  label: string;
  color: string;
  onPress: () => void;
}) {
  const { palette } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.quickTile,
        { backgroundColor: palette.cardSoft, borderColor: color },
        pressed && styles.pressed,
      ]}>
      <Text style={[styles.quickTileText, { color: palette.textPrimary }]}>{label}</Text>
    </Pressable>
  );
}

function TabButton({
  label,
  active,
  icon,
  center = false,
  onPress,
}: {
  label: string;
  active: boolean;
  icon: AppIconName;
  center?: boolean;
  onPress: () => void;
}) {
  const { palette } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="tab"
      accessibilityState={{ selected: active }}
      style={({ pressed }) => [styles.tabItem, pressed && styles.pressed]}>
      <View
        style={[
          styles.tabIconWrap,
          center && [
            styles.tabIconCenter,
            { backgroundColor: palette.accent, borderColor: palette.accent },
          ],
          active &&
            !center && {
              backgroundColor: palette.card,
              borderColor: palette.accent,
            },
        ]}>
        <AppIcon
          name={icon}
          size={center ? 22 : 18}
          color={center ? palette.onAccent : active ? palette.accent : palette.textSecondary}
        />
      </View>
      <Text style={[styles.tabLabel, { color: active ? palette.accent : palette.textSecondary }]}>
        {label}
      </Text>
    </Pressable>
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
        <RewardsProvider>
          <JourneyProvider>
            <PersistentAppChrome />
          </JourneyProvider>
        </RewardsProvider>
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
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Space.md,
    paddingVertical: Space.sm,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.sm,
  },
  greeting: {
    fontSize: 16,
    fontFamily: PixelFonts.displayBold,
  },
  streakRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 2,
  },
  streakText: {
    fontSize: 8,
    fontFamily: PixelFonts.pixel,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.sm,
  },
  iconBtn: {
    width: 44,
    height: 44,
    borderRadius: Radii.pill,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarBtn: {
    width: 44,
    height: 44,
    borderRadius: Radii.pill,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 16,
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
    paddingBottom: 4,
  },
  subPills: {
    paddingHorizontal: Space.md,
    gap: Space.sm,
  },
  subPill: {
    minHeight: 36,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: Radii.pill,
    borderWidth: 2,
    justifyContent: 'center',
  },
  subPillText: {
    fontSize: 12.5,
    fontFamily: PixelFonts.bodyBold,
  },
  stackWrap: {
    flex: 1,
  },
  fab: {
    position: 'absolute',
    right: 20,
    bottom: 84,
    width: 52,
    height: 52,
    zIndex: 20,
  },
  fabInner: {
    width: 52,
    height: 52,
    borderRadius: 26,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fabText: {
    fontSize: 28,
    lineHeight: 30,
    fontFamily: PixelFonts.displayBold,
  },
  tabBarChrome: {
    maxWidth: 480,
    width: '100%',
    alignSelf: 'center',
  },
  tabBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingTop: Space.sm,
    paddingBottom: Space.sm,
  },
  tabItem: {
    flex: 1,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  tabIconWrap: {
    width: 36,
    height: 30,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabIconCenter: {
    width: 48,
    height: 44,
    borderRadius: 22,
    marginTop: -16,
  },
  tabLabel: {
    fontSize: 10.5,
    fontFamily: PixelFonts.bodyBold,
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
  sheetGlass: {
    borderBottomLeftRadius: 0,
    borderBottomRightRadius: 0,
  },
  sheetCard: {
    padding: Space.md,
    paddingBottom: Space.lg,
    gap: Space.md,
  },
  sheetGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Space.sm,
  },
  quickTile: {
    width: '48%',
    minHeight: 54,
    borderRadius: Radii.card,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Space.sm,
  },
  quickTileText: {
    fontSize: 14,
    fontFamily: PixelFonts.displayBold,
  },
  pressed: {
    opacity: 0.78,
  },
});
