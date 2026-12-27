import React, { useRef, useState } from 'react';
import { Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';

import { GlassSurface } from '@/components/glass-surface';
import { JourneyShell } from '@/components/journey-shell';
import { PixelLoader } from '@/components/motion-ui';
import { PixelIcon } from '@/components/pixel-icon';
import { PipMascot } from '@/components/pip-mascot';
import {
  CoinBadge,
  GameButton,
  QuestCard,
  ReadinessRing,
  StatTile,
  XPBar,
} from '@/components/pixel-ui';
import { PixelFonts, Radii, Space } from '@/constants/journey-theme';
import { useJourney } from '@/context/journey-context';
import { useRewards } from '@/context/rewards-context';
import { useTheme } from '@/context/theme-context';
import { sarvamAi, TodaysCallResult } from '@/services/sarvam-ai';

export default function QuestHomeScreen() {
  const router = useRouter();
  const { palette } = useTheme();
  const {
    readinessScore,
    nutritionTotals,
    targets,
    steps,
    waterL,
    sleepHours,
    soreness,
    appLanguage,
  } = useJourney();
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
    showToast,
  } = useRewards();

  const [callResult, setCallResult] = useState<TodaysCallResult | null>(null);
  const [callLoading, setCallLoading] = useState(false);
  const [callError, setCallError] = useState<string | null>(null);
  const [callSpeaking, setCallSpeaking] = useState(false);
  const inFlightRef = useRef(false);
  const lastCallAtRef = useRef(0);
  const lastSignatureRef = useRef('');

  const callSignature = JSON.stringify({
    sleepHours,
    steps,
    stepGoal: targets.stepGoal,
    waterL,
    waterGoalL: targets.waterGoalL,
    p: nutritionTotals.p,
    pTarget: targets.p,
    soreness,
    appLanguage,
  });

  const handleGetTodaysCall = async (fromPull = false) => {
    if (inFlightRef.current) return;
    const now = Date.now();
    const cooldownMs = fromPull ? 30_000 : 5_000;
    const unchanged =
      callResult !== null && lastSignatureRef.current === callSignature;
    if (unchanged && now - lastCallAtRef.current < cooldownMs) {
      if (fromPull) {
        showToast("Today's Call is already up to date");
      }
      return;
    }

    inFlightRef.current = true;
    setCallLoading(true);
    setCallError(null);
    try {
      const res = await sarvamAi.getTodaysCall({
        sleepHours,
        steps,
        stepGoal: targets.stepGoal,
        waterL,
        waterGoalL: targets.waterGoalL,
        proteinConsumed: nutritionTotals.p,
        proteinTarget: targets.p,
        soreness,
        language: appLanguage,
      });
      if (res.result) {
        setCallResult(res.result);
        lastCallAtRef.current = Date.now();
        lastSignatureRef.current = callSignature;
      } else if (res.error) {
        setCallError(res.error);
      }
    } finally {
      inFlightRef.current = false;
      setCallLoading(false);
    }
  };

  const handleListenCall = async () => {
    if (!callResult?.explanation) return;
    setCallSpeaking(true);
    const res = await sarvamAi.speakText(callResult.explanation, appLanguage);
    setCallSpeaking(false);
    if (!res.spoke && res.error) setCallError(res.error);
  };

  const kcalLeft = Math.max(0, targets.kcal - nutritionTotals.kcal);
  const allDone = quests.every((q) => q.done);
  const pipMood = restDayActive
    ? 'sleeping'
    : allDone
      ? 'cheering'
      : waterL < targets.waterGoalL * 0.5
        ? 'thirsty'
        : 'idle';

  return (
    <JourneyShell
      stepNumber="00"
      refreshControl={
        <RefreshControl
          refreshing={callLoading}
          onRefresh={() => void handleGetTodaysCall(true)}
          tintColor={palette.accent}
          colors={[palette.accent]}
        />
      }>
      {/* Level, Coins & Pip hero card */}
      <GlassSurface radius={Radii.card} intensity={24} blurPx={16} contentStyle={styles.heroCard}>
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
      </GlassSurface>

      {/* Sarvam Prism — Today's Call (Push / Maintain / Rest) */}
      <GlassSurface radius={Radii.card} intensity={24} blurPx={16} contentStyle={styles.callCard}>
        <View style={styles.callHeader}>
          <View>
            <Text style={[styles.callKicker, { color: palette.subtle }]}>
              SARVAM PRISM · 105B
            </Text>
            <Text style={[styles.callTitle, { color: palette.text }]}>Today&apos;s Call</Text>
          </View>
          {callResult ? (
            <View
              style={[
                styles.callBadge,
                { backgroundColor: palette.cardSoft, borderColor: palette.borderStrong },
              ]}>
              <Text style={[styles.callBadgeText, { color: palette.textPrimary }]}>
                {callResult.decision.toUpperCase()} · {Math.round(callResult.confidence * 100)}%
              </Text>
            </View>
          ) : null}
        </View>

        {callLoading ? (
          <View style={styles.callLoadingRow}>
            <PixelLoader label="Asking Sarvam Prism" />
            <Text style={[styles.callMeta, { color: palette.subtle }]}>
              Asking Sarvam Prism...
            </Text>
          </View>
        ) : callResult ? (
          <View style={styles.callBody}>
            <View style={styles.probRow}>
              {(['Push', 'Maintain', 'Rest'] as const).map((opt) => {
                const pct = Math.round((callResult.probabilities?.[opt] ?? 0) * 100);
                return (
                  <View key={opt} style={styles.probCol}>
                    <View style={styles.probLabelRow}>
                      <Text style={[styles.probLabel, { color: palette.text }]}>{opt}</Text>
                      <Text style={[styles.probPct, { color: palette.subtle }]}>{pct}%</Text>
                    </View>
                    <View style={[styles.probTrack, { backgroundColor: palette.cardSoft }]}>
                      <View
                        style={[
                          styles.probFill,
                          { width: `${pct}%`, backgroundColor: palette.accent },
                        ]}
                      />
                    </View>
                  </View>
                );
              })}
            </View>
            <Text style={[styles.callExplanation, { color: palette.text }]}>
              {callResult.explanation}
            </Text>
            <View style={styles.callActions}>
              <Pressable
                onPress={() => void handleGetTodaysCall(false)}
                style={[styles.callActionBtn, { borderColor: palette.border }]}>
                <Text style={[styles.callActionText, { color: palette.text }]}>Refresh</Text>
              </Pressable>
              <Pressable
                onPress={handleListenCall}
                style={[styles.callActionBtn, { borderColor: palette.border }]}>
                <Text style={[styles.callActionText, { color: palette.text }]}>
                  {callSpeaking ? 'Playing...' : 'Listen · Bulbul'}
                </Text>
              </Pressable>
            </View>
          </View>
        ) : (
          <View style={styles.callBody}>
            <Text style={[styles.callMeta, { color: palette.subtle }]}>
              Get a calibrated Push / Maintain / Rest decision from sleep ({sleepHours}h), steps ({steps.toLocaleString('en-IN')}), water ({waterL.toFixed(1)}L), and protein ({nutritionTotals.p}g).
            </Text>
            <GameButton label="Get Today's Call" tone="grass" onPress={() => void handleGetTodaysCall(false)} />
          </View>
        )}

        {callError ? (
          <Text style={[styles.callError, { color: palette.textPrimary }]}>{callError}</Text>
        ) : null}
      </GlassSurface>

      {/* Readiness Ring + Metric Strip (Home ONLY) */}
      <View style={styles.ringRow}>
        <ReadinessRing
          score={readinessScore}
          label="READY"
          size={126}
          color={palette.metrics.readiness}
        />
        <View style={styles.tileCol}>
          <StatTile
            label="KCAL LEFT"
            value={kcalLeft.toLocaleString('en-IN')}
            color={palette.metrics.calories}
            icon={<PixelIcon name="calories" size={14} color={palette.metrics.calories} />}
            onPress={() => router.push('/nutrition')}
          />
          <StatTile
            label="STEPS"
            value={steps.toLocaleString('en-IN')}
            color={palette.metrics.steps}
            icon={<PixelIcon name="steps" size={14} color={palette.metrics.steps} />}
            onPress={() => router.push('/steps')}
          />
        </View>
      </View>

      <View style={styles.tileRow}>
        <StatTile
          label="WATER"
          value={`${waterL.toFixed(1)} L`}
          sub={`of ${targets.waterGoalL.toFixed(1)} L`}
          color={palette.metrics.water}
          icon={
            <PixelIcon
              name="water"
              size={14}
              fill={waterL / Math.max(0.5, targets.waterGoalL)}
              color={palette.metrics.water}
            />
          }
          onPress={() => router.push('/hydration')}
        />
        <StatTile
          label="PROTEIN"
          value={`${nutritionTotals.p} g`}
          sub={`of ${targets.p} g`}
          color={palette.metrics.protein}
          icon={<PixelIcon name="protein" size={14} color={palette.metrics.protein} />}
          onPress={() => router.push('/nutrition')}
        />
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
            iconName={
              q.kind === 'log_meal'
                ? 'protein'
                : q.kind === 'log_water'
                  ? 'water'
                  : q.kind === 'log_session'
                    ? 'workout'
                    : 'sleep'
            }
            onPress={() => completeQuest(q.kind)}
          />
        ))}
      </View>

      {/* Rest day toggle protecting streaks */}
      <GameButton
        label={restDayActive ? 'End Rest Day (Streak Safe)' : 'Take a Rest Day (Keeps Streak)'}
        tone="neutral"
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
                { color: b.unlocked ? palette.textPrimary : palette.subtle },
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
  callCard: {
    padding: Space.md,
    gap: Space.sm,
  },
  callHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Space.sm,
  },
  callKicker: {
    fontSize: 8,
    lineHeight: 12,
    fontFamily: PixelFonts.pixel,
    marginBottom: 4,
  },
  callTitle: {
    fontSize: 18,
    fontFamily: PixelFonts.displayBold,
  },
  callBadge: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: Radii.pill,
    borderWidth: 1,
  },
  callBadgeText: {
    fontSize: 8,
    fontFamily: PixelFonts.pixel,
  },
  callLoadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 4,
  },
  callBody: {
    gap: Space.sm,
  },
  callMeta: {
    fontSize: 12.5,
    lineHeight: 18,
    fontFamily: PixelFonts.body,
  },
  probRow: {
    gap: 6,
  },
  probCol: {
    gap: 3,
  },
  probLabelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  probLabel: {
    fontSize: 11.5,
    fontFamily: PixelFonts.bodyBold,
  },
  probPct: {
    fontSize: 11,
    fontFamily: PixelFonts.bodySemi,
  },
  probTrack: {
    height: 6,
    borderRadius: 3,
    overflow: 'hidden',
  },
  probFill: {
    height: '100%',
    borderRadius: 3,
  },
  callExplanation: {
    fontSize: 13,
    lineHeight: 19,
    fontFamily: PixelFonts.body,
  },
  callActions: {
    flexDirection: 'row',
    gap: 8,
  },
  callActionBtn: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: Radii.pill,
    borderWidth: 1.5,
  },
  callActionText: {
    fontSize: 11,
    fontFamily: PixelFonts.bodyBold,
  },
  callError: {
    fontSize: 11.5,
    fontFamily: PixelFonts.bodySemi,
  },
});
