import type { Lang } from '../i18n';

export function formatPrice(value: number, lang: Lang): string {
  // Western digits in both languages keep plate numbers and prices unambiguous.
  const n = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 }).format(value);
  return lang === 'ar' ? `${n} درهم` : `AED ${n}`;
}

export function formatDate(iso: string, lang: Lang): string {
  const d = new Date(iso + 'T00:00:00');
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat(lang === 'ar' ? 'ar-AE-u-nu-latn' : 'en-GB', {
    day: 'numeric', month: 'long', year: 'numeric',
  }).format(d);
}
