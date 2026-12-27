import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { useAccount } from './account-context';
import { conversation, createCoachApi } from '@/services/coach-api';
import { stopAudioPlayback } from '@/services/sarvam-ai';
import { offlineStorage } from '@/services/storage';

const initialReply = 'Ask a question or say a set like "Bench press 60 kg 8 reps". Pause to send, or interrupt anytime.';

function useReplyState() {
  const { request, session } = useAccount();
  const owner = session?.user.id;
  const chat = useMemo(() => {
    const key = `coach:selected:${owner}`;
    return conversation(createCoachApi(request), owner ? {
      read: () => offlineStorage.getItem<string | null>(key, null),
      write: id => offlineStorage.setItem(key, id),
    } : undefined);
  }, [owner, request]);
  const chatState = useSyncExternalStore(chat.subscribe, chat.snapshot, chat.snapshot);
  type VoiceText = { messages: typeof chatState.messages; text: string };
  const [localReply, setLocalReply] = useState<VoiceText>();
  const [localTranscript, setLocalTranscript] = useState<VoiceText>();
  const setReplyText = useCallback((text: string) => setLocalReply({ messages: chat.snapshot().messages, text }), [chat]);
  const setTranscript = useCallback((text: string) => setLocalTranscript({ messages: chat.snapshot().messages, text }), [chat]);
  const recent = useMemo(() => [...chatState.messages].reverse(), [chatState.messages]);
  const replyText = localReply?.messages === chatState.messages ? localReply.text
    : recent.find(m => m.role === 'ASSISTANT')?.content ?? initialReply;
  const transcript = localTranscript?.messages === chatState.messages ? localTranscript.text
    : recent.find(m => m.role === 'USER')?.content ?? '';
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [thinking, setThinking] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [cachedAudio, setCachedAudio] = useState<{ text: string; lang: string; audioBase64: string } | null>(null);
  const turnIdRef = useRef(0);
  useEffect(() => () => {
    turnIdRef.current += 1;
    stopAudioPlayback('voice');
  }, []);
  return { chat, chatState, replyText, setReplyText, transcript, setTranscript, isSpeaking, setIsSpeaking, thinking, setThinking,
    errorMsg, setErrorMsg, cachedAudio, setCachedAudio, turnIdRef };
}

const VoiceReply = createContext<ReturnType<typeof useReplyState> | null>(null);
export function VoiceReplyProvider({ children }: { children: React.ReactNode }) {
  const reply = useReplyState();
  return <VoiceReply.Provider value={reply}>{children}</VoiceReply.Provider>;
}
export function useVoiceReply() {
  const reply = useContext(VoiceReply);
  if (!reply) throw new Error('VoiceReplyProvider is required.');
  return reply;
}
