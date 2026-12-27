import React, { useCallback, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';

import { JourneyShell } from '@/components/journey-shell';
import { PixelIcon } from '@/components/pixel-icon';
import {
  JourneyButton,
  KeyValueRow,
  MacroRow,
  ScreenCard,
  ScreenChip,
  ScreenLabel,
  ScreenSub,
  ScreenTopRow,
  StatHero,
} from '@/components/journey-ui';
import { JourneyFonts } from '@/constants/journey-theme';
import { useJourney } from '@/context/journey-context';
import { useAccount } from '@/context/account-context';
import { useTheme } from '@/context/theme-context';
import { formatMeasure } from '@/services/display-units';
import { useLiveAudio } from '@/hooks/use-live-audio';
import { playWavBase64, sarvamAi, stopAudioPlayback } from '@/services/sarvam-ai';

async function discardSample(uri: string) {
  if (uri.startsWith('blob:')) URL.revokeObjectURL(uri);
  else if (uri.startsWith('file:')) {
    const { File } = await import('expo-file-system');
    const sample = new File(uri);
    if (sample.exists) sample.delete();
  }
}

export default function WeeklyAnalyticsScreen() {
  const router = useRouter();
  const { palette } = useTheme();
  const {
    report, weeklySummary, refreshReport, reportError, onboarding,
    muscleSplit,
    appLanguage,
  } = useJourney();
  useFocusEffect(React.useCallback(() => { void refreshReport(); }, [refreshReport]));
  const { request } = useAccount();
  const { isRecording, durationSec, startRecording, stopRecording, cancelRecording, error: micError } = useLiveAudio(10);
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  const focused = useRef(false);
  const revision = useRef(0);
  const [loaded, setLoaded] = useState(false);

  const [consent, setConsent] = useState(false);
  const [voiceId, setVoiceId] = useState<string | null>(null);
  const [pepTalk, setPepTalk] = useState('');
  const [pepStatus, setPepStatus] = useState<string | null>(null);
  const [pepAudio, setPepAudio] = useState<string | null>(null);

  const restore = useCallback(async (rev: number) => {
    try {
      const clones = await request<{ id: string }[]>('/ai/voice-clone');
      if (rev === revision.current) { setVoiceId(clones[0]?.id ?? null); setLoaded(true); }
    } catch {
      if (rev === revision.current) { setLoaded(false); setPepStatus('Could not check saved voices. Retry to manage your clone.'); }
    }
  }, [request]);
  useFocusEffect(useCallback(() => {
    focused.current = true;
    const rev = ++revision.current;
    setLoaded(false);
    void restore(rev);
    return () => {
      focused.current = false;
      revision.current++;
      void cancelRecording();
      stopAudioPlayback('clone');
      setConsent(false); setPepAudio(null); setPepTalk(''); setPepStatus(null);
    };
  }, [cancelRecording, restore]));

  const handleRecordAndClone = async () => {
    if (pending.current || !loaded) return;
    if (!weeklySummary) {
      if (isRecording) await cancelRecording();
      setPepStatus('Load your weekly report before generating a pep talk.');
      return;
    }
    if (!consent) {
      setPepStatus('Please tick the voice cloning consent box first.');
      return;
    }
    pending.current = true;
    setBusy(true);
    const rev = revision.current;
    let uri: string | null = null;
    try {
      if (!isRecording && !voiceId) {
        const ok = await startRecording();
        if (ok && rev === revision.current) setPepStatus('Speak naturally for 10-15 seconds, then tap Stop & Generate.');
        return;
      }
      setPepStatus('Generating pep talk in your voice...');
      uri = isRecording ? await stopRecording() : null;
      if (rev !== revision.current) return;
      setConsent(false); setPepAudio(null); setPepTalk(''); stopAudioPlayback('clone');
      if (!voiceId && (!uri || durationSec < 5)) {
        setPepStatus('Sample too short. Record at least 5 seconds; aim for 10-15 seconds of continuous speech.');
        return;
      }
      const res = await sarvamAi.generateVoiceClonePepTalk(request, {
        consent: true,
        refAudioUri: voiceId ? null : uri,
        voiceId: voiceId ?? undefined,
        summaryText: weeklySummary,
        language: appLanguage,
      });
      if (rev !== revision.current) return;
      if (res.error) {
        setPepStatus(res.error);
        await restore(rev);
        return;
      }
      if (res.voiceId) setVoiceId(res.voiceId);
      if (res.pepTalk) setPepTalk(res.pepTalk);
      if (res.audioBase64) {
        setPepAudio(res.audioBase64);
        if (!(await playWavBase64(res.audioBase64, undefined, 'clone'))) { setPepStatus('Audio generated but playback failed. Tap Replay.'); return; }
      }
      setPepStatus('Pep talk ready in your cloned voice!');
    } catch (e) { if (rev === revision.current) setPepStatus(e instanceof Error ? e.message : 'Could not generate or play the pep talk.'); }
    finally {
      if (uri) await discardSample(uri).catch(() => setPepStatus('Could not remove the local recording. Clear the app cache.'));
      if (rev !== revision.current && focused.current) await restore(revision.current);
      pending.current = false; setBusy(false);
    }
  };

  const handleDeleteVoice = async () => {
    if (!voiceId || pending.current) return;
    const rev = revision.current;
    pending.current = true; setBusy(true);
    stopAudioPlayback('clone'); setPepAudio(null); setPepTalk(''); setConsent(false);
    setPepStatus('Deleting cloned voice...');
    try {
      const res = await request<{ deleted: boolean }>(`/ai/voice-clone/${encodeURIComponent(voiceId)}`, { method: 'DELETE' });
      if (rev !== revision.current) return;
      if (!res.deleted) throw new Error('Deletion not confirmed.');
      setVoiceId(null);
      setPepStatus('Cloned voice permanently deleted.');
      await restore(rev);
    } catch (e) { if (rev === revision.current) setPepStatus(e instanceof Error ? e.message : 'Deletion not confirmed. Please retry.'); }
    finally {
      if (rev !== revision.current && focused.current) await restore(revision.current);
      pending.current = false; setBusy(false);
    }
  };

  return (
    <JourneyShell stepNumber="08">
      <ScreenTopRow
        left="Weekly report"
        right={report?.timezone ?? ''}
        icon={<PixelIcon name="completed" size={13} color={palette.metrics.completed} />}
      />
      {report ? <>
      <StatHero
        value={formatMeasure(report.workouts.volumeKg, 'weight', onboarding.draft.settings.unitSystem)}
        unit="lifted"
        color={palette.textPrimary}
      />
      <ScreenSub>
        {report.startDate} to {report.endDate} · Completed workouts only
      </ScreenSub>

      <ScreenCard style={{ gap: 10 }}>
        <ScreenLabel>Weekly activity</ScreenLabel>
        <KeyValueRow label="Recorded steps" value={report.activity.steps?.toLocaleString() ?? 'Not logged'} />
        <KeyValueRow label="Logged water" value={report.hydration.amountMl === null ? 'Not logged' : formatMeasure(report.hydration.amountMl, 'water', onboarding.draft.settings.unitSystem)} />
        <KeyValueRow label="Average recorded sleep" value={report.recovery.averageSleepMinutes === null ? 'Not logged' : `${Math.round(report.recovery.averageSleepMinutes)} min`} />
        <KeyValueRow label="Logged energy" value={report.nutrition.calories === null ? 'Not logged' : `${report.nutrition.calories} kcal`} />
      </ScreenCard>

      <ScreenCard>
        <KeyValueRow label="Completed sessions" value={String(report.workouts.completed)} first />
        <KeyValueRow label="Completed sets" value={String(report.workouts.completedSets)} />
      </ScreenCard>

      <ScreenCard style={{ gap: 10 }}>
        <ScreenLabel>Share of completed sets by muscle</ScreenLabel>
        {!muscleSplit.length && <ScreenSub>No completed sets in this period.</ScreenSub>}
        {muscleSplit.map((m) => (
          <MacroRow
            key={m.label}
            label={m.label}
            value={`${m.pct}%`}
            pct={m.pct}
            color={palette.metrics.workout}
          />
        ))}
      </ScreenCard>

      </> : <ScreenCard><ScreenSub>{reportError || 'Loading your weekly report…'}</ScreenSub>
        {reportError ? <ScreenChip label="Retry weekly report" onPress={refreshReport} /> : null}</ScreenCard>}

      {/* Item 7: Content Studio / Voice Cloning — Weekly Pep Talk */}
      <ScreenCard style={{ gap: 8 }}>
        <ScreenLabel>Weekly Pep Talk (Cloned Voice · Consent Required)</ScreenLabel>
        <Pressable
          disabled={isRecording || busy}
          onPress={() => setConsent((c) => !c)}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Text style={{ color: palette.textPrimary, fontFamily: JourneyFonts.mono, fontSize: 12 }}>
            {consent ? '[x]' : '[ ]'} Send my voice sample (for enrollment) and weekly summary to Sarvam for this pep talk. Sarvam retains my cloned voice until I delete it.
          </Text>
        </Pressable>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          <ScreenChip
            label={busy ? 'Working...' : isRecording ? `Stop & Generate (${durationSec}s)` : voiceId ? 'Generate with saved voice' : 'Record Voice & Pep Talk'}
            active={consent}
            onPress={handleRecordAndClone}
          />
          {!loaded && <ScreenChip label="Check saved voices" onPress={() => void restore(revision.current)} />}
          {pepAudio && !busy ? (
            <ScreenChip label="Replay" onPress={() => void playWavBase64(pepAudio, undefined, 'clone').catch(() => setPepStatus('Playback failed.'))} />
          ) : null}
          {voiceId ? (
            <ScreenChip label="Delete Voice Clone" onPress={handleDeleteVoice} />
          ) : null}
        </View>
        {micError ? <ScreenSub>{micError}</ScreenSub> : null}
        {pepStatus ? (
          <Text style={{ color: palette.textSecondary, fontSize: 11.5, fontFamily: JourneyFonts.mono }}>
            {pepStatus}
          </Text>
        ) : null}
        {pepTalk ? (
          <Text style={{ color: palette.textPrimary, fontSize: 13, lineHeight: 19, fontFamily: JourneyFonts.sans }}>
            “{pepTalk}”
          </Text>
        ) : null}
      </ScreenCard>

      <View style={styles.spacer} />
      <JourneyButton label="Log Meal by Voice" onPress={() => router.push('/voicelog')} />
    </JourneyShell>
  );
}

const styles = StyleSheet.create({
  spacer: {
    flex: 1,
    minHeight: 12,
  },
});
