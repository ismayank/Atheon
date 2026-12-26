import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Modal,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Stack, usePathname, useRouter } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useFonts } from 'expo-font';
import { PressStart2P_400Regular } from '@expo-google-fonts/press-start-2p';
import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
} from '@expo-google-fonts/inter';

import { AppIcon, AppIconName } from '@/components/app-icon';
import { BrandMark } from '@/components/brand-mark';
import { FocusPressable as Pressable } from '@/components/journey-motion';
import { Toast } from '@/components/pixel-ui';
import { PixelFonts, Radii, Space } from '@/constants/journey-theme';
import { JourneyProvider, useJourney } from '@/context/journey-context';
import { AccountProvider, useAccount } from '@/context/account-context';
import { RewardsProvider, useRewards } from '@/context/rewards-context';
import { PixelThemeProvider, useTheme } from '@/context/theme-context';

SplashScreen.preventAutoHideAsync();

type TabKey = 'train' | 'food' | 'coach' | 'recover' | 'me';

const SUB_PILLS: Record<TabKey, { label: string; route: string }[]> = {
  train: [
    { label: 'Home', route: '/home' },
    { label: 'Workout', route: '/push' },
    { label: 'Progress', route: '/overload' },
    { label: 'Analytics', route: '/analytics' },
  ],
  food: [
    { label: 'Today', route: '/nutrition' },
    { label: 'Voice Log', route: '/voicelog' },
    { label: 'Search', route: '/foodsearch' },
  ],
  coach: [
    { label: 'Chat', route: '/coach' },
    { label: 'Voice Orb', route: '/voicecoach' },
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
  { title: 'Training journal', keywords: 'home dashboard today quests xp level streak', route: '/home' },
  { title: 'Workout & plans', keywords: 'workout gym bench press sets plans', route: '/push' },
  { title: 'Workout progress', keywords: 'strength bench pr history overload', route: '/overload' },
  { title: 'Weekly Analytics', keywords: 'volume muscle split chart', route: '/analytics' },
  { title: 'Daily Nutrition', keywords: 'calories protein carbs fat meal', route: '/nutrition' },
  { title: 'Voice Food Log', keywords: 'mic audio saaras roti dal paneer', route: '/voicelog' },
  { title: 'Indian Food Search', keywords: 'search food custom recipe', route: '/foodsearch' },
  { title: 'Sleep & Recovery', keywords: 'readiness deep rem soreness', route: '/sleep' },
  { title: 'Step Tracking', keywords: 'steps walk activity health connect', route: '/steps' },
  { title: 'Hydration', keywords: 'water glasses ml goal', route: '/hydration' },
  { title: 'AI Coach Chat', keywords: 'sarvam llm diet plan ask', route: '/coach' },
  { title: 'Voice Coach Orb', keywords: 'bulbul hindi speech talk', route: '/voicecoach' },
  { title: 'Daily Targets', keywords: 'edit calories macro goal', route: '/targets' },
  { title: 'Goal Preset', keywords: 'bulking cutting maintenance', route: '/goal' },
  { title: 'Sensors & Permissions', keywords: 'microphone apple health connect', route: '/permissions' },
  { title: 'Profile & Settings', keywords: 'name weight height theme sound haptics', route: '/profile' },
  { title: 'Help & Privacy', keywords: 'guide support export delete', route: '/help' },
];

function PersistentAppChrome() {
  const router = useRouter();
  const pathname = usePathname() || '/';
  const { palette, mode, toggleMode, reduceMotion } = useTheme();
  const insets = useSafeAreaInsets();
  const { authUser, logout } = useJourney();
  const { snapshot } = useAccount();
  const { toastMsg, clearToast } =
    useRewards();

  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [quickAddOpen, setQuickAddOpen] = useState(false);

  const isAuthScreen = !snapshot?.completed || pathname === '/' || pathname === '/index';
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
      void logout();
      return;
    }
    Alert.alert('Sign out?', 'Your local session will be removed.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign out',
        style: 'destructive',
        onPress: async () => {
          await logout();
        },
      },
    ]);
  };

  return (
    <SafeAreaView
      style={[styles.safe, { backgroundColor: palette.canvas }]}
      edges={['top', 'bottom']}>
      <StatusBar barStyle={mode === 'day' ? 'dark-content' : 'light-content'} />

      {/* Solid, persistent Header (never remounts on tab/screen change) */}
      {!isAuthScreen ? (
        <>
          <View style={[styles.header, { borderBottomColor: palette.border }]}>
            <View style={styles.headerLeft}>
              <BrandMark variant="emblem" width={40} />
              <Text numberOfLines={1} style={[styles.greeting, { color: palette.text }]}>Atheon</Text>
            </View>

            <View style={styles.headerRight}>
              <Pressable
                onPress={() => setSearchOpen(true)}
                accessibilityRole="button"
                accessibilityLabel="Search modules"
                style={[
                  styles.iconBtn,
                  { backgroundColor: palette.card, borderColor: palette.border },
                ]}>
                <AppIcon name="search" size={18} color={palette.text} />
              </Pressable>

              <Pressable
                onPress={toggleMode}
                accessibilityRole="button"
                accessibilityLabel={`Switch to ${mode === 'night' ? 'day' : 'night'} theme`}
                style={[
                  styles.iconBtn,
                  { backgroundColor: palette.card, borderColor: palette.border },
                ]}>
                <AppIcon
                  name={mode === 'night' ? 'sun' : 'moon'}
                  size={18}
                  color={palette.coin}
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
                  { backgroundColor: palette.grassSoft, borderColor: palette.grass },
                ]}>
                <Text style={[styles.avatarText, { color: palette.grass }]}>
                  {(authUser?.displayName || authUser?.email || '').charAt(0).toUpperCase()}
                </Text>
              </Pressable>
            </View>
          </View>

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
                        backgroundColor: isOn ? palette.grassSoft : palette.canvas,
                        borderColor: isOn ? palette.grass : 'transparent',
                      },
                    ]}>
                    <Text
                      style={[
                        styles.subPillText,
                        { color: isOn ? palette.grass : palette.muted },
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

      {/* Main Screen Area — instant switch, zero flash, solid canvas */}
      <View style={[styles.stackWrap, { backgroundColor: palette.canvas }]}>
        <Stack
          screenOptions={{
            headerShown: false,
            animation: 'none',
            contentStyle: { backgroundColor: palette.canvas },
          }}>
          <Stack.Screen name="index" />
          <Stack.Protected guard={!authUser}><Stack.Screen name="verify-code" /></Stack.Protected>
          <Stack.Protected guard={!!authUser && !!snapshot?.completed}>
            <Stack.Screen name="home" />
          </Stack.Protected>
          <Stack.Protected guard={!!authUser}>
          <Stack.Screen name="permissions" />
          <Stack.Screen name="goal" />
          <Stack.Screen name="targets" />
          </Stack.Protected>
          <Stack.Protected guard={!!authUser && !!snapshot?.completed}>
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
          </Stack.Protected>
        </Stack>
      </View>

      {/* Solid, persistent FAB + 5-Tab Bar */}
      {!isAuthScreen ? (
        <>
          <View
            style={[
              styles.tabBar,
              { backgroundColor: palette.card, borderTopColor: palette.border },
            ]}>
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
            <Pressable
              onPress={() => setQuickAddOpen(true)}
              accessibilityRole="button"
              accessibilityLabel="Quick add log"
              style={({ pressed }) => [
                styles.quickAdd, { backgroundColor: palette.primary }, pressed && styles.pressed,
              ]}>
              <Text style={[styles.fabText, { color: palette.onPrimary }]}>+</Text>
            </Pressable>
          </View>
        </>
      ) : null}

      {/* Search Modal */}
      <Modal
        visible={searchOpen}
        transparent
        animationType={reduceMotion ? 'none' : 'fade'}
        onRequestClose={() => setSearchOpen(false)}>
        <KeyboardAvoidingView style={{flex:1}} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Pressable
          style={[styles.modalBackdrop, { backgroundColor: palette.scrim }]}
          onPress={() => setSearchOpen(false)}>
          <Pressable
            style={[
              styles.modalCard,
              { backgroundColor: palette.card, borderColor: palette.borderStrong },
            ]}
            onPress={() => {}}>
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
            <ScrollView keyboardShouldPersistTaps="handled">
            {searchResults.length === 0 && <Text style={{color:palette.muted}}>No matching screens.</Text>}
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
            </ScrollView>
          </Pressable>
        </Pressable>
        </KeyboardAvoidingView>
      </Modal>

      {/* Quick Add Sheet */}
      <Modal
        visible={quickAddOpen}
        transparent
        animationType={reduceMotion ? 'none' : 'slide'}
        onRequestClose={() => setQuickAddOpen(false)}>
        <Pressable
          style={[styles.sheetBackdrop, { backgroundColor: palette.scrim }]}
          onPress={() => setQuickAddOpen(false)}>
          <Pressable
            style={[
              styles.sheetCard,
              { backgroundColor: palette.card, borderColor: palette.borderStrong, paddingBottom: Math.max(insets.bottom,Space.lg) },
            ]}
            onPress={() => {}}>
            <View style={{width:36,height:4,borderRadius:2,alignSelf:'center',backgroundColor:palette.borderStrong}} />
            <Text accessibilityRole="header" style={[styles.modalTitle, { color: palette.text }]}>What are you logging?</Text>
            <View style={styles.sheetGrid}>
              <QuickAddTile
                label="Log Set"
                icon="dumbbell"
                color={palette.berry}
                onPress={() => {
                  setQuickAddOpen(false);
                  router.navigate('/push' as never);
                }}
              />
              <QuickAddTile
                label="Log Meal"
                icon="food"
                color={palette.coin}
                onPress={() => {
                  setQuickAddOpen(false);
                  router.navigate('/foodsearch' as never);
                }}
              />
              <QuickAddTile
                label="Log Water"
                icon="water"
                color={palette.sky}
                onPress={() => {
                  setQuickAddOpen(false);
                  router.navigate('/hydration');
                }}
              />
              <QuickAddTile
                label="Log Sleep"
                icon="moon"
                color={palette.dusk}
                onPress={() => {
                  setQuickAddOpen(false);
                  router.navigate('/sleep' as never);
                }}
              />
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      <Toast message={toastMsg} onHide={clearToast} />
    </SafeAreaView>
  );
}

