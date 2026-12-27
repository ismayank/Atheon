import React, { useEffect, useRef, useState } from 'react';
import { LayoutAnimation, Platform, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';

import { AppIcon, AppIconName } from '@/components/app-icon';
import { GlassSurface } from '@/components/glass-surface';
import { JourneyShell } from '@/components/journey-shell';
import { PixelLoader } from '@/components/motion-ui';
import { PixelIcon } from '@/components/pixel-icon';
import { PipMascot } from '@/components/pip-mascot';
import {
  CoinBadge,
  GameButton,
  PixelProgressBar,
  QuestCard,
  ReadinessRing,
  StatTile,
  XPBar,
} from '@/components/pixel-ui';
import { PixelFonts, Radii, Space } from '@/constants/journey-theme';
import { useJourney } from '@/context/journey-context';
import { useRewards } from '@/context/rewards-context';
import { useTheme } from '@/context/theme-context';
import { useT } from '@/i18n';
import {
  FeelingOption,
  sarvamAi,
  stopAudioPlayback,
  TodaysCallResult,
  unlockAudioPlayback,
} from '@/services/sarvam-ai';
import { offlineStorage } from '@/services/storage';
import { formatMeasure } from '@/services/display-units';

const FEELINGS: FeelingOption[] = ['Fresh', 'Okay', 'Sore', 'Pain'];

export default function QuestHomeScreen() {
  const { authUser, accountDay } = useJourney();
  return <DailyHome key={`${authUser?.id}:${accountDay}`} date={accountDay} />;
}

function DailyHome({ date }: { date: string }) {
  const router = useRouter();
  const { palette, reduceMotion } = useTheme();
  const { t, font, isIndic } = useT();
  const {
    readinessScore,
    nutritionTotals,
    targets,
    steps,
    waterL, onboarding,
    sleepHours,
    soreness,
    sessionsCount,
    report, refreshReport, reloadWellness, reloadMeals,
    todayVolumeKg,
    loggedMeals,
    authUser,
    appLanguage,
  } = useJourney();
  const system = onboarding.draft.settings.unitSystem;
  useFocusEffect(React.useCallback(() => { void refreshReport(); }, [refreshReport]));
  const {
    level,
    xpInLevel,
    xpForNextLevel,
    coins,
    quests,
    questError,
    reloadQuests,
    badges,
    restDayActive,
    completeQuest,
    toggleRestDay,
    showToast,
  } = useRewards();

  const hasMissingData = !sleepHours || loggedMeals.length === 0;

  const [selectedFeeling, setSelectedFeeling] = useState<FeelingOption | null>(null);
  const [feelingError, setFeelingError] = useState(false);
  const [callResult, setCallResult] = useState<TodaysCallResult | null>(null);
  const [restoredToday, setRestoredToday] = useState(false);
  const [callLoading, setCallLoading] = useState(false);
  const [callError, setCallError] = useState<string | null>(null);
  const [callSpeaking, setCallSpeaking] = useState(false);
  const [callAudioLoading, setCallAudioLoading] = useState(false);
  const [callCollapsed, setCallCollapsed] = useState(false);
  const [callListened, setCallListened] = useState(false);
  const [showWhy, setShowWhy] = useState(false);
  const inFlightRef = useRef(false);
  const cachedAudioRef = useRef<{ key: string; base64: string } | null>(null);

  const animateToggle = () => {
    if (!reduceMotion && Platform.OS !== 'web') {
      LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    }
  };

  const persistCall = (
    feeling: FeelingOption | null,
    result: TodaysCallResult | null,
    collapsed: boolean,
    listened: boolean,
  ) => {
    if (!result || !authUser) return;
    offlineStorage.setItem(`todaysCall:${authUser.id}:${date}`, {
      feeling,
      result,
      collapsed,
      listened,
    });
  };

  const setCollapsedAndSave = (next: boolean) => {
    animateToggle();
    setCallCollapsed(next);
    persistCall(selectedFeeling, callResult, next, callListened);
  };

  // Restore saved Today's Call for today so reopening does not spend API credits.
  useEffect(() => {
    let active = true;
    if (!authUser?.id) return;
    const key = `todaysCall:${authUser.id}:${date}`;
    offlineStorage
      .getItem<{
        result?: TodaysCallResult;
        feeling?: FeelingOption;
        collapsed?: boolean;
        listened?: boolean;
      } | null>(key, null)
      .then((saved) => {
        if (!active || !saved?.result) return;
        setCallResult(saved.result);
        if (saved.feeling && FEELINGS.includes(saved.feeling)) {
          setSelectedFeeling(saved.feeling);
        }
        if (typeof saved.collapsed === 'boolean') {
          setCallCollapsed(saved.collapsed);
        }
        if (typeof saved.listened === 'boolean') {
          setCallListened(saved.listened);
        }
        setRestoredToday(true);
      });
    return () => {
      active = false;
      stopAudioPlayback('home');
    };
  }, [authUser?.id, date]);

  const feelingLabel = (f: FeelingOption) => {
    if (f === 'Fresh') return t('call.feeling.fresh');
    if (f === 'Okay') return t('call.feeling.okay');
    if (f === 'Sore') return t('call.feeling.sore');
    return t('call.feeling.pain');
  };

  const feelingIcon = (f: FeelingOption): AppIconName => {
    if (f === 'Fresh') return 'feelFresh';
    if (f === 'Okay') return 'feelOkay';
    if (f === 'Sore') return 'feelSore';
    return 'feelPain';
  };

  const feelingAccent = (f: FeelingOption) => {
    if (f === 'Fresh') return palette.metrics.readiness;
    if (f === 'Okay') return palette.metrics.water;
    if (f === 'Sore') return palette.metrics.streak;
    return palette.metrics.workout;
  };

  const decisionLabel = (decision: string) => {
    if (decision === 'Go hard' || decision === 'Push') return t('call.decision.goHard');
    if (decision === 'Rest') return t('call.decision.rest');
    return t('call.decision.keepLight');
  };

  const decisionColor = (decision: string) => {
    if (decision === 'Go hard' || decision === 'Push') return palette.metrics.readiness;
    if (decision === 'Rest') return palette.metrics.workout;
    return palette.metrics.streak;
  };

  const handleGetTodaysCall = async (fromPull = false, overrideFeeling?: FeelingOption) => {
    const activeFeeling = overrideFeeling ?? selectedFeeling;
    if (!activeFeeling) {
      setFeelingError(true);
      return;
    }
    setFeelingError(false);

    if (inFlightRef.current) return;
    if (fromPull && callResult && !overrideFeeling) {
      showToast(t('call.upToDate'));
      return;
    }

    inFlightRef.current = true;
    setCallLoading(true);
    setCallError(null);
    setCallCollapsed(false);
    setShowWhy(false);
    try {
      const res = await sarvamAi.getTodaysCall({
        feeling: activeFeeling,
        sleepHours: sleepHours || null,
        recentTraining: report ? {
          sessionsCount,
          todayVolumeKg,
        } : null,
        steps,
        stepGoal: targets.stepGoal,
        waterL,
        waterGoalL: targets.waterGoalL,
        proteinConsumed: nutritionTotals.p,
        proteinTarget: targets.p,
        soreness,
        isSampleData: false,
        language: appLanguage,
      });
      if (res.result) {
        animateToggle();
        setCallResult(res.result);
        setCallCollapsed(false);
        setCallListened(false);
        setRestoredToday(false);
        persistCall(activeFeeling, res.result, false, false);
      } else {
        setCallError(res.error || t('call.errorGeneric'));
      }
    } finally {
      inFlightRef.current = false;
      setCallLoading(false);
    }
  };

  const handleListenCall = async () => {
    if (callSpeaking || callAudioLoading) {
      stopAudioPlayback('home');
      setCallSpeaking(false);
      setCallAudioLoading(false);
      return;
    }
    const textToSpeak = callResult?.painOverride
      ? t('call.painSafety')
      : callResult?.explanation || callResult?.reason || '';
    if (!textToSpeak) return;

    const cacheKey = `${appLanguage}:${textToSpeak}`;
    unlockAudioPlayback();
    setCallError(null);

    const onPlaybackComplete = (interrupted?: boolean) => {
      setCallSpeaking(false);
      if (interrupted) return;
      animateToggle();
      setCallListened(true);
      setCallCollapsed(true);
      persistCall(selectedFeeling, callResult, true, true);
    };

    if (cachedAudioRef.current?.key === cacheKey) {
      setCallSpeaking(true);
      const { playWavBase64 } = await import('@/services/sarvam-ai');
      try {
        const ok = await playWavBase64(cachedAudioRef.current.base64, onPlaybackComplete, 'home');
        if (!ok) {
          setCallSpeaking(false);
          setCallError('Could not play audio on this device.');
        }
      } catch {
        setCallSpeaking(false);
        setCallError('Browser blocked audio playback — tap Listen again.');
      }
      return;
    }

    setCallAudioLoading(true);
    const res = await sarvamAi.speakText(textToSpeak, appLanguage, onPlaybackComplete, 'home');
    setCallAudioLoading(false);
    if (res.audioBase64) {
      cachedAudioRef.current = { key: cacheKey, base64: res.audioBase64 };
    }
    if (res.spoke) {
      setCallSpeaking(true);
    } else {
      setCallSpeaking(false);
      if (res.error) setCallError(res.error);
    }
  };

  const handleFeelDifferent = () => {
    stopAudioPlayback('home');
    animateToggle();
    setCallSpeaking(false);
    setCallAudioLoading(false);
    setCallCollapsed(false);
    setCallListened(false);
    setCallResult(null);
    setRestoredToday(false);
    setSelectedFeeling(null);
    setFeelingError(false);
    setShowWhy(false);
    setCallError(null);
  };

  const questTitle = (kind: string, fallback: string) => {
    if (kind === 'log_meal') return t('home.questMeal');
    if (kind === 'log_water') return t('home.questWater');
    if (kind === 'log_session') return t('home.questSession');
    return fallback;
  };

  const badgeTitle = (id: string, fallback: string) => {
    if (id === 'b-first') return t('home.badgeFirstLog');
    if (id === 'b-streak') return t('home.badgeStreak');
    if (id === 'b-quest') return t('home.badgeQuest');
    if (id === 'b-rest') return t('home.badgeRest');
    return fallback;
  };

  const kcalLeft = Math.max(0, targets.kcal - nutritionTotals.kcal);
  const allDone = quests.length > 0 && quests.every((q) => q.done);
  const pipMood = restDayActive
    ? 'sleeping'
    : allDone
      ? 'cheering'
      : waterL < targets.waterGoalL * 0.5
        ? 'thirsty'
        : 'idle';

  const displayBodyFont = isIndic ? font('regular') : PixelFonts.body;
  const displayBoldFont = isIndic ? font('bold') : PixelFonts.displayBold;
  const labelFont = isIndic ? font('bold') : PixelFonts.pixel;

  const renderListenButton = (compact = false) => {
    const bg = callSpeaking
      ? '#35C759'
      : callAudioLoading
        ? '#FFD12E'
        : palette.accent;
    const fg = callSpeaking || callAudioLoading ? '#111827' : palette.onAccent;
    const border = callSpeaking || callAudioLoading ? '#111827' : palette.borderStrong;
    const label = callSpeaking
      ? t('call.stop')
      : callAudioLoading
        ? t('call.playing')
        : t('call.listen');

    return (
      <Pressable
        onPress={() => void handleListenCall()}
        accessibilityRole="button"
        accessibilityLabel={label}
        style={({ pressed }) => [
          styles.callActionBtn,
          styles.listenBtnRow,
          compact && styles.callActionBtnCompact,
          { backgroundColor: bg, borderColor: border },
          pressed && styles.btnPressed,
        ]}>
        <PixelIcon name="speaker" size={compact ? 13 : 14} color={fg} />
        {callAudioLoading ? (
          <PixelLoader size={4} color={fg} label="Loading audio" />
        ) : null}
        <Text style={[styles.callActionText, { color: fg, fontFamily: font('bold') }]}>
          {label}
        </Text>
      </Pressable>
    );
  };

  return (
    <JourneyShell
      stepNumber="00"
      refreshControl={
        <RefreshControl
          refreshing={callLoading}
          onRefresh={() => { void reloadQuests(); reloadMeals(); void reloadWellness(); void refreshReport(); void handleGetTodaysCall(true); }}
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
              <Text
                style={[
                  styles.heroTitle,
                  { color: palette.text, fontFamily: displayBoldFont },
                ]}
                numberOfLines={1}>
                {t('home.todaysQuest')}
              </Text>
              <CoinBadge coins={coins} />
            </View>
            <XPBar level={level} current={xpInLevel} max={xpForNextLevel} />
          </View>
        </View>
      </GlassSurface>

      {/* Today's Call — Feeling check + Prism decision + 105B Train/Eat/Drink (collapses after listening) */}
      <GlassSurface radius={Radii.card} intensity={24} blurPx={16} contentStyle={styles.callCard}>
        <Pressable
          onPress={() => {
            if (callResult) setCollapsedAndSave(!callCollapsed);
          }}
          disabled={!callResult}
          accessibilityRole={callResult ? 'button' : undefined}
          accessibilityLabel={
            callResult
              ? callCollapsed
                ? "Expand Today's Call"
                : "Collapse Today's Call"
              : undefined
          }
          style={({ pressed }) => [styles.callHeader, callResult && pressed && styles.btnPressed]}>
          <View style={{ flex: 1 }}>
            <Text
              style={[
                styles.callTitle,
                { color: palette.text, fontFamily: displayBoldFont },
              ]}>
              {t('call.title')}
            </Text>
          </View>
          {callResult ? (
            <View style={styles.callHeaderRight}>
              <View
                style={[
                  styles.callBadge,
                  {
                    backgroundColor: palette.cardSoft,
                    borderColor: decisionColor(callResult.decision),
                  },
                ]}>
                <View
                  style={[
                    styles.decisionDot,
                    { backgroundColor: decisionColor(callResult.decision) },
                  ]}
                />
                <Text
                  style={[
                    styles.callBadgeText,
                    { color: palette.textPrimary, fontFamily: font('bold') },
                  ]}>
                  {decisionLabel(callResult.decision)}
                  {!callResult.painOverride
                    ? ` · ${Math.round(callResult.confidence * 100)}%`
                    : ''}
                </Text>
              </View>
              <View
                style={[
                  styles.caretBox,
                  { backgroundColor: palette.cardSoft, borderColor: palette.borderStrong },
                ]}>
                <Text style={[styles.collapseCaret, { color: palette.textPrimary }]}>
                  {callCollapsed ? '▾' : '▴'}
                </Text>
              </View>
            </View>
          ) : null}
        </Pressable>

        {callResult && callCollapsed ? (
          <View style={styles.collapsedBody}>
            <Text
              style={[
                styles.collapsedSummary,
                { color: palette.textSecondary, fontFamily: displayBodyFont },
              ]}
              numberOfLines={1}>
              {callResult.reason || callResult.actions?.train}
            </Text>
            <View style={styles.collapsedBar}>
              {renderListenButton(true)}
              <Pressable
                onPress={() => setCollapsedAndSave(false)}
                accessibilityRole="button"
                accessibilityLabel="Show details"
                style={({ pressed }) => [
                  styles.callActionBtn,
                  styles.callActionBtnCompact,
                  { borderColor: palette.borderStrong, backgroundColor: palette.cardSoft },
                  pressed && styles.btnPressed,
                ]}>
                <Text
                  style={[
                    styles.callActionText,
                    { color: palette.textPrimary, fontFamily: font('bold') },
                  ]}>
                  Details ▾
                </Text>
              </Pressable>
              {callListened ? (
                <View
                  style={[
                    styles.heardTag,
                    { borderColor: palette.metrics.completed, backgroundColor: palette.grassSoft },
                  ]}>
                  <PixelIcon name="completed" size={11} color={palette.metrics.completed} />
                  <Text
                    style={[
                      styles.heardText,
                      { color: palette.textPrimary, fontFamily: font('bold') },
                    ]}>
                    Heard
                  </Text>
                </View>
              ) : null}
            </View>
          </View>
        ) : callLoading ? (
          <View style={styles.callLoadingRow}>
            <PixelLoader label={t('call.checking')} />
            <Text
              style={[
                styles.callMeta,
                { color: palette.textSecondary, fontFamily: displayBodyFont },
              ]}>
              {t('call.checking')}
            </Text>
          </View>
        ) : callResult ? (
          <View style={styles.callBody}>
            {callResult.painOverride ? (
              <View
                style={[
                  styles.safetyBox,
                  { borderColor: palette.metrics.workout, backgroundColor: palette.berrySoft },
                ]}>
                <Text
                  style={[
                    styles.callExplanation,
                    { color: palette.textPrimary, fontFamily: font('bold') },
                  ]}>
                  {callResult.reason || t('call.painSafety')}
                </Text>
              </View>
            ) : (
              <Text
                style={[
                  styles.callExplanation,
                  { color: palette.textPrimary, fontFamily: displayBodyFont },
                ]}>
                {callResult.reason}
              </Text>
            )}

            {/* Train / Eat / Drink short actions */}
            <View style={styles.actionsBox}>
              <View style={[styles.actionLine, { borderColor: palette.border, backgroundColor: palette.cardSoft }]}>
                <PixelIcon name="workout" size={13} color={palette.metrics.workout} />
                <Text style={[styles.actionKey, { color: palette.textPrimary, fontFamily: font('bold') }]}>
                  {t('call.action.train')}:
                </Text>
                <Text style={[styles.actionVal, { color: palette.textSecondary, fontFamily: displayBodyFont }]}>
                  {callResult.actions?.train}
                </Text>
              </View>
              <View style={[styles.actionLine, { borderColor: palette.border, backgroundColor: palette.cardSoft }]}>
                <PixelIcon name="protein" size={13} color={palette.metrics.protein} />
                <Text style={[styles.actionKey, { color: palette.textPrimary, fontFamily: font('bold') }]}>
                  {t('call.action.eat')}:
                </Text>
                <Text style={[styles.actionVal, { color: palette.textSecondary, fontFamily: displayBodyFont }]}>
                  {callResult.actions?.eat}
                </Text>
              </View>
              <View style={[styles.actionLine, { borderColor: palette.border, backgroundColor: palette.cardSoft }]}>
                <PixelIcon name="water" size={13} fill={waterL / Math.max(0.5, targets.waterGoalL)} color={palette.metrics.water} />
                <Text style={[styles.actionKey, { color: palette.textPrimary, fontFamily: font('bold') }]}>
                  {t('call.action.drink')}:
                </Text>
                <Text style={[styles.actionVal, { color: palette.textSecondary, fontFamily: displayBodyFont }]}>
                  {callResult.actions?.drink}
                </Text>
              </View>
            </View>

            {restoredToday ? (
              <Text
                style={[
                  styles.savedNote,
                  { color: palette.textSecondary, fontFamily: font('semi') },
                ]}>
                {t('call.savedNote')}
              </Text>
            ) : null}

            {/* Action row: Listen, Why this?, I feel different */}
            <View style={styles.callActions}>
              {renderListenButton(false)}

              <Pressable
                onPress={() => setShowWhy((w) => !w)}
                accessibilityRole="button"
                style={({ pressed }) => [
                  styles.callActionBtn,
                  { borderColor: palette.borderStrong, backgroundColor: palette.cardSoft },
                  pressed && styles.btnPressed,
                ]}>
                <Text
                  style={[
                    styles.callActionText,
                    { color: palette.textPrimary, fontFamily: font('bold') },
                  ]}>
                  {showWhy ? t('call.hideWhy') : t('call.whyThis')}
                </Text>
              </Pressable>

              <Pressable
                onPress={handleFeelDifferent}
                accessibilityRole="button"
                style={({ pressed }) => [
                  styles.callActionBtn,
                  { borderColor: palette.borderStrong, backgroundColor: palette.cardSoft },
                  pressed && styles.btnPressed,
                ]}>
                <Text
                  style={[
                    styles.callActionText,
                    { color: palette.textPrimary, fontFamily: font('bold') },
                  ]}>
                  {t('call.feelDifferent')}
                </Text>
              </Pressable>
            </View>

            {showWhy ? (
              <View style={[styles.whyBox, { borderColor: palette.border, backgroundColor: palette.cardSoft }]}>
                <Text style={[styles.whyHeading, { color: palette.textPrimary, fontFamily: font('bold') }]}>
                  {t('call.probsTitle')}
                </Text>
                <View style={styles.probRow}>
                  {(['Go hard', 'Keep it light', 'Rest'] as const).map((opt) => {
                    const pct = Math.round((callResult.probabilities?.[opt] ?? 0) * 100);
                    return (
                      <View key={opt} style={styles.probCol}>
                        <View style={styles.probLabelRow}>
                          <Text style={[styles.probLabel, { color: palette.text, fontFamily: font('semi') }]}>
                            {decisionLabel(opt)}
                          </Text>
                          <Text style={[styles.probPct, { color: palette.textSecondary }]}>
                            {pct}%
                          </Text>
                        </View>
                        <PixelProgressBar
                          pct={pct}
                          color={decisionColor(opt)}
                          segments={14}
                          height={11}
                        />
                      </View>
                    );
                  })}
                </View>

                <Text
                  style={[
                    styles.whyHeading,
                    { color: palette.textPrimary, fontFamily: font('bold'), marginTop: 6 },
                  ]}>
                  {t('call.inputsTitle')}
                </Text>
                <Text style={[styles.whyLine, { color: palette.textSecondary, fontFamily: displayBodyFont }]}>
                  {t('call.inputFeeling')}: {feelingLabel(callResult.inputs?.feeling ?? selectedFeeling ?? 'Okay')}
                </Text>
                <Text style={[styles.whyLine, { color: palette.textSecondary, fontFamily: displayBodyFont }]}>
                  {t('call.inputSleep')}: {callResult.inputs?.sleep_hours != null ? `${callResult.inputs.sleep_hours} h` : '—'}
                </Text>
                <Text style={[styles.whyLine, { color: palette.textSecondary, fontFamily: displayBodyFont }]}>
                  {t('call.inputTraining')}: {report ? `${sessionsCount} · ${formatMeasure(todayVolumeKg, 'weight', system)}` : '—'}
                </Text>
                <Text style={[styles.whyLine, { color: palette.textSecondary, fontFamily: displayBodyFont }]}>
                  {t('call.inputSteps')}: {steps.toLocaleString('en-IN')} / {targets.stepGoal.toLocaleString('en-IN')}
                </Text>
                <Text style={[styles.whyLine, { color: palette.textSecondary, fontFamily: displayBodyFont }]}>
                  {t('call.inputWater')}: {formatMeasure(waterL * 1000, 'water', system)} / {formatMeasure(targets.waterGoalL * 1000, 'water', system)}
                </Text>
                <Text style={[styles.whyLine, { color: palette.textSecondary, fontFamily: displayBodyFont }]}>
                  {t('call.inputProtein')}: {nutritionTotals.p} / {targets.p} g
                </Text>
              </View>
            ) : null}
          </View>
        ) : (
          <View style={styles.callBody}>
            <Text
              style={[
                styles.callMeta,
                { color: palette.textSecondary, fontFamily: displayBodyFont },
              ]}>
              {t('call.howFeel')}
            </Text>

            <View style={styles.feelingRow}>
              {FEELINGS.map((f) => {
                const active = selectedFeeling === f;
                const isPain = f === 'Pain';
                const fColor = feelingAccent(f);
                return (
                  <Pressable
                    key={f}
                    onPress={() => {
                      setSelectedFeeling(f);
                      setFeelingError(false);
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={feelingLabel(f)}
                    accessibilityState={{ selected: active }}
                    style={({ pressed }) => [
                      styles.feelingTile,
                      {
                        backgroundColor: active
                          ? isPain
                            ? palette.metrics.workout
                            : palette.accent
                          : palette.cardSoft,
                        borderColor: active
                          ? isPain
                            ? palette.metrics.workout
                            : palette.accent
                          : palette.borderStrong,
                      },
                      pressed && { opacity: 0.8 },
                    ]}>
                    <AppIcon
                      name={feelingIcon(f)}
                      size={24}
                      color={active ? palette.onAccent : fColor}
                    />
                    <Text
                      style={[
                        styles.feelingTileText,
                        {
                          color: active ? palette.onAccent : palette.textPrimary,
                          fontFamily: isIndic ? font('bold') : PixelFonts.pixel,
                          fontSize: isIndic ? 11.5 : 8,
                        },
                      ]}
                      numberOfLines={2}>
                      {feelingLabel(f)}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {feelingError ? (
              <Text
                style={[
                  styles.callError,
                  { color: palette.metrics.workout, fontFamily: font('semi') },
                ]}
                accessibilityRole="alert">
                {t('call.feelingRequired')}
              </Text>
            ) : null}

            {hasMissingData ? (
              <Text
                style={[
                  styles.savedNote,
                  { color: palette.textSecondary, fontFamily: displayBodyFont },
                ]}>
                {t('call.missingData')}
              </Text>
            ) : null}

            <GameButton
              label={t('call.checkBtn')}
              tone="grass"
              onPress={() => void handleGetTodaysCall(false)}
            />
          </View>
        )}

        {callError ? (
          <View style={styles.errRow}>
            <Text
              style={[
                styles.callError,
                { color: palette.textPrimary, fontFamily: displayBodyFont, flex: 1 },
              ]}>
              {callError}
            </Text>
            <Pressable
              onPress={() => void handleGetTodaysCall(false)}
              style={[styles.retryChip, { backgroundColor: palette.accent }]}>
              <Text style={[styles.callActionText, { color: palette.onAccent, fontFamily: font('bold') }]}>
                {t('call.retry')}
              </Text>
            </Pressable>
          </View>
        ) : null}
      </GlassSurface>

      {/* Readiness Ring + Metric Strip */}
      <View style={styles.ringRow}>
        {sleepHours > 0 ? <ReadinessRing
          score={readinessScore}
          label={t('home.ready')}
          size={126}
          color={palette.metrics.readiness}
        /> : <Text style={{ color: palette.textSecondary, flex: 1 }}>Log sleep to see readiness.</Text>}
        <View style={styles.tileCol}>
          <StatTile
            label={t('home.kcalLeft')}
            value={kcalLeft.toLocaleString('en-IN')}
            color={palette.metrics.calories}
            icon={<PixelIcon name="calories" size={14} color={palette.metrics.calories} />}
            onPress={() => router.push('/nutrition')}
          />
          <StatTile
            label={t('home.steps')}
            value={steps.toLocaleString('en-IN')}
            color={palette.metrics.steps}
            icon={<PixelIcon name="steps" size={14} color={palette.metrics.steps} />}
            onPress={() => router.push('/steps')}
          />
        </View>
      </View>

      <View style={styles.tileRow}>
        <StatTile
          label={t('home.water')}
          value={formatMeasure(waterL * 1000, 'water', system)}
          sub={`${t('home.of')} ${formatMeasure(targets.waterGoalL * 1000, 'water', system)}`}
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
          label={t('home.protein')}
          value={`${nutritionTotals.p} g`}
          sub={`${t('home.of')} ${targets.p} g`}
          color={palette.metrics.protein}
          icon={<PixelIcon name="protein" size={14} color={palette.metrics.protein} />}
          onPress={() => router.push('/nutrition')}
        />
      </View>

      {/* Daily Quests */}
      <Text style={[styles.sectionTitle, { color: palette.text, fontFamily: displayBoldFont }]}>
        {t('home.dailyQuests')}
      </Text>
      <View style={styles.questList}>
        {questError ? <>
          <Text accessibilityRole="alert" style={{ color: palette.text }}>{questError}</Text>
          <GameButton label="Retry daily quests" onPress={() => void reloadQuests()} />
        </> : !quests.length ? <PixelLoader label="Loading daily quests..." /> : null}
        {!questError && quests.map((q) => (
          <QuestCard
            key={q.kind}
            title={questTitle(q.kind, q.title)}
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
        label={restDayActive ? t('home.restDayEnd') : t('home.restDayStart')}
        tone="neutral"
        onPress={toggleRestDay}
      />

      {/* Weekly Badges */}
      <Text style={[styles.sectionTitle, { color: palette.text, fontFamily: displayBoldFont }]}>
        {t('home.badges')}
      </Text>
      <View style={styles.badgeRow}>
        {badges.map((b) => (
          <View
            key={b.id}
            style={[
              styles.badgePill,
              {
                backgroundColor: b.unlocked ? palette.coinSoft : palette.cardSoft,
                borderColor: b.unlocked ? palette.metrics.streak : palette.border,
              },
            ]}>
            <Text
              style={[
                styles.badgeText,
                {
                  color: b.unlocked ? palette.textPrimary : palette.subtle,
                  fontFamily: labelFont,
                  fontSize: isIndic ? 11 : 8.5,
                },
              ]}>
              {badgeTitle(b.id, b.label)}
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
    flexShrink: 1,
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
    borderWidth: 1,
  },
  badgeText: {
    fontSize: 8.5,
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
  callTitle: {
    fontSize: 19,
  },
  sampleTag: {
    fontSize: 11,
    marginTop: 2,
  },
  callHeaderRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  caretBox: {
    width: 28,
    height: 28,
    borderRadius: 6,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  collapseCaret: {
    fontSize: 13,
    lineHeight: 15,
    fontWeight: '700',
  },
  collapsedBody: {
    gap: 8,
  },
  collapsedSummary: {
    fontSize: 12.5,
    lineHeight: 17,
  },
  collapsedBar: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  heardTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 6,
    borderWidth: 1.5,
    marginLeft: 'auto',
  },
  heardText: {
    fontSize: 11,
  },
  callBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 6,
    borderWidth: 2,
  },
  decisionDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  callBadgeText: {
    fontSize: 12,
  },
  callLoadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 6,
  },
  callBody: {
    gap: Space.sm,
  },
  callMeta: {
    fontSize: 13.5,
    lineHeight: 19,
  },
  feelingRow: {
    flexDirection: 'row',
    gap: 8,
  },
  feelingTile: {
    flex: 1,
    flexBasis: 0,
    minHeight: 68,
    aspectRatio: 1,
    borderRadius: 4,
    borderWidth: 2,
    paddingHorizontal: 3,
    paddingVertical: 7,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  feelingTileText: {
    fontSize: 8,
    lineHeight: 11,
    textAlign: 'center',
  },
  safetyBox: {
    borderRadius: Radii.md,
    borderWidth: 1.5,
    padding: 10,
  },
  actionsBox: {
    gap: 6,
  },
  actionLine: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
    borderRadius: Radii.sm,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  actionKey: {
    fontSize: 12.5,
  },
  actionVal: {
    flex: 1,
    fontSize: 12.5,
    lineHeight: 18,
  },
  savedNote: {
    fontSize: 11.5,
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
    fontSize: 12,
  },
  probPct: {
    fontSize: 11.5,
    fontVariant: ['tabular-nums'],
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
    fontSize: 13.5,
    lineHeight: 20,
  },
  callActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  callActionBtn: {
    minHeight: 36,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 6,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  callActionBtnCompact: {
    minHeight: 34,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  listenBtnRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  btnPressed: {
    opacity: 0.82,
    transform: [{ scale: 0.97 }],
  },
  callActionText: {
    fontSize: 12,
  },
  whyBox: {
    borderRadius: 6,
    borderWidth: 1.5,
    padding: 10,
    gap: 4,
  },
  whyHeading: {
    fontSize: 12,
    marginBottom: 2,
  },
  whyLine: {
    fontSize: 12,
    lineHeight: 17,
  },
  errRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  retryChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 6,
    borderWidth: 2,
  },
  callError: {
    fontSize: 12,
  },
});
