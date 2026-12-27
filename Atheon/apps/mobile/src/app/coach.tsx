import React, { useEffect, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';

import { GlassSurface } from '@/components/glass-surface';
import { JourneyShell } from '@/components/journey-shell';
import { PixelLoader } from '@/components/motion-ui';
import { ScreenChip, ScreenTopRow } from '@/components/journey-ui';
import { JourneyFonts, JourneyRadii } from '@/constants/journey-theme';
import { useJourney } from '@/context/journey-context';
import { useTheme } from '@/context/theme-context';
import { SARVAM_LANGUAGES, sarvamAi } from '@/services/sarvam-ai';

const QUICK_PROMPTS = [
  'Make a diet plan for dinner',
  'How much protein left?',
  'Check my steps',
  'Sleep & readiness?',
];

const coachLabelCache = new Map<string, { placeholder: string; prompts: string[] }>();

export default function AICoachChatScreen() {
  const router = useRouter();
  const { palette } = useTheme();
  const { chatMessages, chatLoading, sendCoachMessage, appLanguage, setAppLanguage } = useJourney();
  const [input, setInput] = useState('');
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [ttsError, setTtsError] = useState<string | null>(null);
  const [translatedLabels, setTranslatedLabels] = useState<
    Record<string, { placeholder: string; prompts: string[] }>
  >({});

  useEffect(() => {
    let active = true;
    if (appLanguage === 'en-IN') return;
    const cached = coachLabelCache.get(appLanguage);
    if (cached) return;
    (async () => {
      const [ph, ...translated] = await Promise.all([
        sarvamAi.translateText('Ask ATEHON about your data...', appLanguage, 'en-IN'),
        ...QUICK_PROMPTS.map((q) => sarvamAi.translateText(q, appLanguage, 'en-IN')),
      ]);
      if (!active) return;
      const entry = {
        placeholder: ph.translatedText,
        prompts: translated.map((t) => t.translatedText),
      };
      coachLabelCache.set(appLanguage, entry);
      setTranslatedLabels((prev) => ({ ...prev, [appLanguage]: entry }));
    })();
    return () => {
      active = false;
    };
  }, [appLanguage]);

  const activeLabels =
    appLanguage === 'en-IN'
      ? { placeholder: 'Ask ATEHON about your data...', prompts: QUICK_PROMPTS }
      : coachLabelCache.get(appLanguage) ??
        translatedLabels[appLanguage] ?? {
          placeholder: 'Ask ATEHON about your data...',
          prompts: QUICK_PROMPTS,
        };
  const placeholderText = activeLabels.placeholder;
  const quickPrompts = activeLabels.prompts;

  const handleSend = async (prompt?: string) => {
    const q = (prompt ?? input).trim();
    if (!q || chatLoading) return;
    setInput('');
    await sendCoachMessage(q);
  };

  const handleListen = async (id: string, text: string) => {
    setTtsError(null);
    setSpeakingId(id);
    const res = await sarvamAi.speakText(text, appLanguage);
    setSpeakingId(null);
    if (!res.spoke && res.error) {
      setTtsError(res.error);
    }
  };

  return (
    <JourneyShell stepNumber="14">
      <ScreenTopRow left="ATEHON Coach" right={`105B · Bulbul · ${appLanguage.split('-')[0].toUpperCase()}`} />

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.langRow}>
        {SARVAM_LANGUAGES.map((l) => (
          <ScreenChip
            key={l.code}
            label={`${l.short} · ${l.label}`}
            active={appLanguage === l.code}
            onPress={() => setAppLanguage(l.code)}
          />
        ))}
      </ScrollView>

      {ttsError ? <Text style={[styles.ttsError, { color: palette.textPrimary }]}>{ttsError}</Text> : null}

      <View style={styles.messages}>
        {chatMessages.map((msg) => {
          if (msg.role === 'tool') {
            return (
              <View
                key={msg.id}
                style={[
                  styles.toolPill,
                  { borderColor: palette.borderStrong, backgroundColor: palette.cardSoft },
                ]}>
                <View style={[styles.toolDot, { backgroundColor: palette.textSecondary }]} />
                <Text style={[styles.toolText, { color: palette.textSecondary }]}>{msg.text}</Text>
              </View>
            );
          }
          const isMe = msg.role === 'user';
          const isSpeaking = speakingId === msg.id;
          return (
            <View
              key={msg.id}
              style={
                isMe
                  ? [styles.msgMe, { backgroundColor: palette.textPrimary }]
                  : [styles.msgAi, { backgroundColor: palette.card, borderColor: palette.border }]
              }>
              <Text
                style={[
                  isMe ? styles.msgMeText : styles.msgAiText,
                  { color: isMe ? palette.background : palette.textPrimary },
                ]}>
                {msg.text}
              </Text>
              {!isMe ? (
                <Pressable
                  onPress={() => handleListen(msg.id, msg.text)}
                  style={({ pressed }) => [
                    styles.listenBtn,
                    { borderColor: palette.borderStrong, backgroundColor: palette.cardSoft },
                    pressed && { opacity: 0.7 },
                  ]}>
                  <Text style={[styles.listenText, { color: palette.textPrimary }]}>
                    {isSpeaking ? 'Synthesizing...' : 'Listen · Bulbul'}
                  </Text>
                </Pressable>
              ) : null}
            </View>
          );
        })}
        {chatLoading ? (
          <View style={styles.loadingRow}>
            <PixelLoader label="Coach is thinking" />
            <Text style={[styles.loadingText, { color: palette.textSecondary }]}>Reading live app data...</Text>
          </View>
        ) : null}
      </View>

      <View style={styles.chips}>
        {quickPrompts.map((p, idx) => (
          <ScreenChip
            key={`${appLanguage}-${idx}`}
            label={p}
            active
            onPress={() => handleSend(p)}
          />
        ))}
      </View>

      <View style={styles.spacer} />

      <GlassSurface
        radius={JourneyRadii.pill}
        intensity={24}
        blurPx={16}
        borderColor={palette.borderStrong}
        contentStyle={styles.askRow}>
        <TextInput
          style={[styles.askInput, { color: palette.textPrimary }]}
          value={input}
          onChangeText={setInput}
          placeholder={placeholderText}
          placeholderTextColor={palette.textSecondary}
          returnKeyType="send"
          onSubmitEditing={() => handleSend()}
        />
        <Pressable
          onPress={() => handleSend()}
          style={[styles.sendBtn, { backgroundColor: palette.accent }]}>
          <Text style={[styles.sendText, { color: palette.onAccent }]}>Send</Text>
        </Pressable>
        <Pressable
          onPress={() => router.push('/voicecoach')}
          style={[styles.voiceBtn, { backgroundColor: palette.cardSoft, borderColor: palette.borderStrong }]}>
          <Text style={[styles.voiceText, { color: palette.textPrimary }]}>Mic</Text>
        </Pressable>
      </GlassSurface>
    </JourneyShell>
  );
}