function QuickAddTile({
  label,
  icon,
  color,
  onPress,
}: {
  label: string;
  icon: AppIconName;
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
        { backgroundColor: palette.cardSoft, borderColor: palette.border },
        pressed && styles.pressed,
      ]}>
      <AppIcon name={icon} color={color} />
      <Text style={[styles.quickTileText, { color: palette.text }]}>{label}</Text>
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
          active && { backgroundColor: palette.grassSoft, borderColor: palette.grass },
        ]}>
        <AppIcon
          name={icon}
          size={center ? 22 : 18}
          color={active ? palette.grass : palette.muted}
        />
      </View>
      <Text style={[styles.tabLabel, { color: active ? palette.grass : palette.muted }]}>
        {label}
      </Text>
    </Pressable>
  );
}

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    PressStart2P_400Regular,
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
  });

  useEffect(() => {
    if (fontsLoaded) {
      SplashScreen.hideAsync().catch(() => {});
    }
  }, [fontsLoaded]);

  if (!fontsLoaded) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <PixelThemeProvider>
        <AccountProvider><AccountJourney /></AccountProvider>
      </PixelThemeProvider>
    </GestureHandlerRootView>
  );
}

function AccountJourney() {
  const { session } = useAccount();
  return <RewardsProvider key={session?.user.id ?? 'signed-out'} userId={session?.user.id}>
    <JourneyProvider><PersistentAppChrome /></JourneyProvider>
  </RewardsProvider>;
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Space.md,
    paddingVertical: Space.sm,
    borderBottomWidth: 1,
    maxWidth: 640,
    width: '100%',
    alignSelf: 'center',
  },
  headerLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.sm,
  },
  greeting: {
    flexShrink: 1,
    fontSize: 20,
    fontFamily: PixelFonts.displayBold,
  },
  streakText: {
    fontSize: 8,
    fontFamily: PixelFonts.pixel,
    marginTop: 2,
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
  pillsWrap: {
    maxWidth: 640,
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
    minHeight: 44,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: Radii.pill,
    borderWidth: 1,
    justifyContent: 'center',
  },
  subPillText: {
    fontSize: 12.5,
    fontFamily: PixelFonts.bodyBold,
  },
  stackWrap: {
    flex: 1,
  },
  quickAdd: {
    marginRight: 8,
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fabText: {
    fontSize: 28,
    lineHeight: 30,
    fontFamily: PixelFonts.displayBold,
  },
  tabBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingTop: Space.sm,
    paddingBottom: Space.sm,
    borderTopWidth: 1,
    maxWidth: 640,
    width: '100%',
    alignSelf: 'center',
  },
  tabItem: {
    flex: 1,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  tabIconWrap: {
    width: 46,
    height: 30,
    borderRadius: 12,
    borderWidth: 1,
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
  modalCard: {
    maxHeight: '90%',
    width: '100%',
    maxWidth: 440,
    borderRadius: Radii.card,
    borderWidth: 2,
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
  sheetCard: {
    width: '100%',
    maxWidth: 480,
    borderTopLeftRadius: Radii.card,
    borderTopRightRadius: Radii.card,
    borderWidth: 2,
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
    borderWidth: 1,
    flexDirection: 'row',
    gap: 8,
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
