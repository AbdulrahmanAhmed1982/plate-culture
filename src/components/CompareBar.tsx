import { AnimatePresence, m } from 'framer-motion';
import { Link, useLocation } from 'react-router-dom';
import { useDB } from '../services/db';
import { clearCompare, toggleCompare, useListings } from '../services/market';
import { useI18n, fmt } from '../i18n';
import Icon from './Icon';

export function CompareToggle({ id, className = 'cmp-btn' }: { id: string; className?: string }) {
  const { p } = useI18n();
  const list = useDB((d) => d.compare);
  const on = list.includes(id);
  const full = !on && list.length >= 3;
  return (
    <button type="button" className={`${className}${on ? ' on' : ''}`} aria-pressed={on} disabled={full} aria-label={on ? p.card.inCompare : p.card.compare} title={full ? p.card.compareFull : on ? p.card.inCompare : p.card.compare}
      onClick={(e) => { e.preventDefault(); e.stopPropagation(); toggleCompare(id); }} data-testid="compare-btn">
      <Icon name={on ? 'check' : 'layers'} /><span>{on ? p.card.inCompare : p.card.compare}</span>
    </button>
  );
}

export default function CompareBar() {
  const { p } = useI18n();
  const ids = useDB((d) => d.compare);
  const all = useListings();
  const { pathname } = useLocation();
  const items = ids.map((id) => all.find((n) => n.id === id)).filter(Boolean);
  const show = items.length > 0 && pathname !== '/compare';
  return (
    <AnimatePresence>
      {show && (
        <m.div className="compare-bar" role="region" aria-label={p.compare.title} initial={{ y: 80, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 80, opacity: 0 }} transition={{ type: 'spring', stiffness: 380, damping: 32 }} data-testid="compare-bar">
          <div className="chips-row">
            {items.map((n) => (
              <span key={n!.id} className="cb-chip ltr">{n!.code} {n!.number}
                <button type="button" aria-label={`${p.compare.remove} ${n!.code} ${n!.number}`} onClick={() => toggleCompare(n!.id)}><Icon name="close" /></button>
              </span>
            ))}
          </div>
          <span className="small">{fmt(p.compare.bar, { n: items.length })}</span>
          <button type="button" className="btn-link light" onClick={clearCompare}>{p.compare.clear}</button>
          <Link to="/compare" className="btn btn-gold btn-sm">{p.compare.open}</Link>
        </m.div>
      )}
    </AnimatePresence>
  );
}
