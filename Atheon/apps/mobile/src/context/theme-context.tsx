import React, { createContext, useContext, useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';
import { getPalette, PixelPalette, ThemeMode } from '@/constants/journey-theme';
import { offlineStorage } from '@/services/storage';

type ThemeContextValue = {
  mode: ThemeMode;
  palette: PixelPalette;
  setMode: (mode: ThemeMode) => void;
  toggleMode: () => void;
  hapticsEnabled: boolean;
  setHapticsEnabled: (v: boolean) => void;
  soundEnabled: boolean;
  setSoundEnabled: (v: boolean) => void;
  reduceMotion: boolean;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function PixelThemeProvider({ children }: { children: React.ReactNode }) {
  const [mode, setModeState] = useState<ThemeMode>('night');
  const [hapticsEnabled, setHapticsState] = useState(true);
  const [soundEnabled, setSoundState] = useState(false); // off by default
  // Avoid playing motion before the system preference is known.
  const [reduceMotion, setReduceMotion] = useState(true);

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setReduceMotion).catch(() => {});
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion);
    offlineStorage.getItem<{ mode?: ThemeMode; haptics?: boolean; sound?: boolean }>('prefs', {}).then((p) => {
      if (p.mode === 'night' || p.mode === 'day') setModeState(p.mode);
      if (typeof p.haptics === 'boolean') setHapticsState(p.haptics);
      if (typeof p.sound === 'boolean') setSoundState(p.sound);
    });
    return () => sub?.remove();
  }, []);

  const persist = (nextMode: ThemeMode, nextHaptics: boolean, nextSound: boolean) => {
    offlineStorage.setItem('prefs', { mode: nextMode, haptics: nextHaptics, sound: nextSound });
  };

  const setMode = (m: ThemeMode) => {
    setModeState(m);
    persist(m, hapticsEnabled, soundEnabled);
  };

  const setHapticsEnabled = (v: boolean) => {
    setHapticsState(v);
    persist(mode, v, soundEnabled);
  };

  const setSoundEnabled = (v: boolean) => {
    setSoundState(v);
    persist(mode, hapticsEnabled, v);
  };

  return (
    <ThemeContext.Provider
      value={{
        mode,
        palette: getPalette(mode),
        setMode,
        toggleMode: () => setMode(mode === 'night' ? 'day' : 'night'),
        hapticsEnabled,
        setHapticsEnabled,
        soundEnabled,
        setSoundEnabled,
        reduceMotion,
      }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used within PixelThemeProvider');
  return ctx;
}