const styles = StyleSheet.create({
  messages: {
    gap: 10,
  },
  msgMe: {
    alignSelf: 'flex-end',
    maxWidth: '88%',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 16,
    borderBottomRightRadius: 4,
  },
  msgMeText: {
    fontSize: 13.5,
    lineHeight: 19,
    fontWeight: '600',
    fontFamily: JourneyFonts.sans,
  },
  msgAi: {
    alignSelf: 'flex-start',
    maxWidth: '92%',
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: 16,
    borderBottomLeftRadius: 4,
    borderWidth: 1,
  },
  msgAiText: {
    fontSize: 13.5,
    lineHeight: 19,
    fontFamily: JourneyFonts.sans,
  },
  langRow: {
    flexDirection: 'row',
    gap: 6,
    paddingBottom: 6,
  },
  listenBtn: {
    alignSelf: 'flex-start',
    marginTop: 8,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: JourneyRadii.pill,
    borderWidth: 1,
  },
  listenText: {
    fontSize: 10.5,
    fontWeight: '700',
    fontFamily: JourneyFonts.mono,
  },
  ttsError: {
    fontSize: 11.5,
    fontFamily: JourneyFonts.mono,
  },
  toolPill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: JourneyRadii.pill,
    borderWidth: 1,
    borderStyle: 'dashed',
  },
  toolDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  toolText: {
    fontSize: 10.5,
    fontWeight: '600',
    fontFamily: JourneyFonts.mono,
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 4,
  },
  loadingText: {
    fontSize: 12,
    fontFamily: JourneyFonts.mono,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 4,
  },
  spacer: {
    flex: 1,
    minHeight: 10,
  },
  askRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  askInput: {
    flex: 1,
    fontSize: 13.5,
    paddingHorizontal: 6,
    paddingVertical: 6,
    fontFamily: JourneyFonts.sans,
  },
  sendBtn: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: JourneyRadii.pill,
  },
  sendText: {
    fontSize: 12,
    fontWeight: '700',
  },
  voiceBtn: {
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: JourneyRadii.pill,
    borderWidth: 1,
  },
  voiceText: {
    fontSize: 12,
    fontWeight: '700',
  },
});
