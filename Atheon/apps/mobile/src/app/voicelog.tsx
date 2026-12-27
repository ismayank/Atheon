import React, { useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';

import { JourneyShell } from '@/components/journey-shell';
import {
  JourneyButton,
  ScreenCard,
  ScreenChip,
  ScreenSub,
  ScreenTitle,
  ScreenTopRow,
} from '@/components/journey-ui';
import { PixelFonts, JourneyColors, JourneyFonts, JourneyRadii } from '@/constants/journey-theme';
import { useJourney } from '@/context/journey-context';
import { LoggedMealItem, SAMPLE_VOICE_PARSE } from '@/data/mock-data';
import { useLiveAudio } from '@/hooks/use-live-audio';
import { useTheme } from '@/context/theme-context';
import { sarvamAi } from '@/services/sarvam-ai';

function PixelWaveform({
  levels,
  active,
}: {
  levels: number[];
  active: boolean;
}) {
  const { palette } = useTheme();
  const maxBlocks = 7;

  return (
    <View style={styles.pxWaveOuter}>
      {/* Thin center baseline */}
      <View style={[styles.pxBaseline, { backgroundColor: palette.borderStrong }]} />

      <View style={styles.pxWaveRow}>
        {levels.map((lvl, idx) => {
          const lit = active
            ? Math.max(1, Math.round((Math.min(100, Math.max(0, lvl)) / 100) * maxBlocks))
            : Math.max(1, Math.round((Math.sin(idx * 0.55) * 0.5 + 0.5) * 3));

          return (
            <View key={idx} style={styles.pxCol}>
              {/* Upper mirrored half */}
              <View style={styles.pxHalfUp}>
                {Array.from({ length: lit }).map((_, b) => (
                  <View
                    key={`u-${b}`}
                    style={[
                      styles.pxDot,
                      {
                        backgroundColor: active ? palette.text : palette.muted,
                        opacity: active ? 1 - b * 0.08 : 0.45,
                      },
                    ]}
                  />
                ))}
              </View>
              {/* Lower mirrored half */}
              <View style={styles.pxHalfDown}>
                {Array.from({ length: Math.max(1, lit - 1) }).map((_, b) => (
                  <View
                    key={`d-${b}`}
                    style={[
                      styles.pxDot,
                      {
                        backgroundColor: active ? palette.text : palette.muted,
                        opacity: active ? 0.85 - b * 0.1 : 0.28,
                      },
                    ]}
                  />
                ))}
              </View>
            </View>
          );
        })}
      </View>
    </View>
  );
}

export default function VoiceFoodLogScreen() {
  const router = useRouter();
  const { addVoiceMeals } = useJourney();
  const { isRecording, levels, durationSec, error, startRecording, stopRecording } = useLiveAudio(34);
  const { palette } = useTheme();

  const [transcript, setTranscript] = useState(
    'Tap the mic and say what you ate — e.g. "I had two rotis, one bowl of dal and 150 grams of paneer."',
  );
  const [providerLabel, setProviderLabel] = useState('Saaras ready');
  const [parsedItems, setParsedItems] = useState<LoggedMealItem[]>(SAMPLE_VOICE_PARSE);
  const [processing, setProcessing] = useState(false);
  const [logged, setLogged] = useState(false);
  const [lang, setLang] = useState<'en-IN' | 'hi-IN'>('en-IN');

  const handleSnapThaliWeb = () => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') {
      setProviderLabel('Photo picker: web ready');
      return;
    }
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.onchange = () => {
      const file = input.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onloadend = async () => {
        setProcessing(true);
        setProviderLabel('Analyzing thali · Gemma4');
        const base64 = String(reader.result ?? '');
        const res = await sarvamAi.analyzeMealPhoto(base64, file.type || 'image/jpeg');
        setProcessing(false);
        if (res.error) {
          setTranscript(res.error);
          setProviderLabel('Gemma4 · error');
          return;
        }
        if (res.items.length === 0) {
          setTranscript('Could not identify food items. Try a clearer meal photo.');
          setProviderLabel('Gemma4 · empty');
          return;
        }
        setTranscript(`Detected ${res.items.length} item(s) via Token Factory gemma4. Edit below if needed.`);
        setParsedItems(
          res.items.map((it, idx) => ({
            id: `img-${Date.now()}-${idx}`,
            category: 'Lunch',
            name: it.name,
            serving: it.serving,
            kcal: it.kcal,
            p: it.p,
            c: it.c,
            f: it.f,
          })),
        );
        setLogged(false);
        setProviderLabel('Gemma4 · live');
      };
      reader.readAsDataURL(file);
    };
    input.click();
  };

  const handleToggleMic = async () => {
    if (isRecording) {
      setProcessing(true);
      const uri = await stopRecording();
      const res = await sarvamAi.transcribeAudio(uri, lang);
      if (res.provider === 'error') {
        setTranscript(res.error ?? 'Could not transcribe audio.');
        setProviderLabel('Saaras · error');
        setProcessing(false);
        return;
      }
      if (!res.transcript) {
        setTranscript('No speech detected. Tap Start Listening and speak clearly.');
        setProviderLabel('Saaras · empty');
        setProcessing(false);
        return;
      }
      setTranscript(res.transcript);
      const parsed = await sarvamAi.parseMeal(res.transcript);
      if (parsed.items.length > 0) {
        setParsedItems(
          parsed.items.map((it, idx) => ({
            id: `v-${Date.now()}-${idx}`,
            category: 'Dinner',
            name: it.name,
            serving: it.serving,
            kcal: it.kcal,
            p: it.p,
            c: it.c,
            f: it.f,
            source: 'voice',
          })),
        );
      }
      setProviderLabel('Saaras · live');
      setLogged(false);
      setProcessing(false);
    } else {
      await startRecording();
    }
  };

  const adjustKcal = (id: string, delta: number) => {
    setParsedItems((prev) =>
      prev.map((it) =>
        it.id === id ? { ...it, kcal: Math.max(0, it.kcal + delta) } : it,
      ),
    );
  };

  const removeItem = (id: string) => {
    setParsedItems((prev) => prev.filter((it) => it.id !== id));
  };

  const totalKcal = parsedItems.reduce((sum, i) => sum + i.kcal, 0);

  return (
    <JourneyShell stepNumber="09">
      <ScreenTopRow left={isRecording ? `REC · ${durationSec}s` : 'Voice food log'} right={providerLabel} />
      <ScreenTitle>Speak your meal</ScreenTitle>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <ScreenChip
          label="Snap your thali · Gemma4"
          active
          color={JourneyColors.emerald}
          onPress={handleSnapThaliWeb}
        />
      </View>

      {/* Bespoke thin pixelated waveform card */}
      <ScreenCard
        style={
          isRecording
            ? { ...styles.waveCard, borderColor: palette.text }
            : styles.waveCard
        }>
        <View style={styles.pxHeader}>
          <View style={styles.pxStatusRow}>
            <View
              style={[
                styles.pxStatusDot,
                { backgroundColor: isRecording ? palette.text : palette.subtle },
              ]}
            />
            <Text style={[styles.pxStatusText, { color: isRecording ? palette.text : palette.muted }]}>
              {isRecording ? 'LISTENING' : 'STANDBY'}
            </Text>
          </View>
          <Text style={[styles.pxTimer, { color: palette.muted }]}>
            {String(Math.floor(durationSec / 60)).padStart(2, '0')}:
            {String(durationSec % 60).padStart(2, '0')}
          </Text>
        </View>

        <PixelWaveform levels={levels} active={isRecording} />

        <View style={styles.micControls}>
          <Pressable
            onPress={handleToggleMic}
            style={({ pressed }) => [
              styles.micBtn,
              {
                backgroundColor: isRecording ? palette.cardSoft : palette.text,
                borderColor: palette.text,
              },
              pressed && styles.pressed,
            ]}>
            <Text
              style={[
                styles.micBtnText,
                { color: isRecording ? palette.text : palette.onAccent },
              ]}>
              {processing
                ? 'Transcribing...'
                : isRecording
                  ? 'Stop & Transcribe'
                  : 'Start Listening'}
            </Text>
          </Pressable>
          <ScreenChip
            label={lang === 'en-IN' ? 'English' : 'Hindi'}
            active
            color={palette.text}
            onPress={() => setLang((l) => (l === 'en-IN' ? 'hi-IN' : 'en-IN'))}
          />
        </View>
        {error ? <Text style={styles.errorText}>{error}</Text> : null}
      </ScreenCard>

      <TextInput
        style={styles.quoteInput}
        value={transcript}
        onChangeText={setTranscript}
        multiline
        placeholder="Transcript appears here — edit anytime..."
        placeholderTextColor={JourneyColors.textSubtle}
      />

      <ScreenSub>Edit calories or remove items before logging:</ScreenSub>

      <ScreenCard style={{ gap: 2 }}>
        {parsedItems.map((item, idx) => (
          <View key={item.id} style={[styles.foodRow, idx > 0 && styles.foodBorder]}>
            <View style={{ flex: 1 }}>
              <Text style={styles.foodName}>{item.name}</Text>
              <Text style={styles.foodServing}>{item.serving}</Text>
            </View>
            <View style={styles.foodActions}>
              <Pressable onPress={() => adjustKcal(item.id, -20)} style={styles.miniBtn}>
                <Text style={styles.miniText}>−</Text>
              </Pressable>
              <Text style={styles.foodKcal}>{item.kcal}</Text>
              <Pressable onPress={() => adjustKcal(item.id, 20)} style={styles.miniBtn}>
                <Text style={styles.miniText}>+</Text>
              </Pressable>
              <Pressable onPress={() => removeItem(item.id)} style={styles.delBtn}>
                <Text style={styles.delText}>×</Text>
              </Pressable>
            </View>
          </View>
        ))}
        <View style={styles.totalRow}>
          <Text style={styles.totalLabel}>Total</Text>
          <Text style={styles.totalVal}>{totalKcal} kcal</Text>
        </View>
      </ScreenCard>

      <View style={styles.spacer} />
      <JourneyButton
        label={logged ? 'Logged · Continue to Search' : `Confirm & Log ${totalKcal} kcal`}
        done={logged}
        onPress={() => {
          if (!logged && parsedItems.length > 0) {
            addVoiceMeals(parsedItems);
            setLogged(true);
          }
          router.push('/foodsearch');
        }}
      />
    </JourneyShell>
  );
}

