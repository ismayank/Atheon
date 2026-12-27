import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { dailyQuestsApi, type DailyQuest, type DailyQuests } from '@/services/api-hooks';
import { offlineStorage } from '@/services/storage';
import { useJourney } from './journey-context';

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
};

const DEFAULT_REWARDS: RewardsState = {
  xp: 0,
  coins: 0,
  streakDays: 0,
  restDayActive: false,
};

type RewardsContextValue = {
  xp: number;
  level: number;
  xpInLevel: number;
  xpForNextLevel: number;
  coins: number;
  streakDays: number;
  restDayActive: boolean;
  quests: DailyQuest[];
  questError: string;
  reloadQuests: () => void;
  badges: BadgeItem[];
  toastMsg: string | null;
  clearToast: () => void;
  showToast: (msg: string) => void;
  awardXP: (xpDelta: number, coinsDelta: number, reason: string) => void;
  completeQuest: (kind: DailyQuest['kind']) => Promise<void>;
  toggleRestDay: () => void;
  resetRewards: () => void;
};

const RewardsContext = createContext<RewardsContextValue | null>(null);

export function RewardsProvider({ children }: { children: React.ReactNode }) {
  const { authUser, authTokens, onboarding } = useJourney();
  const token = onboarding.phase === 'complete' ? authTokens?.accessToken : undefined;
  return <AccountRewards key={authUser?.id ?? ''} owner={authUser?.id} token={token}>{children}</AccountRewards>;
}

function AccountRewards({ children, owner, token }: { children: React.ReactNode; owner?: string; token?: string }) {
  const [state, setState] = useState<RewardsState>(DEFAULT_REWARDS);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [daily, setDaily] = useState<DailyQuests | null>(null);
  const [questError, setQuestError] = useState('');
  const [revision, setRevision] = useState(0);
  const reloadQuests = useCallback(() => setRevision(n => n + 1), []);
  useEffect(() => {
    if (!token) return;
    let current = true;
    dailyQuestsApi.read(token).then(result => {
      if (current) { setDaily(result); setQuestError(''); }
    }).catch((e: unknown) => {
      if (current) setQuestError(e instanceof Error ? e.message : 'Could not load daily quests.');
    });
    return () => { current = false; };
  }, [token, revision]);

  useEffect(() => {
    const listener = AppState.addEventListener('change', status => {
      if (status === 'active') reloadQuests();
    });
    return () => listener.remove();
  }, [reloadQuests]);

  const resetsAt = daily?.resetsAt;
  useEffect(() => {
    if (!resetsAt) return;
    const timer = setTimeout(() => {
      setDaily(null);
      reloadQuests();
    }, Math.max(0, Date.parse(resetsAt) - Date.now()) + 100);
    return () => clearTimeout(timer);
  }, [resetsAt, reloadQuests]);

  useEffect(() => {
    if (!owner) return;
    let current = true;
    offlineStorage.getItem<RewardsState & { quests?: DailyQuest[] }>(`rewards:${owner}`, DEFAULT_REWARDS).then((saved) => {
      if (!current || !saved || typeof saved.xp !== 'number') return;
      // Legacy checkmarks have no date. Preserve non-quest bonuses, not unverified daily completions.
      const oldQuests = saved.quests?.filter(q => q.done) ?? [];
      setState({
        xp: Math.max(0, saved.xp - oldQuests.reduce((n, q) => n + q.xp, 0)),
        coins: Math.max(0, saved.coins - oldQuests.reduce((n, q) => n + q.coins, 0)),
        streakDays: saved.streakDays, restDayActive: saved.restDayActive,
      });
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

  const quests = daily?.quests ?? [];
  const completeQuest = async (kind: DailyQuest['kind']) => {
    const target = quests.find(q => q.kind === kind);
    if (!daily || !target || !token) { showToast('Daily quests are unavailable. Reload them on Home.'); return; }
    if (target.done) return;
    try {
      const { awarded } = await dailyQuestsApi.complete(token, daily.date, kind);
      if (awarded) showToast(`Quest done! +${target.xp} XP · +${target.coins} coins`);
    } catch (e) {
      showToast(e instanceof Error ? e.message : 'Could not save this quest. Try again.');
    }
    reloadQuests();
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
  const xp = state.xp + (daily?.xp ?? 0);
  const level = Math.floor(xp / xpForNextLevel) + 1;
  const xpInLevel = xp % xpForNextLevel;

  const badges: BadgeItem[] = [
    { id: 'b-first', label: 'First Log', unlocked: (daily?.xp ?? 0) > 0 },
    { id: 'b-streak', label: '5-Day Streak', unlocked: state.streakDays >= 5 },
    { id: 'b-quest', label: 'Quest Finisher', unlocked: quests.length > 0 && quests.every((q) => q.done) },
    { id: 'b-rest', label: 'Rest Wise', unlocked: state.restDayActive },
  ];

  return (
    <RewardsContext.Provider
      value={{
        xp,
        level,
        xpInLevel,
        xpForNextLevel,
        coins: state.coins + (daily?.coins ?? 0),
        streakDays: state.streakDays,
        restDayActive: state.restDayActive,
        quests,
        questError,
        reloadQuests,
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
