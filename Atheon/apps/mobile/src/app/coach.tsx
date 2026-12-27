import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Platform,
  Pressable,
  ScrollView,
  StyleProp,
  StyleSheet,
  Text,
  TextInput,
  View,
  ViewStyle,
} from 'react-native';
import { useRouter } from 'expo-router';
import Svg, { Rect } from 'react-native-svg';

import { PixelLoader } from '@/components/motion-ui';
import { PixelIcon } from '@/components/pixel-icon';
import { PixelFonts } from '@/constants/journey-theme';
import { useJourney } from '@/context/journey-context';
import { useVoiceReply } from '@/context/voice-reply-context';
import { useTheme } from '@/context/theme-context';
import { useT } from '@/i18n';
import { sarvamAi, stopAudioPlayback } from '@/services/sarvam-ai';

// Original retro 8-bit platform palette (no Nintendo assets/characters/sounds).
const RETRO = {
  skyDay: '#EAF6FF',
  skyNight: '#0B1030',
  cloudDay: '#FFFFFF',
  cloudNight: '#232F63',
  border: '#111827',
  borderNight: '#050814',
  shadow: '#111827',
  shadowNight: '#04060F',
  yellow: '#FFD12E',
  red: '#E52521',
  green: '#35C759',
  blue: '#2E9BFF',
  white: '#FFFFFF',
  ink: '#111827',
  turfDay: '#35C759',
  turfDarkDay: '#249A43',
  soilDay: '#8D5A36',
  soilAltDay: '#734628',
  turfNight: '#2B8E4A',
  turfDarkNight: '#1D6B36',
  soilNight: '#3B2C4A',
  soilAltNight: '#2C1F38',
} as const;

const QUICK_PROMPTS = [
  'Dinner plan for my protein goal',
  'How much protein left?',
  'Check my steps',
  'Sleep & recovery?',
];

/**
 * Chunky card/button with a 3px dark border, hard 4px offset shadow,
 * and physical press-down shift (+3, +3) when tapped.
 */
function ChunkyPressable({
  children,
  bg,
  borderColor,
  shadowColor,
  onPress,
  style,
  faceStyle,
  disabled,
  accessibilityLabel,
  accessibilityState,
}: {
  children: React.ReactNode;
  bg: string;
  borderColor: string;
  shadowColor: string;
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
  faceStyle?: StyleProp<ViewStyle>;
  disabled?: boolean;
  accessibilityLabel?: string;
  accessibilityState?: { selected?: boolean };
}) {
  const [pressed, setPressed] = useState(false);
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      onPressIn={() => setPressed(true)}
      onPressOut={() => setPressed(false)}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={accessibilityState}
      style={[styles.chunkyOuter, style, disabled && { opacity: 0.55 }]}>
      <View
        style={[
          styles.chunkyShadow,
          { backgroundColor: shadowColor },
        ]}
      />
      <View
        style={[
          styles.chunkyFace,
          {
            backgroundColor: bg,
            borderColor,
            transform: [{ translateX: pressed ? 3 : 0 }, { translateY: pressed ? 3 : 0 }],
          },
          faceStyle,
        ]}>
        {children}
      </View>
    </Pressable>
  );
}

/** Original minimal pixel cloud SVG */
function PixelCloud({ color, width = 62 }: { color: string; width?: number }) {
  const height = Math.round(width * 0.45);
  return (
    <Svg width={width} height={height} viewBox="0 0 16 7">
      <Rect x={5} y={0} width={5} height={2} fill={color} />
      <Rect x={2} y={2} width={11} height={2} fill={color} />
      <Rect x={0} y={4} width={16} height={3} fill={color} />
    </Svg>
  );
}

