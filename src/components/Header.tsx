import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { useI18n } from '../i18n';
import Logo from './Logo';
import Icon from './Icon';
import WhatsAppButton from './WhatsAppButton';
import { generalMessage } from '../utils/whatsapp';

export const NAV = [
  { to: '/numbers', key: 'numbers' },
  { to: '/wanted', key: 'wanted' },
  { to: '/matching', key: 'matching' },
  { to: '/studio', key: 'studio' },
  { to: '/how-it-works', key: 'how' },
  { to: '/contact', key: 'contact' },
] as const;

const DRAWER = [
  { to: '/', key: 'home' },
  ...NAV.slice(0, 4),
  { to: '/wanted/new', key: 'wantedNew' },
  { to: '/list-your-number', key: 'list' },
  { to: '/how-it-works', key: 'how' },
  { to: '/about', key: 'about' },
  { to: '/contact', key: 'contact' },
] as const;

export function LangButton({ className = 'lang-btn' }: { className?: string }) {
  const { t, lang, toggle } = useI18n();
  return (
    <button type="button" className={className} onClick={toggle} aria-label={t.switchToAria} lang={lang === 'ar' ? 'en' : 'ar'} data-testid="lang-toggle">
      <Icon name="globe" />
      <span className={lang === 'ar' ? 'en-font' : 'ar-font'}>{t.switchTo}</span>
    </button>
  );
}

export default function Header() {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();

  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : '';
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = ''; };
  }, [open]);

  return (
    <header className="site-header">
      <div className="container bar">
        <Logo label={`PLATE CULTURE — ${t.nav.home}`} />
        <nav className="main-nav" aria-label={t.nav.primary}>
          {NAV.map((n) => (
            <NavLink key={n.to} to={n.to} end={n.to === '/wanted'}>{t.nav[n.key]}</NavLink>
          ))}
        </nav>
        <div className="header-actions">
          <LangButton />
          <Link to="/list-your-number" className="btn btn-gold btn-sm header-cta">{t.nav.list}</Link>
          <button type="button" className="menu-btn" aria-label={t.nav.menu} aria-expanded={open} aria-controls="mobile-drawer" onClick={() => setOpen(true)} data-testid="menu-btn">
            <Icon name="menu" />
          </button>
        </div>
      </div>

      <div className={`drawer-backdrop${open ? ' open' : ''}`} onClick={() => setOpen(false)} aria-hidden="true" />
      <div className="drawer-wrap"><div id="mobile-drawer" className={`drawer${open ? ' open' : ''}`} role="dialog" aria-modal="true" aria-label={t.nav.menu} aria-hidden={!open}>
        <div className="drawer-head">
          <Logo />
          <button type="button" className="menu-btn" style={{ display: 'inline-flex' }} aria-label={t.nav.close} onClick={() => setOpen(false)} tabIndex={open ? 0 : -1}>
            <Icon name="close" />
          </button>
        </div>
        <nav aria-label={t.nav.primary}>
          {DRAWER.map((n) => (
            <NavLink key={n.to} to={n.to} end={n.to === '/' || n.to === '/wanted'} tabIndex={open ? 0 : -1}>
              {t.nav[n.key]}<Icon name="chevron" className="flip-rtl" />
            </NavLink>
          ))}
        </nav>
        <div className="drawer-foot">
          <WhatsAppButton text={generalMessage()} label={t.contact.whatsappCta} className="btn btn-wa btn-block" />
          <LangButton className="lang-btn" />
        </div>
      </div></div>
    </header>
  );
}
