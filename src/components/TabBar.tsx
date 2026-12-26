import { useEffect } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { useI18n } from '../i18n';
import { useAuth } from '../services/auth';
import Icon, { type IconName } from './Icon';

/** Phone navigation, within reach of the thumb. A plate page shows its own price and enquiry bar instead. */
export default function TabBar() {
  const { u } = useI18n();
  const { user } = useAuth();
  const { pathname } = useLocation();
  const hidden = /^\/numbers\/./.test(pathname);
  useEffect(() => { document.body.classList.toggle('has-tabbar', !hidden); return () => document.body.classList.remove('has-tabbar'); }, [hidden]);
  if (hidden) return null;
  const items: [string, IconName, string][] = [
    ['/', 'home', u.tabs.home], ['/numbers', 'search', u.tabs.explore], ['/list-your-number', 'plus', u.tabs.sell],
    ['/enquiries', 'chat', u.tabs.enquiries], [user ? '/account' : '/login', 'user', u.tabs.account],
  ];
  return (
    <nav className="tabbar" aria-label={u.tabs.label} data-testid="tabbar">
      {items.map(([to, icon, label]) => (
        <NavLink key={icon} to={to} end={to === '/'} className={({ isActive }) => `${icon === 'plus' ? 'accent' : ''}${isActive ? ' active' : ''}`}><i><Icon name={icon} /></i><span>{label}</span></NavLink>
      ))}
    </nav>
  );
}
