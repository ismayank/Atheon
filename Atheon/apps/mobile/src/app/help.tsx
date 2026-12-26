import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { AppIcon, AppIconName } from '@/components/app-icon';
import { JourneyShell } from '@/components/journey-shell';
import { BrandMark } from '@/components/brand-mark';
import { ScreenCard, ScreenLabel, ScreenSub, ScreenTitle } from '@/components/journey-ui';
import { PixelFonts, Radii, Space } from '@/constants/journey-theme';
import { useTheme } from '@/context/theme-context';

export default function HelpScreen() {
  const router = useRouter();
  const { palette } = useTheme();

  const links: { title: string; sub: string; route: string; color: string; icon: AppIconName }[] = [
    { title: 'Permissions & Sensors', sub: 'Microphone, Health Connect & Apple Health', route: '/permissions', color: palette.grass, icon: 'sliders' },
    { title: 'Goal Preset', sub: 'Bulking, Cutting, or Maintenance', route: '/goal', color: palette.sky, icon: 'target' },
    { title: 'Daily Targets', sub: 'Edit kcal, macros, steps & water', route: '/targets', color: palette.coin, icon: 'gauge' },
    { title: 'Voice Food Log', sub: 'Record meals with live waves', route: '/voicelog', color: palette.grass, icon: 'mic' },
    { title: 'Indian Food Search', sub: 'Browse & add custom foods', route: '/foodsearch', color: palette.coin, icon: 'search' },
    { title: 'Progressive Overload', sub: 'Track strength trends', route: '/overload', color: palette.berry, icon: 'trend' },
    { title: 'Weekly Analytics', sub: 'Volume, PRs & muscle split', route: '/analytics', color: palette.berry, icon: 'chart' },
    { title: 'Voice Coach Orb', sub: 'Talk to Pip in English or Hindi', route: '/voicecoach', color: palette.dusk, icon: 'wave' },
  ];

  return (
    <JourneyShell stepNumber="16">
      <View style={styles.topRow}>
        <BrandMark variant="emblem" width={44} />
        <View style={{ flex: 1 }}>
          <ScreenTitle>Help &amp; Privacy</ScreenTitle>
          <ScreenSub>Guides, privacy info, and all modules.</ScreenSub>
        </View>
      </View>

      <ScreenCard style={{ borderColor: palette.grass, backgroundColor: palette.grassSoft, gap: 6 }}>
        <ScreenLabel>Privacy &amp; Safety</ScreenLabel>
        <Text style={[styles.body, { color: palette.text }]}>
          Fitness logs are saved to your signed-in account on the API. Native session tokens use SecureStore. Coach and voice requests are processed by Sarvam via the backend; sharing your fitness summary is optional.
        </Text>
      </ScreenCard>

      <ScreenCard style={{ borderColor: palette.coin, backgroundColor: palette.coinSoft, gap: 6 }}>
        <ScreenLabel>Healthy Rewards Policy</ScreenLabel>
        <Text style={[styles.body, { color: palette.text }]}>
          ATEHON awards XP and coins for logging and consistency only — never for eating less, losing weight faster, or training through soreness. Rest days protect your streak.
        </Text>
      </ScreenCard>

      <ScreenLabel>All Modules</ScreenLabel>
      <View style={styles.list}>
        {links.map((item) => (
          <Pressable
            key={item.route}
            onPress={() => router.push(item.route as never)}
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.linkCard,
              { backgroundColor: palette.card, borderColor: palette.border },
              pressed && styles.pressed,
            ]}>
            <View style={[styles.iconBox, { backgroundColor: `${item.color}22` }]}>
              <AppIcon name={item.icon} size={18} color={item.color} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.linkTitle, { color: palette.text }]}>{item.title}</Text>
              <Text style={[styles.linkSub, { color: palette.muted }]}>{item.sub}</Text>
            </View>
            <Text style={[styles.chev, { color: palette.subtle }]}>›</Text>
          </Pressable>
        ))}
      </View>

      <ScreenSub center>
        ATEHON does not provide medical advice. Consult a qualified professional for health concerns.
      </ScreenSub>
    </JourneyShell>
  );
}

const styles = StyleSheet.create({
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.md,
  },
  body: {
    fontSize: 13.5,
    lineHeight: 20,
    fontFamily: PixelFonts.bodySemi,
  },
  list: {
    gap: Space.sm,
  },
  linkCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: Space.md,
    paddingVertical: 12,
    minHeight: 56,
    borderRadius: Radii.card,
    borderWidth: 2,
  },
  iconBox: {
    width: 38,
    height: 38,
    borderRadius: Radii.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  linkTitle: {
    fontSize: 14.5,
    fontFamily: PixelFonts.bodyBold,
  },
  linkSub: {
    fontSize: 12,
    fontFamily: PixelFonts.body,
    marginTop: 1,
  },
  chev: {
    fontSize: 22,
  },
  pressed: {
    opacity: 0.75,
  },
});
