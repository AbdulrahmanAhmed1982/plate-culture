import { m, AnimatePresence } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../services/auth';
import { toggleFavorite, useFavorites } from '../services/market';
import { useI18n } from '../i18n';

/** Heart toggle. Guests are sent to login (browsing never requires an account). */
export default function FavButton({ id, className = 'fav-btn', withLabel = false }: { id: string; className?: string; withLabel?: boolean }) {
  const { user } = useAuth();
  const { p } = useI18n();
  const favs = useFavorites(user?.id);
  const nav = useNavigate();
  const on = favs.has(id);
  const label = on ? p.card.unfav : p.card.fav;
  return (
    <button type="button" className={`${className}${on ? ' on' : ''}`} aria-pressed={on} aria-label={label} title={user ? label : p.card.loginToSave} data-testid="fav-btn"
      onClick={(e) => { e.preventDefault(); e.stopPropagation(); if (!user) { nav(`/login?next=${encodeURIComponent(`/numbers/${id}`)}`); return; } toggleFavorite(user.id, id); }}>
      <span className="heart" aria-hidden="true">
        <AnimatePresence initial={false} mode="popLayout">
          <m.svg key={on ? 'on' : 'off'} viewBox="0 0 24 24" initial={{ scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.4, opacity: 0 }} transition={{ type: 'spring', stiffness: 500, damping: 22 }}>
            <path d="M12 20.5s-7.5-4.6-9.3-9.2C1.4 8 3.4 4.5 7 4.5c2 0 3.6 1.1 5 3 1.4-1.9 3-3 5-3 3.6 0 5.6 3.5 4.3 6.8-1.8 4.6-9.3 9.2-9.3 9.2z" fill={on ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
          </m.svg>
        </AnimatePresence>
      </span>
      {withLabel && <span>{on ? p.detail.favorited : p.detail.favorite}</span>}
    </button>
  );
}
