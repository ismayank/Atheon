import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { accountDate, nextAccountDay } from '@/services/account-day';

export function useAccountDay(timezone: string | null) {
  const [, tick] = useState(0);
  const date = accountDate(timezone);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const refresh = () => {
      clearTimeout(timer);
      tick(n => n + 1);
      const now = Date.now();
      timer = setTimeout(refresh, nextAccountDay(timezone, now) - now);
    };
    refresh();
    const listener = AppState.addEventListener('change', state => { if (state === 'active') refresh(); });
    return () => { clearTimeout(timer); listener.remove(); };
  }, [timezone]);
  return date;
}
