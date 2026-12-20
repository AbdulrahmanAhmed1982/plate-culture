import { useEffect, useRef, useState, type FormEvent } from 'react';
import { AnimatePresence, m } from 'framer-motion';
import { Link, useNavigate } from 'react-router-dom';
import { useI18n } from '../i18n';
import { track } from '../services/market';
import Icon from './Icon';

const TIPS = ['7777', '77??', 'AABB', 'A 1', '2026'];

export default function SearchOverlay({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { p } = useI18n();
  const [q, setQ] = useState('');
  const inp = useRef<HTMLInputElement>(null);
  const nav = useNavigate();
  useEffect(() => {
    if (!open) return;
    const id = setTimeout(() => inp.current?.focus(), 60);
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => { clearTimeout(id); window.removeEventListener('keydown', onKey); };
  }, [open, onClose]);

  function go(e: FormEvent) {
    e.preventDefault();
    const v = q.trim();
    if (v) track('search', { query: v.slice(0, 40) });
    nav(v ? `/numbers?q=${encodeURIComponent(v)}` : '/numbers');
    onClose();
  }
  return (
    <AnimatePresence>
      {open && (
        <m.div className="search-overlay" role="dialog" aria-modal="true" aria-label={p.searchOverlay.title} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} data-testid="search-overlay">
          <m.form className="so-box" role="search" onSubmit={go} onClick={(e) => e.stopPropagation()} initial={{ y: -20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -12, opacity: 0 }} transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}>
            <div className="so-row">
              <Icon name="search" />
              <label htmlFor="so-q" className="visually-hidden">{p.searchOverlay.title}</label>
              <input id="so-q" ref={inp} value={q} onChange={(e) => setQ(e.target.value)} placeholder={p.searchOverlay.placeholder} autoComplete="off" inputMode="search" />
              <button type="submit" className="btn btn-gold">{p.searchOverlay.go}</button>
              <button type="button" className="icon-btn dark" aria-label={p.searchOverlay.close} onClick={onClose}><Icon name="close" /></button>
            </div>
            <div className="so-tips"><span>{p.searchOverlay.tips}:</span>
              {TIPS.map((x) => <Link key={x} className="chip ltr" to={`/numbers?q=${encodeURIComponent(x)}`} onClick={onClose}>{x}</Link>)}
            </div>
          </m.form>
        </m.div>
      )}
    </AnimatePresence>
  );
}
