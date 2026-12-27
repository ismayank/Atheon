import { useCallback } from 'react';
import { useJourney } from '@/context/journey-context';
import { SarvamLanguageCode } from '@/services/sarvam-ai';

import en from './en.json';
import hi from './locales/hi.json';
import ta from './locales/ta.json';
import te from './locales/te.json';
import kn from './locales/kn.json';
import bn from './locales/bn.json';
import mr from './locales/mr.json';
import gu from './locales/gu.json';
import ml from './locales/ml.json';
import pa from './locales/pa.json';
import od from './locales/od.json';

export type TranslationKey = keyof typeof en;

const DICTS: Record<SarvamLanguageCode, Record<string, string>> = {
  'en-IN': en,
  'hi-IN': hi,
  'ta-IN': ta,
  'te-IN': te,
  'kn-IN': kn,
  'bn-IN': bn,
  'mr-IN': mr,
  'gu-IN': gu,
  'ml-IN': ml,
  'pa-IN': pa,
  'od-IN': od,
};

export function translateKey(
  lang: SarvamLanguageCode,
  key: TranslationKey,
  fallback?: string,
): string {
  const dict = DICTS[lang] ?? en;
  return dict[key] ?? en[key] ?? fallback ?? key;
}

/**
 * Returns the appropriate Noto Sans family for Indian scripts (loaded in _layout.tsx),
 * or Inter for English.
 */
export function getScriptFont(
  lang: SarvamLanguageCode,
  weight: 'regular' | 'semi' | 'bold' = 'regular',
): string {
  const bold = weight === 'bold' || weight === 'semi';
  switch (lang) {
    case 'hi-IN':
    case 'mr-IN':
      return bold ? 'NotoSansDevanagari_600SemiBold' : 'NotoSansDevanagari_400Regular';
    case 'ta-IN':
      return bold ? 'NotoSansTamil_600SemiBold' : 'NotoSansTamil_400Regular';
    case 'te-IN':
      return bold ? 'NotoSansTelugu_600SemiBold' : 'NotoSansTelugu_400Regular';
    case 'kn-IN':
      return bold ? 'NotoSansKannada_600SemiBold' : 'NotoSansKannada_400Regular';
    case 'bn-IN':
      return bold ? 'NotoSansBengali_600SemiBold' : 'NotoSansBengali_400Regular';
    case 'gu-IN':
      return bold ? 'NotoSansGujarati_600SemiBold' : 'NotoSansGujarati_400Regular';
    case 'ml-IN':
      return bold ? 'NotoSansMalayalam_600SemiBold' : 'NotoSansMalayalam_400Regular';
    case 'pa-IN':
      return bold ? 'NotoSansGurmukhi_600SemiBold' : 'NotoSansGurmukhi_400Regular';
    case 'od-IN':
      return bold ? 'NotoSansOriya_600SemiBold' : 'NotoSansOriya_400Regular';
    default:
      return weight === 'bold'
        ? 'Inter_600SemiBold'
        : weight === 'semi'
          ? 'Inter_500Medium'
          : 'Inter_400Regular';
  }
}

export function useT() {
  const { appLanguage } = useJourney();
  const t = useCallback(
    (key: TranslationKey, fallback?: string) => translateKey(appLanguage, key, fallback),
    [appLanguage],
  );
  const font = useCallback(
    (weight: 'regular' | 'semi' | 'bold' = 'regular') => getScriptFont(appLanguage, weight),
    [appLanguage],
  );
  const isIndic = appLanguage !== 'en-IN';
  return { t, font, lang: appLanguage, isIndic };
}
