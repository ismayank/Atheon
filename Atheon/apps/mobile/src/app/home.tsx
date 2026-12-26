import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';

import { JourneyShell } from '@/components/journey-shell';
import { PipMascot } from '@/components/pip-mascot';
import {
  CoinBadge,
  GameButton,
  QuestCard,
  XPBar,
} from '@/components/pixel-ui';
import { PixelFonts, Radii, Space } from '@/constants/journey-theme';
import { FitnessReport } from '@/components/fitness-report';
import { useAccount } from '@/context/account-context';
import { GOAL_PRESETS } from '@/data/mock-data';
import { useRewards } from '@/context/rewards-context';
import { useTheme } from '@/context/theme-context';

export default function QuestHomeScreen() {
  const router = useRouter();
  const { palette } = useTheme();
  const { snapshot } = useAccount();
  const {
    level,
    xpInLevel,
    xpForNextLevel,
    coins,
    quests,
    badges,
    restDayActive,
    completeQuest,
    toggleRestDay,
  } = useRewards();

  if (!snapshot?.goal || !snapshot.targets) return null;
  const targets = snapshot.targets;
  const allDone = quests.every((q) => q.done);
  const pipMood = restDayActive
    ? 'sleeping'
    : allDone
      ? 'cheering'
      : 'idle';

  return (
    <JourneyShell stepNumber="00">
      <FitnessReport />
      <GameButton label="Open workout" onPress={() => router.push('/push')} />
      <Text style={[styles.sectionTitle, { color: palette.text }]}>
        {GOAL_PRESETS[snapshot.goal].name} · {targets.kcal.toLocaleString('en-IN')} kcal/day
      </Text>
      <GameButton tone="neutral" label="Edit preferences and targets" onPress={() => router.push('/goal')} />
      {/* Level, Coins & Pip hero card */}
      <View
        style={[
          styles.heroCard,
          { backgroundColor: palette.card, borderColor: palette.border },
        ]}>
        <View style={styles.heroTop}>
          <PipMascot mood={pipMood} size={64} />
          <View style={styles.heroRight}>
            <View style={styles.heroBadgeRow}>
              <Text style={[styles.heroTitle, { color: palette.text }]}>Today&apos;s Quest</Text>
              <CoinBadge coins={coins} />
            </View>
            <XPBar level={level} current={xpInLevel} max={xpForNextLevel} />
          </View>
        </View>
      </View>

      {/* Today's 3 Quests (rewarding logging & consistency only) */}
      <Text style={[styles.sectionTitle, { color: palette.text }]}>Daily Quests</Text>
      <View style={styles.questList}>
        {quests.map((q) => (
          <QuestCard
            key={q.id}
            title={q.title}
            xp={q.xp}
            coins={q.coins}
            done={q.done}
            onPress={() => completeQuest(q.kind)}
          />
        ))}
      </View>

      {/* Rest day toggle protecting streaks */}
      <GameButton
        label={restDayActive ? 'End Rest Day (Streak Safe)' : 'Take a Rest Day (Keeps Streak)'}
        tone={restDayActive ? 'dusk' : 'neutral'}
        onPress={toggleRestDay}
      />

      {/* Weekly Badges */}
      <Text style={[styles.sectionTitle, { color: palette.text }]}>Badges</Text>
      <View style={styles.badgeRow}>
        {badges.map((b) => (
          <View
            key={b.id}
            style={[
              styles.badgePill,
              {
                backgroundColor: b.unlocked ? palette.coinSoft : palette.cardSoft,
                borderColor: b.unlocked ? palette.coin : palette.border,
              },
            ]}>
            <Text
              style={[
                styles.badgeText,
                { color: b.unlocked ? palette.coin : palette.subtle },
              ]}>
              {b.label}
            </Text>
          </View>
        ))}
      </View>
    </JourneyShell>
  );
}

const styles = StyleSheet.create({
  heroCard: {
    borderRadius: Radii.card,
    borderWidth: 2,
    padding: Space.md,
  },
  heroTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.md,
  },
  heroRight: {
    flex: 1,
    gap: Space.sm,
  },
  heroBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Space.sm,
  },
  heroTitle: {
    fontSize: 20,
    fontFamily: PixelFonts.displayBold,
  },
  ringRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.md,
  },
  tileCol: {
    flex: 1,
    gap: Space.sm,
  },
  tileRow: {
    flexDirection: 'row',
    gap: Space.sm,
  },
  sectionTitle: {
    fontSize: 18,
    fontFamily: PixelFonts.displayBold,
    marginTop: Space.xs,
  },
  questList: {
    gap: Space.sm,
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Space.sm,
  },
  badgePill: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: Radii.pill,
    borderWidth: 2,
  },
  badgeText: {
    fontSize: 8.5,
    fontFamily: PixelFonts.pixel,
  },
});
