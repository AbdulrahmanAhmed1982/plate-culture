import type { Lang } from '../i18n';

/** null = the seller chose "price on request". */
export function formatPrice(value: number | null, lang: Lang): string {
  if (value == null) return lang === 'ar' ? 'السعر عند الطلب' : 'Price on request';
  // Western digits in both languages keep plate numbers and prices unambiguous.
  const n = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 }).format(value);
  return lang === 'ar' ? `${n} درهم` : `AED ${n}`;
}

/** Same, for use after the words "asking price". */
export const formatPriceInline = (value: number | null, lang: Lang): string =>
  value == null ? (lang === 'ar' ? 'عند الطلب' : 'on request') : formatPrice(value, lang);

export function formatDate(iso: string, lang: Lang): string {
  const d = new Date(iso + 'T00:00:00');
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat(lang === 'ar' ? 'ar-AE-u-nu-latn' : 'en-GB', {
    day: 'numeric', month: 'long', year: 'numeric',
  }).format(d);
}
