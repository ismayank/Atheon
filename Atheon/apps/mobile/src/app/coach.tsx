import React, { useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';

import { JourneyShell } from '@/components/journey-shell';
import { ScreenChip, ScreenTopRow } from '@/components/journey-ui';
import { JourneyColors, JourneyFonts, JourneyRadii } from '@/constants/journey-theme';
import { useJourney } from '@/context/journey-context';

const QUICK_PROMPTS = [
  'Make a diet plan for dinner',
  'How much protein left?',
  'Check my steps',
  'Sleep & readiness?',
];

export default function AICoachChatScreen() {
  const router = useRouter();
  const { chatMessages, chatLoading, sendCoachMessage } = useJourney();
  const [input, setInput] = useState('');

  const handleSend = async (prompt?: string) => {
    const q = (prompt ?? input).trim();
    if (!q || chatLoading) return;
    setInput('');
    await sendCoachMessage(q);
  };

  return (
    <JourneyShell stepNumber="14">
      <ScreenTopRow left="ATEHON Coach" right="Sarvam 105B" />

      <View style={styles.messages}>
        {chatMessages.map((msg) => {
          if (msg.role === 'tool') {
            return (
              <View key={msg.id} style={styles.toolPill}>
                <View style={styles.toolDot} />
                <Text style={styles.toolText}>{msg.text}</Text>
              </View>
            );
          }
          const isMe = msg.role === 'user';
          return (
            <View key={msg.id} style={isMe ? styles.msgMe : styles.msgAi}>
              <Text style={isMe ? styles.msgMeText : styles.msgAiText}>{msg.text}</Text>
            </View>
          );
        })}
        {chatLoading ? (
          <View style={styles.loadingRow}>
            <ActivityIndicator size="small" color={JourneyColors.emerald} />
            <Text style={styles.loadingText}>Reading live app data...</Text>
          </View>
        ) : null}
      </View>

      <View style={styles.chips}>
        {QUICK_PROMPTS.map((p) => (
          <ScreenChip
            key={p}
            label={p}
            active
            color={JourneyColors.emerald}
            onPress={() => handleSend(p)}
          />
        ))}
      </View>

      <View style={styles.spacer} />

      <View style={styles.askRow}>
        <TextInput
          style={styles.askInput}
          value={input}
          onChangeText={setInput}
          placeholder="Ask ATEHON about your data..."
          placeholderTextColor={JourneyColors.textSubtle}
          returnKeyType="send"
          onSubmitEditing={() => handleSend()}
        />
        <Pressable onPress={() => handleSend()} style={styles.sendBtn}>
          <Text style={styles.sendText}>Send</Text>
        </Pressable>
        <Pressable onPress={() => router.push('/voicecoach')} style={styles.voiceBtn}>
          <Text style={styles.voiceText}>Mic</Text>
        </Pressable>
      </View>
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
    backgroundColor: JourneyColors.emerald,
  },
  msgMeText: {
    fontSize: 13.5,
    lineHeight: 19,
    color: '#0E1230',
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
    backgroundColor: JourneyColors.card,
    borderWidth: 1,
    borderColor: JourneyColors.border,
  },
  msgAiText: {
    fontSize: 13.5,
    lineHeight: 19,
    color: JourneyColors.text,
    fontFamily: JourneyFonts.sans,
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
    borderColor: JourneyColors.borderStrong,
    backgroundColor: JourneyColors.cardSoft,
  },
  toolDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: JourneyColors.emerald,
  },
  toolText: {
    fontSize: 10.5,
    fontWeight: '600',
    color: JourneyColors.textMuted,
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
    color: JourneyColors.textMuted,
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
    borderRadius: JourneyRadii.pill,
    borderWidth: 1,
    borderColor: JourneyColors.borderStrong,
    backgroundColor: JourneyColors.card,
  },
  askInput: {
    flex: 1,
    fontSize: 13.5,
    color: JourneyColors.text,
    paddingHorizontal: 6,
    paddingVertical: 6,
    fontFamily: JourneyFonts.sans,
  },
  sendBtn: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: JourneyRadii.pill,
    backgroundColor: JourneyColors.emerald,
  },
  sendText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0E1230',
  },
  voiceBtn: {
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: JourneyRadii.pill,
    backgroundColor: JourneyColors.cardSoft,
    borderWidth: 1,
    borderColor: JourneyColors.borderStrong,
  },
  voiceText: {
    fontSize: 12,
    fontWeight: '700',
    color: JourneyColors.cyan,
  },
});
