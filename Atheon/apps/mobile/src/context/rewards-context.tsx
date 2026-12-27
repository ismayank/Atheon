import React, { createContext, useContext, useEffect, useState } from 'react';
import { offlineStorage } from '@/services/storage';
import { useJourney } from './journey-context';

export type QuestItem = {
  id: string;
  title: string;
  xp: number;
  coins: number;
  done: boolean;
  kind: 'log_meal' | 'log_water' | 'log_session' | 'rest_day';
};

export type BadgeItem = {
  id: string;
  label: string;
  unlocked: boolean;
};

type RewardsState = {
  xp: number;
  coins: number;
  streakDays: number;
  restDayActive: boolean;
  quests: QuestItem[];
};

const DEFAULT_REWARDS: RewardsState = {
  xp: 0,
  coins: 0,
  streakDays: 0,
  restDayActive: false,
  quests: [
    { id: 'q-meal', title: 'Log a meal today', xp: 40, coins: 15, done: false, kind: 'log_meal' },
    { id: 'q-water', title: 'Log hydration', xp: 25, coins: 10, done: false, kind: 'log_water' },
    { id: 'q-session', title: 'Check in on training or rest', xp: 50, coins: 20, done: false, kind: 'log_session' },
  ],
};

type RewardsContextValue = {
  xp: number;
  level: number;
  xpInLevel: number;
  xpForNextLevel: number;
  coins: number;
  streakDays: number;
  restDayActive: boolean;
  quests: QuestItem[];
  badges: BadgeItem[];
  toastMsg: string | null;
  clearToast: () => void;
  showToast: (msg: string) => void;
  awardXP: (xpDelta: number, coinsDelta: number, reason: string) => void;
  completeQuest: (kind: QuestItem['kind']) => void;
  toggleRestDay: () => void;
  resetRewards: () => void;
};

const RewardsContext = createContext<RewardsContextValue | null>(null);

export function RewardsProvider({ children }: { children: React.ReactNode }) {
  const { authUser } = useJourney();
  return <AccountRewards key={authUser?.id ?? ''} owner={authUser?.id}>{children}</AccountRewards>;
}

function AccountRewards({ children, owner }: { children: React.ReactNode; owner?: string }) {
  const [state, setState] = useState<RewardsState>(DEFAULT_REWARDS);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!owner) return;
    let current = true;
    offlineStorage.getItem<RewardsState>(`rewards:${owner}`, DEFAULT_REWARDS).then((saved) => {
      if (current && saved && typeof saved.xp === 'number') setState(saved);
    });
    return () => { current = false; };
  }, [owner]);

  const showToast = (msg: string) => {
    setToastMsg(msg);
  };

  const persist = (next: RewardsState) => {
    setState(next);
    if (owner) offlineStorage.setItem(`rewards:${owner}`, next);
  };

  const awardXP = (xpDelta: number, coinsDelta: number, reason: string) => {
    const next: RewardsState = {
      ...state,
      xp: state.xp + xpDelta,
      coins: state.coins + coinsDelta,
    };
    persist(next);
    showToast(`+${xpDelta} XP · +${coinsDelta} coins · ${reason}`);
  };

  const completeQuest = (kind: QuestItem['kind']) => {
    const target = state.quests.find((q) => q.kind === kind);
    if (!target || target.done) return;
    const next: RewardsState = {
      ...state,
      xp: state.xp + target.xp,
      coins: state.coins + target.coins,
      quests: state.quests.map((q) => (q.kind === kind ? { ...q, done: true } : q)),
    };
    persist(next);
    showToast(`Quest done! +${target.xp} XP · +${target.coins} coins`);
  };

  const toggleRestDay = () => {
    const next: RewardsState = {
      ...state,
      restDayActive: !state.restDayActive,
    };
    persist(next);
    showToast(
      next.restDayActive
        ? 'Rest day active — your streak is protected'
        : 'Rest day ended',
    );
  };

  const xpForNextLevel = 200;
  const level = Math.floor(state.xp / xpForNextLevel) + 1;
  const xpInLevel = state.xp % xpForNextLevel;

  const badges: BadgeItem[] = [
    { id: 'b-first', label: 'First Log', unlocked: state.quests.some(q => q.done) },
    { id: 'b-streak', label: '5-Day Streak', unlocked: state.streakDays >= 5 },
    { id: 'b-quest', label: 'Quest Finisher', unlocked: state.quests.every((q) => q.done) },
    { id: 'b-rest', label: 'Rest Wise', unlocked: state.restDayActive },
  ];

  return (
    <RewardsContext.Provider
      value={{
        xp: state.xp,
        level,
        xpInLevel,
        xpForNextLevel,
        coins: state.coins,
        streakDays: state.streakDays,
        restDayActive: state.restDayActive,
        quests: state.quests,
        badges,
        toastMsg,
        clearToast: () => setToastMsg(null),
        showToast,
        awardXP,
        completeQuest,
        toggleRestDay,
        resetRewards: () => persist(DEFAULT_REWARDS),
      }}>
      {children}
    </RewardsContext.Provider>
  );
}

export function useRewards() {
  const ctx = useContext(RewardsContext);
  if (!ctx) throw new Error('useRewards must be used within RewardsProvider');
  return ctx;
}
