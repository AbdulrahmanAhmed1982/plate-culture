import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, m } from 'framer-motion';
import { useI18n } from '../i18n';
import { CATEGORIES, EMIRATES } from '../data/catalog';
import type { EmirateId } from '../data/types';
import { track } from '../services/market';
import { toLatinDigits } from '../utils/patterns';
import CodeSelect from './CodeSelect';
import Icon from './Icon';

type Mode = 'exact' | 'starts' | 'ends' | 'contains';

export default function SmartSearch() {
  const { t, p } = useI18n();
  const S = p.search;
  const nav = useNavigate();
  const [more, setMore] = useState(false);
  const [f, setF] = useState({ emirate: '', category: '', code: '', digits: '', mode: 'contains' as Mode, number: '', min: '', max: '' });
  const set = (k: keyof typeof f, v: string) => setF((x) => ({ ...x, [k]: v }));
  const onlyDigits = (v: string, n: number) => toLatinDigits(v).replace(/\D/g, '').slice(0, n);

  function submit(e: FormEvent) {
    e.preventDefault();
    const q = new URLSearchParams();
    if (f.emirate) q.set('emirate', f.emirate);
    if (f.category) q.set('category', f.category);
    if (f.code) q.set('code', f.code);
    if (f.digits) q.set('digits', f.digits);
    if (f.number) {
      if (f.mode === 'exact') q.set('pattern', f.number);
      else q.set(f.mode, f.number);
      track('search', { query: `${f.mode}:${f.number}` });
    }
    if (f.min) q.set('min', f.min);
    if (f.max) q.set('max', f.max);
    nav(`/numbers${q.toString() ? `?${q}` : ''}`);
  }

  return (
    <form className="smart-search" role="search" aria-labelledby="ss-title" onSubmit={submit} data-testid="smart-search">
      <div className="ss-head">
        <h2 id="ss-title">{S.title}</h2>
        <p>{S.lead}</p>
      </div>
      <div className="ss-grid">
        <div className="field">
          <label htmlFor="ss-em">{S.emirate}</label>
          <select id="ss-em" className="select" value={f.emirate} onChange={(e) => set('emirate', e.target.value)} data-testid="ss-emirate">
            <option value="">{S.any}</option>
            {EMIRATES.map((x) => <option key={x} value={x}>{t.emirates[x]}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor="ss-mode">{S.mode}</label>
          <select id="ss-mode" className="select" value={f.mode} onChange={(e) => set('mode', e.target.value)} data-testid="ss-mode">
            <option value="contains">{S.contains}</option>
            <option value="starts">{S.starts}</option>
            <option value="ends">{S.ends}</option>
            <option value="exact">{S.exact}</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="ss-num">{p.designer.number}</label>
          <input id="ss-num" className="input ltr-input num" inputMode="numeric" placeholder={S.numberPh} value={f.number} onChange={(e) => set('number', onlyDigits(e.target.value, 5))} data-testid="ss-number" />
        </div>
        <div className="field">
          <label htmlFor="ss-dig">{S.digits}</label>
          <select id="ss-dig" className="select" value={f.digits} onChange={(e) => set('digits', e.target.value)}>
            <option value="">{S.any}</option>
            {[1, 2, 3, 4, 5].map((d) => <option key={d} value={d}>{d}</option>)}
          </select>
        </div>
        <button type="submit" className="btn btn-gold btn-lg ss-submit" data-testid="ss-submit"><Icon name="search" />{S.submit}</button>
      </div>
      <AnimatePresence initial={false}>
        {more && (
          <m.div className="ss-grid ss-more" initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.3 }}>
            <div className="field">
              <label htmlFor="ss-cat">{S.category}</label>
              <select id="ss-cat" className="select" value={f.category} onChange={(e) => set('category', e.target.value)}>
                <option value="">{S.any}</option>
                {CATEGORIES.map((x) => <option key={x} value={x}>{t.categories[x]}</option>)}
              </select>
            </div>
            <div className="field">
              <label htmlFor="ss-code">{S.code}</label>
              <CodeSelect id="ss-code" emirate={f.emirate as EmirateId | ''} value={f.code} onChange={(v) => set('code', v)} empty={S.any} data-testid="ss-code" />
            </div>
            <div className="field">
              <label htmlFor="ss-min">{S.priceMin}</label>
              <input id="ss-min" className="input ltr-input num" inputMode="numeric" value={f.min} onChange={(e) => set('min', onlyDigits(e.target.value, 10))} />
            </div>
            <div className="field">
              <label htmlFor="ss-max">{S.priceMax}</label>
              <input id="ss-max" className="input ltr-input num" inputMode="numeric" value={f.max} onChange={(e) => set('max', onlyDigits(e.target.value, 10))} />
            </div>
          </m.div>
        )}
      </AnimatePresence>
      <button type="button" className="btn-link ss-toggle" aria-expanded={more} onClick={() => setMore((x) => !x)} data-testid="ss-more"><Icon name="sliders" />{more ? S.less : S.more}</button>
    </form>
  );
}
