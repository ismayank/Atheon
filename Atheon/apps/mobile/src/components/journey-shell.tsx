import React, { useMemo, useState } from 'react';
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
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { AppIcon, AppIconName } from '@/components/app-icon';
import { PipMascot } from '@/components/pip-mascot';
import { PixelFonts, Radii, Space } from '@/constants/journey-theme';
import { useJourney } from '@/context/journey-context';
import { useRewards } from '@/context/rewards-context';
import { useTheme } from '@/context/theme-context';

type TabKey = 'train' | 'food' | 'coach' | 'recover' | 'me';

const SUB_PILLS: Record<TabKey, { label: string; route: string; step: string }[]> = {
  train: [
    { label: 'Home', route: '/home', step: '00' },
    { label: 'Workout', route: '/push', step: '05' },
    { label: 'Overload', route: '/overload', step: '06' },
    { label: 'Analytics', route: '/analytics', step: '08' },
  ],
  food: [
    { label: 'Today', route: '/nutrition', step: '11' },
    { label: 'Voice Log', route: '/voicelog', step: '09' },
    { label: 'Search', route: '/foodsearch', step: '10' },
  ],
  coach: [
    { label: 'Chat', route: '/coach', step: '14' },
    { label: 'Voice Orb', route: '/voicecoach', step: '15' },
  ],
  recover: [
    { label: 'Sleep', route: '/sleep', step: '12' },
    { label: 'Steps', route: '/steps', step: '07' },
    { label: 'Water', route: '/hydration', step: '13' },
  ],
  me: [
    { label: 'Profile', route: '/profile', step: '17' },
    { label: 'Goals', route: '/goal', step: '03' },
    { label: 'Targets', route: '/targets', step: '04' },
    { label: 'Sensors', route: '/permissions', step: '02' },
    { label: 'Help', route: '/help', step: '16' },
  ],
};

function activeTabForStep(stepNumber: string): TabKey {
  if (['00', '05', '06', '08'].includes(stepNumber)) return 'train';
  if (['09', '10', '11'].includes(stepNumber)) return 'food';
  if (['14', '15'].includes(stepNumber)) return 'coach';
  if (['07', '12', '13'].includes(stepNumber)) return 'recover';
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
  { title: 'Voice Coach Orb', keywords: 'bulbul hindi speech talk', route: '/voicecoach' },
  { title: 'Daily Targets', keywords: 'edit calories macro goal', route: '/targets' },
  { title: 'Goal Preset', keywords: 'bulking cutting maintenance', route: '/goal' },
  { title: 'Sensors & Permissions', keywords: 'microphone apple health connect', route: '/permissions' },
  { title: 'Profile & Settings', keywords: 'name weight height theme sound haptics', route: '/profile' },
  { title: 'Help & Privacy', keywords: 'guide support export delete', route: '/help' },
];

