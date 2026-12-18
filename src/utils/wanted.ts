import type { WantedRequest } from '../data/types';
import type { Dict } from '../i18n/en';
import { fmt, type Lang } from '../i18n';
import { formatPrice } from './format';

export function budgetText(w: Pick<WantedRequest, 'budgetMin' | 'budgetMax'>, t: Dict, lang: Lang) {
  const p = (n: number) => formatPrice(n, lang);
  if (w.budgetMin != null && w.budgetMax != null) {
    const n = (x: number) => new Intl.NumberFormat('en-US').format(x);
    return lang === 'ar' ? `${n(w.budgetMin)} – ${p(w.budgetMax)}` : `AED ${n(w.budgetMin)} – ${n(w.budgetMax)}`;
  }
  if (w.budgetMax != null) return fmt(t.wanted.budgetMax, { max: p(w.budgetMax) });
  if (w.budgetMin != null) return fmt(t.wanted.budgetMin, { min: p(w.budgetMin) });
  return t.wanted.budgetOpen;
}

/** "A · 77??" / "77??" / "Any number" */
export function lookingForText(w: Pick<WantedRequest, 'code' | 'pattern'>, t: Dict) {
  const pat = w.pattern || '';
  if (!w.code && !pat) return t.wanted.anyNumber;
  return [w.code, pat || '•••'].filter(Boolean).join(' · ');
}
