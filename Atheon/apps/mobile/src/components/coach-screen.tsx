import { useEffect, useRef, useState } from 'react';
import { Switch, Text, View } from 'react-native';
import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { useIsFocused, useLocalSearchParams, useRouter } from 'expo-router';
import { JourneyShell } from '@/components/journey-shell';
import { GameButton, ScreenCard, ScreenLabel, ScreenSub, ScreenTitle, ScreenTopRow } from '@/components/journey-ui';
import { useTheme } from '@/context/theme-context';
import { useAccount } from '@/context/account-context';
import { useLiveAudio } from '@/hooks/use-live-audio';
import type { Message, Thread, VoiceLanguage } from '@/services/sarvam-ai';
import { Action, Draft, MicControls, Status, styles, useCoachAction, useCoachApi } from './coach-controls';

export function CoachScreen({ voice }: { voice: boolean }) {
  const { session } = useAccount();
  const params = useLocalSearchParams<{ conversationId?: string }>();
  return session ? <FocusedConversation key={`${session.user.id}:${params.conversationId ?? ''}`}
    voice={voice} initialId={params.conversationId} /> : null;
}

function FocusedConversation({ voice, initialId }: { voice: boolean; initialId?: string }) {
  const focused = useIsFocused();
  const selected = useRef(initialId);
  return focused ? <Conversation voice={voice} selected={selected} /> : null;
}