/** Animated 3-bar pixel speaker blocks — animate ONLY while audio plays */
function SpeakerEqualizer({
  playing,
  color,
  reduceMotion,
}: {
  playing: boolean;
  color: string;
  reduceMotion: boolean;
}) {
  const [frame, setFrame] = useState(0);

  useEffect(() => {
    if (!playing || reduceMotion) return;
    const id = setInterval(() => {
      setFrame((f) => (f + 1) % 4);
    }, 150);
    return () => clearInterval(id);
  }, [playing, reduceMotion]);

  const activeFrame = playing && !reduceMotion ? frame : -1;
  const heights =
    activeFrame === 0
      ? [4, 10, 6]
      : activeFrame === 1
        ? [9, 5, 11]
        : activeFrame === 2
          ? [6, 12, 5]
          : activeFrame === 3
            ? [11, 7, 9]
            : playing
              ? [6, 10, 8]
              : [3, 3, 3];

  return (
    <View style={styles.eqRow} pointerEvents="none">
      {heights.map((h, i) => (
        <View
          key={i}
          style={[
            styles.eqBar,
            { height: h, backgroundColor: color, opacity: playing ? 1 : 0.45 },
          ]}
        />
      ))}
    </View>
  );
}

/** Thin original pixel ground strip sitting above the tab bar */
function PixelGround({ isDay }: { isDay: boolean }) {
  const turf = isDay ? RETRO.turfDay : RETRO.turfNight;
  const turfDark = isDay ? RETRO.turfDarkDay : RETRO.turfDarkNight;
  const soil = isDay ? RETRO.soilDay : RETRO.soilNight;
  const soilAlt = isDay ? RETRO.soilAltDay : RETRO.soilAltNight;
  const cols = 18;
  return (
    <View
      style={[
        styles.groundWrap,
        { borderTopColor: isDay ? RETRO.border : RETRO.borderNight },
      ]}
      pointerEvents="none">
      <View style={styles.groundRow}>
        {Array.from({ length: cols }).map((_, i) => (
          <View
            key={`t-${i}`}
            style={{ flex: 1, height: 6, backgroundColor: i % 3 === 0 ? turfDark : turf }}
          />
        ))}
      </View>
      <View style={styles.groundRow}>
        {Array.from({ length: cols }).map((_, i) => (
          <View
            key={`s-${i}`}
            style={{ flex: 1, height: 8, backgroundColor: i % 2 === 0 ? soil : soilAlt }}
          />
        ))}
      </View>
    </View>
  );
}