const styles = StyleSheet.create({
  waveCard: {
    gap: 14,
  },
  pxHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  pxStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  pxStatusDot: {
    width: 5,
    height: 5,
  },
  pxStatusText: {
    fontSize: 7.5,
    fontFamily: PixelFonts.pixel,
    letterSpacing: 0.6,
  },
  pxTimer: {
    fontSize: 7.5,
    fontFamily: PixelFonts.pixel,
  },
  pxWaveOuter: {
    height: 64,
    justifyContent: 'center',
    position: 'relative',
    paddingHorizontal: 2,
  },
  pxBaseline: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 1,
    top: '50%',
  },
  pxWaveRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: '100%',
  },
  pxCol: {
    alignItems: 'center',
    justifyContent: 'center',
    width: 4,
    gap: 3,
  },
  pxHalfUp: {
    height: 28,
    flexDirection: 'column-reverse',
    alignItems: 'center',
    gap: 2,
  },
  pxHalfDown: {
    height: 28,
    flexDirection: 'column',
    alignItems: 'center',
    gap: 2,
  },
  pxDot: {
    width: 3,
    height: 3,
  },
  micControls: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  micBtn: {
    flex: 1,
    minHeight: 44,
    paddingVertical: 11,
    borderRadius: JourneyRadii.pill,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  micBtnText: {
    fontSize: 13.5,
    fontWeight: '600',
    fontFamily: JourneyFonts.sans,
  },
  errorText: {
    fontSize: 12,
    color: JourneyColors.coral,
  },
  quoteInput: {
    padding: 13,
    borderRadius: JourneyRadii.m,
    backgroundColor: JourneyColors.card,
    borderWidth: 1,
    borderColor: JourneyColors.border,
    color: JourneyColors.text,
    fontSize: 14,
    lineHeight: 20,
    fontFamily: JourneyFonts.sans,
    minHeight: 68,
  },
  foodRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 9,
    gap: 8,
  },
  foodBorder: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: JourneyColors.border,
  },
  foodName: {
    fontSize: 13.5,
    fontWeight: '600',
    color: JourneyColors.text,
    fontFamily: JourneyFonts.sans,
  },
  foodServing: {
    fontSize: 11,
    color: JourneyColors.textSubtle,
  },
  foodActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  miniBtn: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: JourneyColors.cardSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  miniText: {
    color: JourneyColors.text,
    fontSize: 14,
    fontWeight: '700',
  },
  foodKcal: {
    minWidth: 36,
    textAlign: 'center',
    fontSize: 13,
    fontWeight: '700',
    color: JourneyColors.text,
    fontFamily: JourneyFonts.mono,
  },
  delBtn: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: JourneyColors.coralSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  delText: {
    color: JourneyColors.coral,
    fontSize: 15,
    fontWeight: '700',
  },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingTop: 10,
    marginTop: 4,
    borderTopWidth: 1,
    borderTopColor: JourneyColors.borderStrong,
  },
  totalLabel: {
    fontSize: 13,
    color: JourneyColors.textMuted,
    fontWeight: '600',
  },
  totalVal: {
    fontSize: 15,
    color: JourneyColors.emerald,
    fontWeight: '700',
    fontFamily: JourneyFonts.mono,
  },
  spacer: {
    flex: 1,
    minHeight: 12,
  },
  pressed: {
    opacity: 0.78,
  },
});
