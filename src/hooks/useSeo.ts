import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { SITE } from '../config/site';
import { useI18n } from '../i18n';

function setMeta(attr: 'name' | 'property', key: string, value: string) {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!el) { el = document.createElement('meta'); el.setAttribute(attr, key); document.head.appendChild(el); }
  el.setAttribute('content', value);
}
function setLink(rel: string, href: string) {
  let el = document.head.querySelector<HTMLLinkElement>(`link[rel="${rel}"]`);
  if (!el) { el = document.createElement('link'); el.rel = rel; document.head.appendChild(el); }
  el.href = href;
}

export function absoluteUrl(path: string) {
  const base = (SITE.url || window.location.origin).replace(/\/$/, '');
  const b = import.meta.env.BASE_URL.replace(/\/$/, '');
  return `${base}${b}${path}`;
}

/** Updates title, description, canonical and Open Graph tags for client-side navigation. */
export function useSeo(title: string, description: string, opts: { noindex?: boolean } = {}) {
  const { pathname } = useLocation();
  const { lang } = useI18n();
  useEffect(() => {
    document.title = title;
    setMeta('name', 'description', description);
    setMeta('property', 'og:title', title);
    setMeta('property', 'og:description', description);
    setMeta('property', 'og:type', 'website');
    setMeta('property', 'og:site_name', SITE.name);
    setMeta('property', 'og:locale', lang === 'ar' ? 'ar_AE' : 'en_AE');
    setMeta('property', 'og:url', absoluteUrl(pathname));
    setMeta('property', 'og:image', absoluteUrl('/og-image.png'));
    setMeta('name', 'twitter:card', 'summary_large_image');
    setMeta('name', 'robots', opts.noindex ? 'noindex, nofollow' : 'index, follow');
    setLink('canonical', absoluteUrl(pathname));
  }, [title, description, pathname, lang, opts.noindex]);
}