export default function AICoachChatScreen() {
  const router = useRouter();
  const { mode, reduceMotion } = useTheme();
  const { appLanguage } = useJourney();
  const { chat, chatState } = useVoiceReply();
  const chatLoading = chatState.busy;
  const [history, setHistory] = useState(false);
  const [share, setShare] = useState(false);
  useEffect(() => { void chat.restore(); }, [chat]);
  const { font, isIndic } = useT();

  const isDay = mode === 'day';
  const skyBg = isDay ? RETRO.skyDay : RETRO.skyNight;
  const cloudColor = isDay ? RETRO.cloudDay : RETRO.cloudNight;
  const borderColor = isDay ? RETRO.border : RETRO.borderNight;
  const shadowColor = isDay ? RETRO.shadow : RETRO.shadowNight;

  const [input, setInput] = useState('');
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [ttsError, setTtsError] = useState<string | null>(null);
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);

  // Subtle horizontal pixel cloud drift (stopped when Reduce Motion is enabled).
  const [cloudDrift] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (reduceMotion) {
      cloudDrift.setValue(0);
      return;
    }
    const useNative = Platform.OS !== 'web';
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(cloudDrift, { toValue: 18, duration: 5000, useNativeDriver: useNative }),
        Animated.timing(cloudDrift, { toValue: 0, duration: 5000, useNativeDriver: useNative }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [cloudDrift, reduceMotion]);

  useEffect(() => {
    return () => {
      stopAudioPlayback('chat');
    };
  }, []);

  const msgFont = isIndic ? font('regular') : PixelFonts.bodySemi;

  const handleSend = async (prompt?: string) => {
    const q = (prompt ?? input).trim();
    if (!q || chatLoading) return;
    if (!(await chat.send(q, appLanguage, share))) return;
    setShare(false);
    setInput('');
    setTimeout(() => scrollRef.current?.scrollToEnd({ animated: !reduceMotion }), 120);
  };

  const handleToggleSpeak = async (id: string, text: string) => {
    if (speakingId === id) {
      stopAudioPlayback('chat');
      setSpeakingId(null);
      return;
    }
    stopAudioPlayback();
    setTtsError(null);
    setSpeakingId(id);
    const res = await sarvamAi.speakText(text, appLanguage, () => {
      setSpeakingId((cur) => (cur === id ? null : cur));
    }, 'chat');
    if (!res.spoke) {
      setSpeakingId(cur => cur === id ? null : cur);
      if (res.error) setTtsError(res.error);
    }
  };

  return (
    <View style={[styles.screen, { backgroundColor: skyBg }]}>
      {/* Original pixel clouds drifting in the sky */}
      <View style={styles.skyLayer} pointerEvents="none">
        <Animated.View
          style={[
            styles.cloudPosA,
            { transform: [{ translateX: cloudDrift }] },
          ]}>
          <PixelCloud color={cloudColor} width={68} />
        </Animated.View>
        <Animated.View
          style={[
            styles.cloudPosB,
            {
              transform: [
                {
                  translateX: cloudDrift.interpolate({
                    inputRange: [0, 18],
                    outputRange: [12, -8],
                  }),
                },
              ],
            },
          ]}>
          <PixelCloud color={cloudColor} width={52} />
        </Animated.View>
        <View style={styles.cloudPosC}>
          <PixelCloud color={cloudColor} width={44} />
        </View>
      </View>

      <View style={styles.inner}>
        <View style={styles.loadingRow}>
          <Pressable disabled={chatLoading} onPress={() => { if (!history) void chat.refreshThreads(); setHistory(v => !v); }}>
            <Text style={{ color: isDay ? RETRO.ink : RETRO.white }}>History</Text>
          </Pressable>
          <Pressable disabled={chatLoading} onPress={() => { chat.startNew(); setHistory(false); setInput(''); setShare(false); }}>
            <Text style={{ color: isDay ? RETRO.ink : RETRO.white }}>New chat</Text>
          </Pressable>
          <Pressable disabled={chatLoading} accessibilityRole="checkbox" accessibilityState={{ checked: share }} onPress={() => setShare(v => !v)}>
            <Text style={{ color: isDay ? RETRO.ink : RETRO.white }}>{share ? '[x]' : '[ ]'} Share weekly summary for this reply</Text>
          </Pressable>
        </View>
        {history && <ScrollView style={{ maxHeight: 100 }}>
          {!chatState.threads.length && <Text style={{ color: isDay ? RETRO.ink : RETRO.white }}>No saved conversations.</Text>}
          {chatState.threads.map(t => <Pressable key={t.id} disabled={chatLoading} onPress={() => {
            void chat.open(t.id); setHistory(false); setInput(''); setShare(false);
          }}><Text style={{ color: isDay ? RETRO.ink : RETRO.white }}>{t.title || 'Conversation'}</Text></Pressable>)}
        </ScrollView>}
        {!!chatState.error && <Text accessibilityRole="alert" style={{ color: isDay ? RETRO.ink : RETRO.white }}>{chatState.error}</Text>}
        {ttsError ? (
          <View
            style={[
              styles.errBanner,
              { backgroundColor: RETRO.red, borderColor },
            ]}
            accessibilityRole="alert">
            <Text style={[styles.errText, { color: RETRO.white, fontFamily: msgFont }]}>
              {ttsError}
            </Text>
          </View>
        ) : null}

        {/* Scrollable chunky chat messages */}
        <ScrollView
          ref={scrollRef}
          style={styles.messagesScroll}
          contentContainerStyle={styles.messagesContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled">
          {chatState.messages.map((message, index) => {
            const msg = { id: `${chatState.id}:${index}`, role: message.role, text: message.content };
            if (msg.role === 'SYSTEM') {
              return (
                <View
                  key={msg.id}
                  style={[
                    styles.toolBadge,
                    {
                      backgroundColor: isDay ? RETRO.white : '#1A2452',
                      borderColor,
                    },
                  ]}>
                  <View style={[styles.toolSq, { backgroundColor: RETRO.green }]} />
                  <Text
                    style={[
                      styles.toolText,
                      { color: isDay ? RETRO.ink : RETRO.white, fontFamily: msgFont },
                    ]}>
                    {msg.text.replace(/get_workout_history\s*→?\s*/gi, 'History · ')}
                  </Text>
                </View>
              );
            }

            const isMe = msg.role === 'USER';
            const isSpeaking = speakingId === msg.id;

            return (
              <View
                key={msg.id}
                style={[styles.msgOuter, isMe ? styles.msgAlignRight : styles.msgAlignLeft]}>
                <View style={[styles.msgShadow, { backgroundColor: shadowColor }]} />
                <View
                  style={[
                    styles.msgFace,
                    {
                      backgroundColor: isMe ? RETRO.blue : RETRO.white,
                      borderColor,
                    },
                  ]}>
                  <Text
                    style={[
                      styles.msgText,
                      { color: RETRO.ink, fontFamily: msgFont },
                    ]}>
                    {msg.text.replace(/get_workout_history\s*→?\s*/gi, 'History · ')}
                  </Text>

                  {!isMe ? (
                    <View style={styles.replyFooter}>
                      <ChunkyPressable
                        bg={isSpeaking ? RETRO.green : RETRO.yellow}
                        borderColor={borderColor}
                        shadowColor={shadowColor}
                        onPress={() => void handleToggleSpeak(msg.id, msg.text)}
                        accessibilityLabel={isSpeaking ? 'Stop audio' : 'Play reply'}
                        faceStyle={styles.speakBtnFace}>
                        <PixelIcon name="speaker" size={14} color={RETRO.ink} />
                        <SpeakerEqualizer
                          playing={isSpeaking}
                          color={RETRO.ink}
                          reduceMotion={reduceMotion}
                        />
                        <Text style={[styles.speakLabel, { color: RETRO.ink }]}>
                          {isSpeaking ? 'STOP' : 'PLAY'}
                        </Text>
                      </ChunkyPressable>
                    </View>
                  ) : null}
                </View>
              </View>
            );
          })}

          {chatLoading ? (
            <View style={styles.loadingRow}>
              <PixelLoader size={7} color={RETRO.yellow} label="Thinking" />
              <Text
                style={[
                  styles.loadingText,
                  { color: isDay ? RETRO.ink : RETRO.white, fontFamily: msgFont },
                ]}>
                Thinking...
              </Text>
            </View>
          ) : null}
        </ScrollView>

        {/* Suggestion chips in ONE horizontal scrolling row */}
        <View style={styles.chipsWrap}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipsRow}>
            {QUICK_PROMPTS.map((p) => (
              <ChunkyPressable
                key={p}
                bg={RETRO.white}
                borderColor={borderColor}
                shadowColor={shadowColor}
                onPress={() => void handleSend(p)}
                faceStyle={styles.chipFace}>
                <Text
                  style={[
                    styles.chipText,
                    { color: RETRO.ink, fontFamily: msgFont },
                  ]}
                  numberOfLines={1}>
                  {p}
                </Text>
              </ChunkyPressable>
            ))}
          </ScrollView>
        </View>

        {/* Pinned bottom input row: text, pixel mic button (red), send arrow (green) */}
        <View style={styles.inputRow}>
          <View style={styles.inputBoxOuter}>
            <View
              pointerEvents="none"
              style={[styles.chunkyShadow, { backgroundColor: shadowColor }]}
            />
            <TextInput
              style={[
                styles.inputBox,
                {
                  backgroundColor: RETRO.white,
                  borderColor,
                  color: RETRO.ink,
                  fontFamily: msgFont,
                },
              ]}
              value={input}
              maxLength={2000}
              onChangeText={setInput}
              placeholder="Ask Coach..."
              placeholderTextColor="#64748B"
              returnKeyType="send"
              onSubmitEditing={() => void handleSend()}
            />
          </View>

          <ChunkyPressable
            bg={RETRO.red}
            borderColor={borderColor}
            shadowColor={shadowColor}
            onPress={() => {
              stopAudioPlayback('chat');
              setSpeakingId(null);
              router.push('/voicecoach');
            }}
            accessibilityLabel="Voice input"
            style={styles.iconBtnOuter}
            faceStyle={styles.iconBtnFace}>
            <PixelIcon name="mic" size={18} color={RETRO.white} />
          </ChunkyPressable>

          <ChunkyPressable
            bg={RETRO.green}
            borderColor={borderColor}
            shadowColor={shadowColor}
            onPress={() => void handleSend()}
            disabled={chatLoading}
            accessibilityLabel="Send message"
            style={styles.iconBtnOuter}
            faceStyle={styles.iconBtnFace}>
            <PixelIcon name="sendArrow" size={18} color={RETRO.ink} />
          </ChunkyPressable>
        </View>
      </View>

      {/* Thin original pixel ground strip above the tab bar */}
      <PixelGround isDay={isDay} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    position: 'relative',
  },
  skyLayer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    overflow: 'hidden',
  },
  cloudPosA: {
    position: 'absolute',
    top: 12,
    left: 16,
  },
  cloudPosB: {
    position: 'absolute',
    top: 66,
    right: 20,
  },
  cloudPosC: {
    position: 'absolute',
    top: 160,
    left: 120,
    opacity: 0.72,
  },
  inner: {
    flex: 1,
    maxWidth: 480,
    width: '100%',
    alignSelf: 'center',
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 10,
    gap: 8,
  },
  chunkyOuter: {
    position: 'relative',
    paddingRight: 4,
    paddingBottom: 4,
  },
  chunkyShadow: {
    position: 'absolute',
    top: 4,
    left: 4,
    right: 0,
    bottom: 0,
    borderRadius: 6,
  },
  chunkyFace: {
    borderWidth: 3,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sampleRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  sampleBadge: {
    borderWidth: 2,
    borderRadius: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  sampleText: {
    fontSize: 7.5,
    fontFamily: PixelFonts.pixel,
  },
  errBanner: {
    borderWidth: 3,
    borderRadius: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  errText: {
    fontSize: 12,
    lineHeight: 16,
  },
  messagesScroll: {
    flex: 1,
    minHeight: 0,
  },
  messagesContent: {
    gap: 12,
    paddingTop: 2,
    paddingBottom: 6,
    paddingRight: 4,
  },
  msgOuter: {
    position: 'relative',
    paddingRight: 4,
    paddingBottom: 4,
    maxWidth: '88%',
  },
  msgAlignRight: {
    alignSelf: 'flex-end',
  },
  msgAlignLeft: {
    alignSelf: 'flex-start',
  },
  msgShadow: {
    position: 'absolute',
    top: 4,
    left: 4,
    right: 0,
    bottom: 0,
    borderRadius: 6,
  },
  msgFace: {
    borderWidth: 3,
    borderRadius: 6,
    paddingHorizontal: 12,
    paddingVertical: 9,
    gap: 8,
  },
  msgText: {
    fontSize: 13.5,
    lineHeight: 19,
  },
  replyFooter: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  speakBtnFace: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  speakLabel: {
    fontSize: 7.5,
    fontFamily: PixelFonts.pixel,
  },
  eqRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 2,
    height: 12,
  },
  eqBar: {
    width: 3,
    borderRadius: 1,
  },
  toolBadge: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 2,
    borderRadius: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  toolSq: {
    width: 7,
    height: 7,
  },
  toolText: {
    fontSize: 11.5,
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 4,
  },
  loadingText: {
    fontSize: 12.5,
  },
  chipsWrap: {
    marginHorizontal: -14,
  },
  chipsRow: {
    paddingHorizontal: 14,
    gap: 8,
    paddingBottom: 6,
  },
  chipFace: {
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  chipText: {
    fontSize: 12,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: 8,
  },
  inputBoxOuter: {
    flex: 1,
    position: 'relative',
    paddingRight: 4,
    paddingBottom: 4,
  },
  inputBox: {
    position: 'relative',
    zIndex: 2,
    minHeight: 44,
    borderWidth: 3,
    borderRadius: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: Platform.OS === 'web' ? 16 : 13.5,
  },
  iconBtnOuter: {
    width: 48,
  },
  iconBtnFace: {
    flex: 1,
    minHeight: 44,
  },
  groundWrap: {
    borderTopWidth: 3,
    width: '100%',
  },
  groundRow: {
    flexDirection: 'row',
    width: '100%',
  },
});
