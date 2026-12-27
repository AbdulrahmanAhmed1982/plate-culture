import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import en, { type Dict } from './en';
import ar from './ar';
import pEn, { type ProDict } from './pro-en';
import pAr from './pro-ar';
import uEn, { type UxDict } from './ux-en';
import uAr from './ux-ar';
import aEn, { type AucDict } from './auc-en';
import aAr from './auc-ar';

export type Lang = 'ar' | 'en';
export const DEFAULT_LANG: Lang = 'ar';
const STORAGE_KEY = 'pc.lang';
const dicts: Record<Lang, Dict> = { ar, en };
const pro: Record<Lang, ProDict> = { ar: pAr, en: pEn };
const ux: Record<Lang, UxDict> = { ar: uAr, en: uEn };
const auc: Record<Lang, AucDict> = { ar: aAr, en: aEn };

function initialLang(): Lang {
  if (typeof window === 'undefined') return DEFAULT_LANG;
  const fromUrl = new URLSearchParams(window.location.search).get('lang');
  if (fromUrl === 'ar' || fromUrl === 'en') return fromUrl;
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === 'ar' || saved === 'en') return saved;
  } catch { /* storage unavailable */ }
  return DEFAULT_LANG;
}

interface Ctx { lang: Lang; dir: 'rtl' | 'ltr'; t: Dict; p: ProDict; u: UxDict; a: AucDict; setLang: (l: Lang) => void; toggle: () => void }
const I18nContext = createContext<Ctx | null>(null);

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(initialLang);
  const dir = lang === 'ar' ? 'rtl' : 'ltr';

  useEffect(() => {
    const el = document.documentElement;
    el.lang = lang;
    el.dir = dir;
    try { localStorage.setItem(STORAGE_KEY, lang); } catch { /* ignore */ }
  }, [lang, dir]);

  const setLang = useCallback((l: Lang) => setLangState(l), []);
  const toggle = useCallback(() => setLangState((l) => (l === 'ar' ? 'en' : 'ar')), []);
  const value = useMemo(() => ({ lang, dir, t: dicts[lang], p: pro[lang], u: ux[lang], a: auc[lang], setLang, toggle }) as Ctx, [lang, dir, setLang, toggle]);
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error('useI18n must be used inside I18nProvider');
  return ctx;
}

/** Simple "{name}" interpolation. */
export function fmt(s: string, vars: Record<string, string | number>): string {
  return s.replace(/\{(\w+)\}/g, (_, k) => (k in vars ? String(vars[k]) : `{${k}}`));
}
