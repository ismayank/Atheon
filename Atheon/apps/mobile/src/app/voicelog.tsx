import React, { useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

import { JourneyShell } from '@/components/journey-shell';
import { PixelLoader, ScalePressable } from '@/components/motion-ui';
import { PixelIcon } from '@/components/pixel-icon';
import {
  JourneyButton,
  ScreenCard,
  ScreenChip,
  ScreenSub,
  ScreenTitle,
  ScreenTopRow,
} from '@/components/journey-ui';
import { PixelFonts, JourneyFonts, JourneyRadii } from '@/constants/journey-theme';
import { useJourney } from '@/context/journey-context';
import type { LoggedMealItem } from '@/data/mock-data';
import { useLiveAudio } from '@/hooks/use-live-audio';
import { useTheme } from '@/context/theme-context';
import { sarvamAi } from '@/services/sarvam-ai';
import { catalogMeal } from '@/services/catalog-meal';

function PixelWaveform({
  levels,
  active,
}: {
  levels: number[];
  active: boolean;
}) {
  const { palette } = useTheme();
  const maxBlocks = 6;

  return (
    <View style={styles.pxWaveOuter}>
      {/* Thin center baseline */}
      <View style={[styles.pxBaseline, { backgroundColor: palette.borderStrong }]} />

      <View style={styles.pxWaveRow}>
        {levels.map((lvl, idx) => {
          const lit = active
            ? Math.max(1, Math.round((Math.min(100, Math.max(0, lvl)) / 100) * maxBlocks))
            : Math.max(1, Math.round((Math.sin(idx * 0.55) * 0.5 + 0.5) * 2) + 1);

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
                        backgroundColor: active ? palette.accent : palette.textSecondary,
                        opacity: active ? Math.max(0.45, 1 - b * 0.08) : 0.65,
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
                        backgroundColor: active ? palette.accent : palette.textSecondary,
                        opacity: active ? Math.max(0.35, 0.85 - b * 0.09) : 0.4,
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
  const { addMealItem, appLanguage, foodDb } = useJourney();
  const {
    isRecording,
    levels,
    durationSec,
    error,
    activeMicLabel,
    peakLevel,
    micMuted,
    audioDevices,
    startRecording,
    stopRecording,
    cancelRecording,
  } = useLiveAudio(30);
  const { palette } = useTheme();
  const [selectedMicId, setSelectedMicId] = useState<string | undefined>(undefined);
  const [micMenuOpen, setMicMenuOpen] = useState(false);

  const [transcript, setTranscript] = useState('');
  const [providerLabel, setProviderLabel] = useState('Saaras ready');
  const [parseError, setParseError] = useState<string | null>(null);
  const [parsedItems, setParsedItems] = useState<LoggedMealItem[]>([]);
  const [processing, setProcessing] = useState(false);
  const [logged, setLogged] = useState(false);
  const [lang, setLang] = useState<'en-IN' | 'hi-IN'>(() =>
    appLanguage === 'hi-IN' ? 'hi-IN' : 'en-IN',
  );

  const runParseTranscript = async (text: string) => {
    const trimmed = text.trim();
    setParsedItems([]);
    setLogged(false);
    if (!trimmed) {
      setParseError('Say or type what you ate first.');
      setProviderLabel('Parse · empty');
      return;
    }
    setParseError(null);
    setProviderLabel('Parsing meal...');
    const catalog = catalogMeal(trimmed, foodDb);
    const parsed = catalog ? { provider: 'catalog' as const, items: catalog } : await sarvamAi.parseMeal(trimmed);
    if (parsed.provider === 'error') {
      setParseError(parsed.error ?? 'Could not parse meal items.');
      setProviderLabel('Parse · error');
      return;
    }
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
      setLogged(false);
      setProviderLabel(catalog ? 'Food catalog · estimates' : 'Saaras · live');
    } else {
      setParseError('No food items detected in that text. Mention foods like "2 rotis and dal".');
      setProviderLabel('Transcribed · no items');
    }
  };

  const handleParseText = async () => {
    if (processing || isRecording) return;
    setProcessing(true);
    try {
      await runParseTranscript(transcript);
    } finally {
      setProcessing(false);
    }
  };

  const builtInMic = audioDevices.find((d) =>
    /macbook|built-in|internal/i.test(d.label),
  );
  const showSilenceHint =
    isRecording && (micMuted || (durationSec >= 2 && peakLevel < 5));

  const handleSelectMic = async (deviceId: string) => {
    setSelectedMicId(deviceId);
    setMicMenuOpen(false);
    if (isRecording && !processing) {
      setProviderLabel('Switching mic...');
      await cancelRecording();
      const ok = await startRecording(deviceId);
      setProviderLabel(ok ? 'Recording live' : 'Mic blocked / error');
    }
  };

  const selectedMicLabel =
    audioDevices.find((d) => d.id === selectedMicId)?.label ||
    activeMicLabel ||
    audioDevices[0]?.label ||
    'Default microphone';

  const handleMealPhoto = async (camera: boolean) => {
    if (processing || isRecording) return;
    try {
      if (camera && !(await ImagePicker.requestCameraPermissionsAsync()).granted) {
        throw new Error('Camera permission is required to take a photo. You can also choose an existing photo.');
      }
      const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], allowsEditing: false };
      const result = camera ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options);
      if (result.canceled) return;
      setProcessing(true);
      setParseError(null);
      setParsedItems([]);
      setLogged(false);
      setProviderLabel('Analyzing meal photo...');
      const asset = result.assets[0];
      const ctx = ImageManipulator.manipulate(asset.uri);
      let base64: string | undefined;
      try {
        if (Math.max(asset.width, asset.height) > 1280) ctx.resize(asset.width >= asset.height ? { width: 1280 } : { height: 1280 });
        const image = await ctx.renderAsync();
        try {
          const jpeg = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.8, base64: true });
          base64 = jpeg.base64;
          if (Platform.OS === 'web' && jpeg.uri.startsWith('blob:')) URL.revokeObjectURL(jpeg.uri);
        } finally { image.release(); }
      } finally { ctx.release(); }
      if (!base64) throw new Error('Could not read this image. Choose a different photo.');
      const res = await sarvamAi.analyzeMealPhoto(base64, 'image/jpeg');
      if (res.error || !res.items.length) throw new Error(res.error || 'No food identified. Try a clearer meal photo.');
      setParsedItems(res.items.map((it, idx) => ({ ...it, id: `img-${Date.now()}-${idx}`, category: 'Lunch' })));
      setTranscript(`Detected ${res.items.length} item(s). Review below before logging.`);
      setProviderLabel('Meal photo ready');
    } catch (e) {
      setParseError(e instanceof Error ? e.message : 'Could not analyze this meal photo.');
      setProviderLabel('Photo unavailable');
    } finally {
      setProcessing(false);
    }
  };

  const handleToggleMic = async () => {
    if (processing) return;
    if (isRecording) {
      setProcessing(true);
      setProviderLabel('Transcribing · Saaras');
      const uri = await stopRecording();
      if (!uri) {
        setTranscript('No audio was captured. Please check microphone permission and try speaking for at least 1 second.');
        setProviderLabel('Mic · empty');
        setProcessing(false);
        return;
      }
      const res = await sarvamAi.transcribeAudio(uri, lang);
      if (res.provider === 'error') {
        setTranscript(res.error ?? 'Could not transcribe audio.');
        setProviderLabel('Saaras · error');
        setProcessing(false);
        return;
      }
      if (!res.transcript) {
        setTranscript('No speech detected. Speak clearly closer to the mic or switch to your built-in microphone below.');
        setProviderLabel('Saaras · empty');
        setProcessing(false);
        return;
      }
      setTranscript(res.transcript);
      await runParseTranscript(res.transcript);
      setProcessing(false);
    } else {
      setProviderLabel('Requesting mic...');
      const ok = await startRecording(selectedMicId);
      if (ok) {
        setProviderLabel('Recording live');
      } else {
        setProviderLabel('Mic blocked / error');
      }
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
      <ScreenTopRow
        left={isRecording ? `REC · ${durationSec}s` : 'Voice food log'}
        right={providerLabel}
        icon={<PixelIcon name="calories" size={13} color={palette.textSecondary} />}
      />
      <ScreenTitle>Speak your meal</ScreenTitle>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <ScreenChip
          label="Choose meal photo"
          active
          disabled={processing || isRecording}
          onPress={() => void handleMealPhoto(false)}
        />
        {Platform.OS !== 'web' && <ScreenChip label="Take photo" disabled={processing || isRecording} onPress={() => void handleMealPhoto(true)} />}
      </View>

      {/* Bespoke thin pixelated waveform card */}
      <ScreenCard
        style={
          isRecording
            ? { ...styles.waveCard, borderColor: palette.accent }
            : styles.waveCard
        }>
        <View style={styles.pxHeader}>
          <View style={styles.pxStatusRow}>
            <View
              style={[
                styles.pxStatusDot,
                { backgroundColor: isRecording ? palette.accent : palette.textSecondary },
              ]}
            />
            <Text style={[styles.pxStatusText, { color: isRecording ? palette.textPrimary : palette.textSecondary }]}>
              {isRecording ? 'LISTENING' : 'STANDBY'}
            </Text>
          </View>
          <Text style={[styles.pxTimer, { color: palette.textSecondary }]}>
            {String(Math.floor(durationSec / 60)).padStart(2, '0')}:
            {String(durationSec % 60).padStart(2, '0')}
          </Text>
        </View>

        <PixelWaveform levels={levels} active={isRecording} />

        <View style={styles.micControls}>
          <ScalePressable
            onPress={handleToggleMic}
            disabled={processing}
            containerStyle={{ flex: 1 }}
            accessibilityLabel={
              processing
                ? 'Transcribing'
                : isRecording
                  ? 'Stop and transcribe'
                  : 'Start listening'
            }
            style={[
              styles.micBtn,
              {
                backgroundColor: isRecording ? palette.cardSoft : palette.accent,
                borderColor: palette.accent,
                opacity: processing ? 0.7 : 1,
              },
            ]}>
            {processing ? (
              <PixelLoader color={isRecording ? palette.accent : palette.onAccent} size={5} label="Processing audio" />
            ) : (
              <Text
                style={[
                  styles.micBtnText,
                  { color: isRecording ? palette.textPrimary : palette.onAccent },
                ]}>
                {isRecording ? 'Stop & Transcribe' : 'Start Listening'}
              </Text>
            )}
          </ScalePressable>
          <ScreenChip
            label={lang === 'en-IN' ? 'English' : 'Hindi'}
            active
            onPress={() => setLang((l) => (l === 'en-IN' ? 'hi-IN' : 'en-IN'))}
          />
        </View>
        {error ? <Text style={[styles.errorText, { color: palette.textPrimary }]}>{error}</Text> : null}
        {activeMicLabel ? (
          <Text style={[styles.foodServing, { color: palette.textSecondary }]}>
            Mic: {activeMicLabel} · Peak: {peakLevel}%
            {micMuted
              ? ' (muted by system/Bluetooth)'
              : showSilenceHint
                ? ' (silence detected — switch mic below)'
                : ''}
          </Text>
        ) : null}
        {showSilenceHint && builtInMic && selectedMicId !== builtInMic.id ? (
          <ScreenChip
            label={`Switch to ${builtInMic.label}`}
            active
            onPress={() => handleSelectMic(builtInMic.id)}
          />
        ) : null}
        {audioDevices.length > 0 ? (
          <View style={styles.dropdownWrap}>
            <Pressable
              onPress={() => setMicMenuOpen((o) => !o)}
              accessibilityRole="button"
              accessibilityLabel="Select microphone"
              accessibilityState={{ expanded: micMenuOpen }}
              style={({ pressed }) => [
                styles.dropdownTrigger,
                {
                  backgroundColor: palette.cardSoft,
                  borderColor: micMenuOpen ? palette.borderStrong : palette.border,
                },
                pressed && styles.pressed,
              ]}>
              <Text style={[styles.dropdownLabel, { color: palette.textSecondary }]}>
                Microphone
              </Text>
              <Text
                style={[styles.dropdownValue, { color: palette.textPrimary }]}
                numberOfLines={1}>
                {selectedMicLabel}
              </Text>
              <Text style={[styles.dropdownChev, { color: palette.textSecondary }]}>
                {micMenuOpen ? '▴' : '▾'}
              </Text>
            </Pressable>
            {micMenuOpen ? (
              <View
                style={[
                  styles.dropdownList,
                  { backgroundColor: palette.card, borderColor: palette.borderStrong },
                ]}>
                {audioDevices.map((d, idx) => {
                  const isSelected =
                    selectedMicId === d.id || (!selectedMicId && activeMicLabel === d.label);
                  return (
                    <Pressable
                      key={d.id}
                      onPress={() => handleSelectMic(d.id)}
                      accessibilityRole="button"
                      style={({ pressed }) => [
                        styles.dropdownItem,
                        idx > 0 && { borderTopWidth: 1, borderTopColor: palette.border },
                        isSelected && { backgroundColor: palette.card, borderLeftWidth: 2, borderLeftColor: palette.accent },
                        pressed && styles.pressed,
                      ]}>
                      <Text
                        style={[
                          styles.dropdownItemText,
                          {
                            color: isSelected ? palette.textPrimary : palette.textSecondary,
                            fontWeight: isSelected ? '600' : '400',
                          },
                        ]}
                        numberOfLines={1}>
                        {d.label}
                      </Text>
                      {isSelected ? (
                        <Text style={{ color: palette.textPrimary, fontSize: 12 }}>✓</Text>
                      ) : null}
                    </Pressable>
                  );
                })}
              </View>
            ) : null}
          </View>
        ) : null}
      </ScreenCard>

      <TextInput
        style={[
          styles.quoteInput,
          {
            backgroundColor: palette.card,
            borderColor: palette.border,
            color: palette.textPrimary,
          },
        ]}
        value={transcript}
        onChangeText={setTranscript}
        multiline
        placeholder="Transcript appears here — edit anytime..."
        placeholderTextColor={palette.textSecondary}
      />

      <View style={{ alignItems: 'flex-start', gap: 8 }}>
        <ScreenSub>Edit calories or remove items before logging:</ScreenSub>
        <ScreenChip
          label={processing ? 'Parsing...' : 'Parse meal'}
          active
          onPress={handleParseText}
        />
      </View>
      {parseError ? <Text style={[styles.errorText, { color: palette.textPrimary }]}>{parseError}</Text> : null}

      <ScreenCard style={{ gap: 2 }}>
        {parsedItems.map((item, idx) => (
          <View
            key={item.id}
            style={[
              styles.foodRow,
              idx > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: palette.border },
            ]}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.foodName, { color: palette.textPrimary }]}>{item.name}</Text>
              <Text style={[styles.foodServing, { color: palette.textSecondary }]}>{item.serving}</Text>
            </View>
            <View style={styles.foodActions}>
              <Pressable
                onPress={() => adjustKcal(item.id, -20)}
                style={[styles.miniBtn, { backgroundColor: palette.cardSoft }]}>
                <Text style={[styles.miniText, { color: palette.textPrimary }]}>−</Text>
              </Pressable>
              <Text style={[styles.foodKcal, { color: palette.textPrimary }]}>{item.kcal}</Text>
              <Pressable
                onPress={() => adjustKcal(item.id, 20)}
                style={[styles.miniBtn, { backgroundColor: palette.cardSoft }]}>
                <Text style={[styles.miniText, { color: palette.textPrimary }]}>+</Text>
              </Pressable>
              <Pressable
                onPress={() => removeItem(item.id)}
                style={[styles.delBtn, { backgroundColor: palette.cardSoft }]}>
                <Text style={[styles.delText, { color: palette.textPrimary }]}>×</Text>
              </Pressable>
            </View>
          </View>
        ))}
        <View style={[styles.totalRow, { borderTopColor: palette.borderStrong }]}>
          <Text style={[styles.totalLabel, { color: palette.textSecondary }]}>Total</Text>
          <Text style={[styles.totalVal, { color: palette.textPrimary }]}>{totalKcal} kcal</Text>
        </View>
      </ScreenCard>

      <View style={styles.spacer} />
      <JourneyButton
        label={logged ? 'Logged · Continue to Search' : `Confirm & Log ${totalKcal} kcal`}
        done={logged}
        onPress={async () => {
          if (processing) return;
          if (!logged) {
            if (!parsedItems.length) { setParseError('Record or enter a meal first.'); return; }
            setProcessing(true);
            try {
              for (const item of parsedItems) {
                await addMealItem(item);
                setParsedItems(prev => prev.filter(p => p.id !== item.id));
              }
            } catch (err) {
              setParseError(err instanceof Error ? err.message : 'Could not log meal.');
              return;
            } finally { setProcessing(false); }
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
    height: 76,
    width: '100%',
    justifyContent: 'center',
    position: 'relative',
    paddingHorizontal: 2,
    overflow: 'hidden',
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
    width: '100%',
    height: '100%',
  },
  pxCol: {
    alignItems: 'center',
    justifyContent: 'center',
    width: 6,
    gap: 4,
  },
  pxHalfUp: {
    height: 34,
    flexDirection: 'column-reverse',
    alignItems: 'center',
    gap: 2,
  },
  pxHalfDown: {
    height: 34,
    flexDirection: 'column',
    alignItems: 'center',
    gap: 2,
  },
  pxDot: {
    width: 4,
    height: 4,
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
  dropdownWrap: {
    gap: 6,
  },
  dropdownTrigger: {
    minHeight: 42,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: JourneyRadii.m,
    borderWidth: 1,
  },
  dropdownLabel: {
    fontSize: 11,
    fontWeight: '600',
    fontFamily: JourneyFonts.mono,
  },
  dropdownValue: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '600',
    fontFamily: JourneyFonts.sans,
  },
  dropdownChev: {
    fontSize: 13,
  },
  dropdownList: {
    borderRadius: JourneyRadii.m,
    borderWidth: 1,
    overflow: 'hidden',
  },
  dropdownItem: {
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  dropdownItemText: {
    flex: 1,
    fontSize: 12.5,
    fontFamily: JourneyFonts.sans,
  },
  errorText: {
    fontSize: 12,
  },
  quoteInput: {
    padding: 13,
    borderRadius: JourneyRadii.m,
    borderWidth: 1,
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
  foodName: {
    fontSize: 13.5,
    fontWeight: '600',
    fontFamily: JourneyFonts.sans,
  },
  foodServing: {
    fontSize: 11,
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
    alignItems: 'center',
    justifyContent: 'center',
  },
  miniText: {
    fontSize: 14,
    fontWeight: '700',
  },
  foodKcal: {
    minWidth: 36,
    textAlign: 'center',
    fontSize: 13,
    fontWeight: '700',
    fontFamily: JourneyFonts.mono,
  },
  delBtn: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  delText: {
    fontSize: 15,
    fontWeight: '700',
  },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingTop: 10,
    marginTop: 4,
    borderTopWidth: 1,
  },
  totalLabel: {
    fontSize: 13,
    fontWeight: '600',
  },
  totalVal: {
    fontSize: 15,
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