export function JourneyShell({
  stepNumber,
  children,
}: {
  stepNumber: string;
  backgroundColor?: string;
  dark?: boolean;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const { palette, mode, toggleMode } = useTheme();
  const { authUser, logout, addWaterMl } = useJourney();
  const { streakDays, restDayActive, awardXP, completeQuest } = useRewards();

  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [quickAddOpen, setQuickAddOpen] = useState(false);

  const isAuthScreen = stepNumber === '01';
  const activeTab = activeTabForStep(stepNumber);
  const pills = SUB_PILLS[activeTab];

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return SEARCH_ITEMS.slice(0, 6);
    return SEARCH_ITEMS.filter(
      (i) => i.title.toLowerCase().includes(q) || i.keywords.toLowerCase().includes(q),
    ).slice(0, 6);
  }, [searchQuery]);

  if (isAuthScreen) {
    return (
      <SafeAreaView style={[styles.safe, { backgroundColor: palette.canvas }]} edges={['top', 'bottom']}>
        <StatusBar barStyle={mode === 'day' ? 'dark-content' : 'light-content'} />
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={[styles.content, { paddingTop: 28 }]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled">
          {children}
        </ScrollView>
      </SafeAreaView>
    );
  }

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

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: palette.canvas }]} edges={['top', 'bottom']}>
      <StatusBar barStyle={mode === 'day' ? 'dark-content' : 'light-content'} />

      {/* Compact Pixel Quest Header */}
      <View style={[styles.header, { borderBottomColor: palette.border }]}>
        <View style={styles.headerLeft}>
          <PipMascot mood={restDayActive ? 'sleeping' : 'idle'} size={34} />
          <View>
            <Text style={[styles.greeting, { color: palette.text }]}>
              {authUser?.displayName ? `Hi, ${authUser.displayName}` : 'ATEHON'}
            </Text>
            <Text style={[styles.streakText, { color: palette.coin }]}>
              {restDayActive ? 'REST DAY SAFE' : `${streakDays}D STREAK`}
            </Text>
          </View>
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
            onPress={() => router.push('/profile')}
            onLongPress={confirmSignOut}
            accessibilityRole="button"
            accessibilityLabel="Open profile"
            style={[
              styles.avatarBtn,
              { backgroundColor: palette.grassSoft, borderColor: palette.grass },
            ]}>
            <Text style={[styles.avatarText, { color: palette.grass }]}>
              {(authUser?.displayName ?? 'M').charAt(0).toUpperCase()}
            </Text>
          </Pressable>
        </View>
      </View>

      {/* Sub-section pills */}
      <View style={styles.pillsWrap}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.subPills}>
          {pills.map((p) => {
            const isOn = p.step === stepNumber;
            return (
              <Pressable
                key={p.route}
                onPress={() => router.replace(p.route as never)}
                accessibilityRole="tab"
                accessibilityState={{ selected: isOn }}
                style={[
                  styles.subPill,
                  {
                    backgroundColor: isOn ? palette.text : palette.card,
                    borderColor: isOn ? palette.text : palette.border,
                  },
                ]}>
                <Text
                  style={[
                    styles.subPillText,
                    { color: isOn ? palette.canvas : palette.muted },
                  ]}>
                  {p.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled">
        {children}
      </ScrollView>

      {/* Quick Add Floating Action Button */}
      <Pressable
        onPress={() => setQuickAddOpen(true)}
        accessibilityRole="button"
        accessibilityLabel="Quick add log"
        style={({ pressed }) => [
          styles.fab,
          {
            backgroundColor: palette.coin,
            borderColor: palette.text,
          },
          pressed && styles.pressed,
        ]}>
        <Text style={[styles.fabText, { color: palette.onAccent }]}>+</Text>
      </Pressable>

      {/* 5-Tab Bottom Bar */}
      <View
        style={[
          styles.tabBar,
          { backgroundColor: palette.card, borderTopColor: palette.border },
        ]}>
        <TabButton
          label="Train"
          active={activeTab === 'train'}
          color={palette.berry}
          icon="dumbbell"
          onPress={() => router.replace('/home' as never)}
        />
        <TabButton
          label="Food"
          active={activeTab === 'food'}
          color={palette.coin}
          icon="food"
          onPress={() => router.replace('/nutrition')}
        />
        <TabButton
          label="Coach"
          active={activeTab === 'coach'}
          color={palette.grass}
          icon="sparkles"
          center
          onPress={() => router.replace('/coach')}
        />
        <TabButton
          label="Recover"
          active={activeTab === 'recover'}
          color={palette.sky}
          icon="moon"
          onPress={() => router.replace('/sleep')}
        />
        <TabButton
          label="Me"
          active={activeTab === 'me'}
          color={palette.dusk}
          icon="person"
          onPress={() => router.replace('/profile')}
        />
      </View>

      {/* Search Modal */}
      <Modal
        visible={searchOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setSearchOpen(false)}>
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
            {searchResults.map((item) => (
              <Pressable
                key={item.route}
                onPress={() => {
                  setSearchOpen(false);
                  setSearchQuery('');
                  router.push(item.route as never);
                }}
                style={[styles.modalRow, { borderTopColor: palette.border }]}>
                <Text style={[styles.modalRowText, { color: palette.text }]}>{item.title}</Text>
                <Text style={[styles.modalArrow, { color: palette.muted }]}>›</Text>
              </Pressable>
            ))}
          </Pressable>
        </Pressable>
      </Modal>

      {/* Quick Add Sheet Modal */}
      <Modal
        visible={quickAddOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setQuickAddOpen(false)}>
        <Pressable
          style={[styles.sheetBackdrop, { backgroundColor: palette.scrim }]}
          onPress={() => setQuickAddOpen(false)}>
          <Pressable
            style={[
              styles.sheetCard,
              { backgroundColor: palette.card, borderColor: palette.borderStrong },
            ]}
            onPress={() => {}}>
            <Text style={[styles.modalTitle, { color: palette.text }]}>Quick Add</Text>
            <View style={styles.sheetGrid}>
              <QuickAddTile
                label="Log Set"
                color={palette.berry}
                onPress={() => {
                  setQuickAddOpen(false);
                  router.push('/push');
                }}
              />
              <QuickAddTile
                label="Log Meal"
                color={palette.coin}
                onPress={() => {
                  setQuickAddOpen(false);
                  router.push('/foodsearch');
                }}
              />
              <QuickAddTile
                label="+250 ml Water"
                color={palette.sky}
                onPress={() => {
                  addWaterMl(250);
                  completeQuest('log_water');
                  awardXP(10, 5, 'Water logged');
                  setQuickAddOpen(false);
                }}
              />
              <QuickAddTile
                label="Log Sleep"
                color={palette.dusk}
                onPress={() => {
                  setQuickAddOpen(false);
                  router.push('/sleep');
                }}
              />
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </SafeAreaView>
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
      <Text style={[styles.quickTileText, { color }]}>{label}</Text>
    </Pressable>
  );
}

function TabButton({
  label,
  active,
  color,
  icon,
  center = false,
  onPress,
}: {
  label: string;
  active: boolean;
  color: string;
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
            { backgroundColor: color, borderColor: palette.text },
          ],
          active && !center && { backgroundColor: `${color}22`, borderColor: color },
        ]}>
        <AppIcon
          name={icon}
          size={center ? 22 : 18}
          color={center ? palette.onAccent : active ? color : palette.muted}
        />
      </View>
      <Text
        style={[
          styles.tabLabel,
          { color: active ? color : palette.muted },
        ]}>
        {label}
      </Text>
    </Pressable>
  );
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
    borderBottomWidth: 2,
    maxWidth: 480,
    width: '100%',
    alignSelf: 'center',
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
    maxWidth: 480,
    width: '100%',
    alignSelf: 'center',
    paddingTop: Space.sm,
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
  scroll: {
    flex: 1,
  },
  content: {
    flexGrow: 1,
    paddingHorizontal: Space.md,
    paddingTop: Space.md,
    paddingBottom: 92,
    gap: Space.sm + 4,
    maxWidth: 480,
    width: '100%',
    alignSelf: 'center',
  },
  fab: {
    position: 'absolute',
    right: 20,
    bottom: 84,
    width: 52,
    height: 52,
    borderRadius: 26,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 20,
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
    borderTopWidth: 2,
    maxWidth: 480,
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
  modalCard: {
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
