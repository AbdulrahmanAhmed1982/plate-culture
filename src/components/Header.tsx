import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, m } from 'framer-motion';
import { useI18n } from '../i18n';
import { useAuth } from '../services/auth';
import { useUnread } from '../services/market';
import Logo from './Logo';
import Icon, { type IconName } from './Icon';
import SearchOverlay from './SearchOverlay';

type ProNav = keyof ReturnType<typeof useI18n>['p']['nav'];

export const NAV: { to: string; key: ProNav }[] = [
  { to: '/numbers', key: 'explore' },
  { to: '/auctions', key: 'auctions' },
  { to: '/list-your-number', key: 'sell' },
  { to: '/find-my-number', key: 'find' },
  { to: '/how-it-works', key: 'how' },
  { to: '/about', key: 'about' },
];

export const MORE: { to: string; key: ProNav; icon: IconName }[] = [
  { to: '/valuation', key: 'valuation', icon: 'gem' },
  { to: '/studio', key: 'draw', icon: 'pen' },
  { to: '/wanted', key: 'wanted', icon: 'search' },
  { to: '/matching', key: 'matching', icon: 'layers' },
  { to: '/compare', key: 'compare', icon: 'scale' },
  { to: '/sold', key: 'sold', icon: 'archive' },
  { to: '/insights', key: 'insights', icon: 'book' },
  { to: '/faq', key: 'faq', icon: 'info' },
  { to: '/contact', key: 'contact', icon: 'mail' },
];

export function LangButton({ className = 'lang-btn' }: { className?: string }) {
  const { t, lang, toggle } = useI18n();
  return (
    <button type="button" className={className} onClick={toggle} aria-label={t.switchToAria} lang={lang === 'ar' ? 'en' : 'ar'} data-testid="lang-toggle">
      <Icon name="globe" />
      <span className={lang === 'ar' ? 'en-font' : 'ar-font'}>{t.switchTo}</span>
    </button>
  );
}

function useClickAway(open: boolean, close: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) close(); };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close();
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey); };
  }, [open, close]);
  return ref;
}

const dd = { initial: { opacity: 0, y: -6, scale: 0.98 }, animate: { opacity: 1, y: 0, scale: 1 }, exit: { opacity: 0, y: -6, scale: 0.98 }, transition: { duration: 0.18, ease: [0.16, 1, 0.3, 1] } } as const;