function Conversation({ voice, selected }: { voice: boolean; selected: { current: string | undefined } }) {
  const [initialId] = useState(selected.current);
  const api = useCoachApi();
  const router = useRouter();
  const { palette } = useTheme();
  const { busy, error, run, mounted } = useCoachAction();
  const audio = useLiveAudio();
  const player = useAudioPlayer();
  const playback = useAudioPlayerStatus(player);
  const cached = useRef<{ text: string; language: VoiceLanguage } | null>(null);
  const [language, setLanguage] = useState<VoiceLanguage>('en-IN');
  const [threads, setThreads] = useState<Thread[]>([]);
  const [id, setId] = useState<string>();
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState('');
  const [summary, setSummary] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [loaded, setLoaded] = useState(!initialId);
  const locked = !!busy || audio.recording;

  useEffect(() => {
    void run('Loading conversations…', async () => {
      setThreads(await api.threads());
      if (initialId) {
        const thread = await api.history(initialId);
        setMessages(thread.messages);
        setId(thread.id);
        setLoaded(true);
      }
    });
  }, [api, initialId, run]);

  function select(thread?: Thread) {
    void run(thread ? 'Opening conversation…' : 'New conversation…', async () => {
      player.pause();
      const detail = thread ? await api.history(thread.id) : undefined;
      setId(detail?.id);
      selected.current = detail?.id;
      setMessages(detail?.messages ?? []);
      setDraft('');
      setSummary(false);
      setLoaded(true);
      setShowHistory(false);
      cached.current = null;
    });
  }

  async function play(text: string) {
    if (text.length > 2500) throw new Error('This reply exceeds the speech service’s 2,500-character limit.');
    if (cached.current?.text === text && cached.current.language === language) {
      await player.seekTo(0);
    } else {
      const source = await api.speech(text, language);
      if (!mounted.current) return;
      player.replace(source);
      cached.current = { text, language };
    }
    if (mounted.current) player.play();
  }

  function send() {
    const prompt = draft.trim();
    if (!prompt || locked || !loaded) return;
    void run('Sending to coach…', async () => {
      if (prompt.length > 2000) throw new Error('Shorten your message to 2,000 characters.');
      player.pause();
      const response = await api.chat(prompt, id, summary);
      selected.current = response.conversationId;
      if (!mounted.current) return;
      setId(response.conversationId);
      setMessages(prev => [...prev, { role: 'USER', content: prompt }, { role: 'ASSISTANT', content: response.reply }]);
      setThreads(prev => [
        prev.find(t => t.id === response.conversationId) ?? { id: response.conversationId, title: prompt.slice(0, 100) },
        ...prev.filter(t => t.id !== response.conversationId),
      ]);
      setDraft('');
      setSummary(false);
      if (voice) await play(response.reply);
    });
  }

  function record() {
    void run(audio.recording ? 'Transcribing…' : 'Opening microphone…', async () => {
      player.pause();
      if (!audio.recording) {
        await audio.start();
        setDraft('');
        return;
      }
      const capture = await audio.finish();
      if (mounted.current) setDraft(await api.transcribe(capture, language));
    });
  }

  const lastReply = [...messages].reverse().find(m => m.role === 'ASSISTANT')?.content;
  return <JourneyShell stepNumber={voice ? '15' : '14'}>
    <ScreenTopRow left="Atheon coach" right={voice ? 'Voice' : 'Chat'} />
    <ScreenTitle>{threads.find(t => t.id === id)?.title ?? (id ? 'Conversation' : 'New conversation')}</ScreenTitle>
    <View style={styles.row}>
      <Action label="History" disabled={locked} selected={showHistory} onPress={() => {
        if (showHistory) return setShowHistory(false);
        void run('Loading history…', async () => { setThreads(await api.threads()); setShowHistory(true); });
      }} />
      <Action label="New chat" disabled={locked} onPress={() => select()} />
      <Action label={voice ? 'Text coach' : 'Voice coach'} disabled={locked} onPress={() =>
        router.push({ pathname: voice ? '/coach' : '/voicecoach', params: id ? { conversationId: id } : {} })} />
    </View>
    {showHistory && <ScreenCard>
      {!threads.length && <ScreenSub>No saved conversations.</ScreenSub>}
      {threads.map(t => <Action key={t.id} label={t.title} selected={id === t.id} disabled={locked} onPress={() => select(t)} />)}
    </ScreenCard>}
    {messages.map((m, n) => <ScreenCard key={`${id}:${n}`}>
      <Text style={{ color: palette.muted, fontWeight: '700' }}>{m.role === 'USER' ? 'You' : m.role === 'ASSISTANT' ? 'Coach' : 'System'}</Text>
      <Text selectable style={{ color: palette.text }}>{m.content}</Text>
    </ScreenCard>)}
    <ScreenCard style={{ gap: 10 }}>
      <ScreenLabel>Message draft</ScreenLabel>
      {voice && <>
        <ScreenSub>Stopping a recording sends the audio to Sarvam for transcription. Review the text before sending your message.</ScreenSub>
        <MicControls orb audio={audio} language={language} changeLanguage={setLanguage} onPress={record} busy={!!busy} />
      </>}
      <Draft disabled={locked} maxLength={2000} placeholder={voice ? 'Review your transcript or type a message' : 'Ask the coach'} value={draft} onChangeText={setDraft} />
      <ScreenSub>Sent messages are saved to your account.</ScreenSub>
      <View style={[styles.row, { alignItems: 'center' }]}>
        <Switch accessibilityLabel="Share my seven-day summary with Sarvam for this reply" value={summary} onValueChange={setSummary} disabled={locked} />
        <View style={{ flex: 1 }}><ScreenLabel>Share weekly summary</ScreenLabel>
          <ScreenSub>{summary ? 'Your seven-day summary will be sent to Sarvam for this reply only.' : 'Off · Your seven-day summary will not be shared for this reply.'}</ScreenSub></View>
      </View>
      <GameButton label="Send message" disabled={locked || !loaded || !draft.trim()} onPress={send} />
    </ScreenCard>
    {lastReply && <Action label={playback.playing ? 'Pause playback' : 'Play latest reply'} disabled={locked}
      onPress={() => playback.playing ? player.pause() : void run('Preparing audio…', () => play(lastReply))} />}
    <Status busy={busy} error={error || (playback.error ? 'Audio playback failed. Tap play to retry.' : '')} />
  </JourneyShell>;
}