function MoreMenu() {
  const { p } = useI18n();
  const [open, setOpen] = useState(false);
  const ref = useClickAway(open, () => setOpen(false));
  const { pathname } = useLocation();
  useEffect(() => setOpen(false), [pathname]);
  return (
    <div className="dd" ref={ref}>
      <button type="button" className="nav-more" aria-expanded={open} aria-haspopup="true" onClick={() => setOpen((o) => !o)} data-testid="more-btn">
        {p.nav.more}<Icon name="chevron" className="rot" />
      </button>
      <AnimatePresence>
        {open && (
          <m.div className="dd-panel more-panel" {...dd} role="menu">
            <p className="dd-title">{p.nav.moreLead}</p>
            <div className="more-grid">
              {MORE.map((x) => (
                <Link key={x.to} to={x.to} role="menuitem" className="more-item"><Icon name={x.icon} /><span>{p.nav[x.key]}</span></Link>
              ))}
            </div>
          </m.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function UserMenu() {
  const { p } = useI18n();
  const { user, logout } = useAuth();
  const unread = useUnread(user?.id);
  const [open, setOpen] = useState(false);
  const ref = useClickAway(open, () => setOpen(false));
  const nav = useNavigate();
  const { pathname } = useLocation();
  useEffect(() => setOpen(false), [pathname]);

  if (!user) {
    return (
      <div className="auth-links">
        <Link to="/login" className="hdr-link" data-testid="login-link">{p.nav.login}</Link>
        <Link to="/register" className="btn btn-gold btn-sm" data-testid="register-link">{p.nav.register}</Link>
      </div>
    );
  }
  return (
    <div className="dd" ref={ref}>
      <button type="button" className="user-btn" aria-expanded={open} aria-haspopup="true" onClick={() => setOpen((o) => !o)} aria-label={p.nav.account} data-testid="user-menu">
        <span className="avatar" aria-hidden="true">{user.name.trim().charAt(0).toUpperCase()}</span>
        {unread > 0 && <span className="dot" aria-label={`${unread} ${p.nav.notifications}`}>{unread > 9 ? '9+' : unread}</span>}
      </button>
      <AnimatePresence>
        {open && (
          <m.div className="dd-panel user-panel" {...dd} role="menu">
            <div className="up-head"><b>{user.name}</b><span>{p.auth.roles[user.role]}</span></div>
            <Link role="menuitem" to="/account"><Icon name="user" />{p.nav.account}</Link>
            <Link role="menuitem" to="/account?tab=alerts"><Icon name="bell" />{p.nav.notifications}{unread > 0 && <em>{unread}</em>}</Link>
            <Link role="menuitem" to="/account?tab=wishlist"><Icon name="heart" />{p.account.tabs.wishlist}</Link>
            {user.role === 'admin' && <Link role="menuitem" to="/admin" data-testid="admin-link"><Icon name="chart" />{p.nav.admin}</Link>}
            <button role="menuitem" type="button" onClick={() => { logout(); nav('/'); }} data-testid="logout-btn"><Icon name="logout" />{p.nav.logout}</button>
          </m.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default function Header() {
  const { t, p } = useI18n();
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const { pathname } = useLocation();
  const overHero = pathname === '/';

  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);
  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : '';
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = ''; };
  }, [open]);

  return (
    <header className={`site-header${scrolled ? ' scrolled' : ''}${overHero && !scrolled ? ' over-hero' : ''}`}>
      <div className="container bar">
        <Logo label={`PLATE CULTURE — ${t.nav.home}`} />
        <nav className="main-nav" aria-label={t.nav.primary}>
          {NAV.map((n) => <NavLink key={n.to} to={n.to}>{p.nav[n.key]}</NavLink>)}
          <MoreMenu />
        </nav>
        <div className="header-actions">
          <button type="button" className="icon-btn" aria-label={p.nav.search} onClick={() => setSearchOpen(true)} data-testid="search-btn"><Icon name="search" /></button>
          <LangButton />
          <UserMenu />
          <button type="button" className="menu-btn" aria-label={t.nav.menu} aria-expanded={open} aria-controls="mobile-drawer" onClick={() => setOpen(true)} data-testid="menu-btn">
            <Icon name="menu" />
          </button>
        </div>
      </div>

      <SearchOverlay open={searchOpen} onClose={() => setSearchOpen(false)} />

      <div className={`drawer-backdrop${open ? ' open' : ''}`} onClick={() => setOpen(false)} aria-hidden="true" />
      <div className="drawer-wrap"><div id="mobile-drawer" className={`drawer${open ? ' open' : ''}`} role="dialog" aria-modal="true" aria-label={t.nav.menu} aria-hidden={!open}>
        <div className="drawer-head">
          <Logo />
          <button type="button" className="menu-btn" style={{ display: 'inline-flex' }} aria-label={t.nav.close} onClick={() => setOpen(false)} tabIndex={open ? 0 : -1}>
            <Icon name="close" />
          </button>
        </div>
        <nav aria-label={t.nav.primary}>
          <NavLink to="/" end tabIndex={open ? 0 : -1}>{p.nav.home}<Icon name="chevron" className="flip-rtl" /></NavLink>
          {NAV.map((n, i) => (
            <NavLink key={n.to} to={n.to} tabIndex={open ? 0 : -1} style={{ transitionDelay: open ? `${60 + i * 35}ms` : '0ms' }}>
              {p.nav[n.key]}<Icon name="chevron" className="flip-rtl" />
            </NavLink>
          ))}
          <p className="drawer-sub">{p.nav.moreLead}</p>
          <div className="drawer-grid">
            {MORE.map((x) => <NavLink key={x.to} to={x.to} tabIndex={open ? 0 : -1}><Icon name={x.icon} />{p.nav[x.key]}</NavLink>)}
          </div>
        </nav>
        <div className="drawer-foot">
          {user ? (
            <Link to="/account" className="btn btn-gold btn-block" tabIndex={open ? 0 : -1}><Icon name="user" />{p.nav.account}</Link>
          ) : (
            <div className="row2">
              <Link to="/login" className="btn btn-ghost-light" tabIndex={open ? 0 : -1}>{p.nav.login}</Link>
              <Link to="/register" className="btn btn-gold" tabIndex={open ? 0 : -1}>{p.nav.register}</Link>
            </div>
          )}
          <LangButton className="lang-btn" />
        </div>
      </div></div>
    </header>
  );
}
