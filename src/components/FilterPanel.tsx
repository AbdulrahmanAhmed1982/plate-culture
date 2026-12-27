import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AnimatePresence, m } from 'framer-motion';
import { useI18n, fmt } from '../i18n';
import { CATEGORIES, EMIRATES, STATUSES } from '../data/catalog';
import { bikeCodesFor, codeTypesFor, codeTypeOf, codesFor } from '../data/plateCodes';
import { VEHICLES, type EmirateId, type PlateNumber } from '../data/types';
import { activeFilterCount, countWith, GROUP_RESET, PRICINGS, SELLER_TYPES, type FilterGroup as GroupId, type Filters } from '../utils/filters';
import { SEARCH_TRAITS } from '../utils/identity';
import { normalisePattern, PATTERN_PRESETS, toLatinDigits } from '../utils/patterns';
import Icon from './Icon';

/** Order follows how a plate is described: emirate (the rail above) → category → code type → code → digits → pattern → price → availability → seller. */
const GROUPS: GroupId[] = ['category', 'code', 'digits', 'pattern', 'price', 'availability', 'seller'];
const PRICE_PRESETS: [number | null, number | null][] = [[null, 10000], [10000, 30000], [30000, 60000], [60000, null]];
const DIGITS = [1, 2, 3, 4, 5];

export const fmtK = (n: number) => (n >= 1000 ? `${n / 1000}K` : String(n));

interface Props { list: PlateNumber[]; f: Filters; update: (patch: Partial<Filters>) => void }

function Option({ on, onClick, count, children, filter, value, ltr, disabled }: { on: boolean; onClick: () => void; count?: number; children: ReactNode; filter: string; value: string; ltr?: boolean; disabled?: boolean }) {
  return (
    <button type="button" className={`chip${ltr ? ' ltr' : ''}${count === 0 && !on ? ' zero' : ''}`} aria-pressed={on} onClick={onClick} disabled={disabled} data-filter={filter} data-value={value}>
      {children}{count != null && <span className="count num">{count}</span>}
    </button>
  );
}

/** Emirates first: every other choice depends on this one. One emirate at a time; pressing it again shows all. */
export function EmirateRail({ list, f, update }: Props) {
  const { t, u } = useI18n();
  const rail = useRef<HTMLDivElement>(null);
  // On phones the rail scrolls sideways: keep the chosen emirate in view.
  useEffect(() => {
    const box = rail.current?.getBoundingClientRect(), on = rail.current?.querySelector('[aria-pressed="true"]')?.getBoundingClientRect();
    if (box && on && (on.left < box.left || on.right > box.right)) rail.current!.scrollBy({ left: on.left + on.width / 2 - box.left - box.width / 2 });
  }, [f.emirates]);
  return (
    <div className="em-rail" ref={rail} role="group" aria-label={u.filters.emirate}>
      <button type="button" className="em-opt" aria-pressed={!f.emirates.length} onClick={() => update({ emirates: [] })} data-filter="emirate" data-value="all">
        <b>{u.filters.all}</b><span className="num">{countWith(list, f, { emirates: [] })}</span>
      </button>
      {EMIRATES.map((e) => (
        <button key={e} type="button" className="em-opt" aria-pressed={f.emirates.includes(e)} onClick={() => update({ emirates: f.emirates.includes(e) ? [] : [e] })} data-filter="emirate" data-value={e}>
          <b>{t.emirates[e]}</b><span className="num">{countWith(list, f, { emirates: [e] })}</span>
        </button>
      ))}
    </div>
  );
}

function Group({ g, list, f, update }: Props & { g: GroupId }) {
  const { t, p, u } = useI18n();
  const F = u.filters;
  // One choice per question: picking a value replaces the previous one, pressing it again clears it.
  const pick = (patch: Partial<Filters>) => update({ ...GROUP_RESET[g], ...patch });
  const n = (patch: Partial<Filters>) => countWith(list, f, { ...GROUP_RESET[g], ...patch });
  const [pat, setPat] = useState(f.pattern);
  useEffect(() => setPat((v) => (normalisePattern(v) === f.pattern ? v : f.pattern)), [f.pattern]);

  if (g === 'category') return (
    <div className="chips">{CATEGORIES.map((c) => <Option key={c} filter="category" value={c} on={f.categories.includes(c)} count={n({ categories: [c] })} onClick={() => pick(f.categories.includes(c) ? {} : { categories: [c] })}>{t.categories[c]}</Option>)}</div>
  );

  if (g === 'code') {
    if (f.vehicle === 'bike') {
      const codes = bikeCodesFor(...f.emirates);
      return (
        <>
          <p className="hint" data-testid="code-type-note">{codes.length ? F.typeNote.bike : F.typeNote.bikeNone}</p>
          <div className="code-grid" data-testid="code-grid">
            {codes.map((c) => <Option key={c} filter="code" value={c} ltr on={f.code === c} count={n({ code: c })} onClick={() => pick({ code: f.code === c ? '' : c })}>{c}</Option>)}
          </div>
        </>
      );
    }
    const types = codeTypesFor(...f.emirates);
    const type = f.codeType ?? (f.code ? codeTypeOf(f.code) : null);
    const codes = codesFor(...f.emirates).filter((c) => !type || codeTypeOf(c) === type);
    return (
      <>
        <p className="g-label">{F.codeType}</p>
        <div className="chips">
          {(['letter', 'number'] as const).map((x) => (
            <Option key={x} filter="ctype" value={x} on={f.codeType === x} disabled={!types.includes(x)} count={types.includes(x) ? n({ codeType: x }) : undefined}
              onClick={() => pick({ codeType: f.codeType === x ? null : x })}>{x === 'letter' ? F.letters : F.numbers}</Option>
          ))}
        </div>
        <p className="hint" data-testid="code-type-note">{F.typeNote[types.length === 1 ? types[0] : 'both']}</p>
        <p className="g-label">{F.code}</p>
        <div className="code-grid" data-testid="code-grid">
          {codes.map((c) => <Option key={c} filter="code" value={c} ltr on={f.code === c} count={n({ code: c })} onClick={() => pick({ code: f.code === c ? '' : c })}>{c}</Option>)}
        </div>
      </>
    );
  }

  if (g === 'digits') return (
    <div className="chips">
      {DIGITS.map((d) => <Option key={d} filter="digits" value={String(d)} on={f.digits === d} count={n({ digits: d })} onClick={() => pick({ digits: f.digits === d ? null : d })}>{d >= 5 ? t.catalogue.digits5 : d}</Option>)}
    </div>
  );

  if (g === 'pattern') {
    const invalid = pat.trim() !== '' && !normalisePattern(pat);
    const pos = (k: 'starts' | 'ends' | 'contains') => (
      <div key={k}>
        <label htmlFor={`f-${k}`} className="mini-label">{p.catalog[k]}</label>
        <input id={`f-${k}`} className="input ltr-input num" inputMode="numeric" maxLength={5} placeholder={p.catalog.digitsPh} value={f[k]}
          onChange={(e) => pick({ [k]: toLatinDigits(e.target.value).replace(/\D/g, '').slice(0, 5) })} data-testid={`f-${k}`} />
      </div>
    );
    return (
      <>
        <p className="g-label">{F.traits}</p>
        <div className="chips">
          {SEARCH_TRAITS.map((x) => <Option key={x} filter="trait" value={x} on={f.traits.includes(x)} count={n({ traits: [x] })} onClick={() => pick(f.traits.includes(x) ? {} : { traits: [x] })}>{t.identity.traits[x].t}</Option>)}
        </div>
        <label className="g-label" htmlFor="f-pattern">{F.shape}</label>
        <input id="f-pattern" className="input ltr-input num" maxLength={5} autoCapitalize="characters" autoComplete="off" placeholder={t.catalogue.patternPlaceholder} value={pat}
          onChange={(e) => { const v = e.target.value.toUpperCase(); setPat(v); const x = normalisePattern(v); if (x || !v.trim()) pick({ pattern: x }); }}
          aria-invalid={invalid || undefined} aria-describedby="f-pattern-help" data-testid="pattern-input" />
        {invalid ? <p className="error" id="f-pattern-help"><Icon name="alert" />{t.catalogue.patternInvalid}</p> : <p className="hint" id="f-pattern-help">{t.catalogue.patternHelp}</p>}
        <div className="chips tight">
          {PATTERN_PRESETS.map((x) => <Option key={x} filter="pattern" value={x} ltr on={f.pattern === x} count={n({ pattern: x })} onClick={() => pick({ pattern: f.pattern === x ? '' : x })}>{x}</Option>)}
        </div>
        <p className="g-label">{F.position}</p>
        <div className="triple-row">{(['starts', 'ends', 'contains'] as const).map(pos)}</div>
      </>
    );
  }

  if (g === 'price') {
    const bad = f.minPrice != null && f.maxPrice != null && f.minPrice > f.maxPrice;
    const money = (k: 'minPrice' | 'maxPrice', label: string) => (
      <div>
        <label htmlFor={`f-${k}`} className="mini-label">{label}</label>
        <input id={`f-${k}`} className="input ltr-input num" inputMode="numeric" placeholder="—" value={f[k] ?? ''} aria-invalid={bad || undefined}
          onChange={(e) => { const v = toLatinDigits(e.target.value).replace(/\D/g, '').slice(0, 9); pick({ minPrice: f.minPrice, maxPrice: f.maxPrice, [k]: v === '' ? null : Number(v) }); }} />
      </div>
    );
    return (
      <>
        <div className="chips">
          {PRICINGS.map((x) => <Option key={x} filter="pricing" value={x} on={f.pricing === x} count={n({ pricing: x })} onClick={() => pick({ pricing: f.pricing === x ? null : x })}>{x === 'listed' ? F.listed : F.request}</Option>)}
        </div>
        <p className="g-label">{F.range}</p>
        <div className="price-row">{money('minPrice', t.catalogue.min)}{money('maxPrice', t.catalogue.max)}</div>
        <div className="chips tight">
          {PRICE_PRESETS.map(([a, b]) => {
            const on = f.minPrice === a && f.maxPrice === b;
            const label = a == null ? `< ${fmtK(b!)}` : b == null ? `${fmtK(a)}+` : `${fmtK(a)}–${fmtK(b)}`;
            return <Option key={label} filter="range" value={label} ltr on={on} count={n({ minPrice: a, maxPrice: b })} onClick={() => pick(on ? {} : { minPrice: a, maxPrice: b })}>{label}</Option>;
          })}
        </div>
        {bad ? <p className="error" role="alert"><Icon name="alert" />{t.catalogue.priceRangeError}</p> : <p className="hint">{F.rangeHint}</p>}
      </>
    );
  }

  if (g === 'availability') return (
    <div className="chips">{STATUSES.map((s) => <Option key={s} filter="status" value={s} on={f.statuses.includes(s)} count={n({ statuses: [s] })} onClick={() => pick(f.statuses.includes(s) ? {} : { statuses: [s] })}>{t.status[s]}</Option>)}</div>
  );

  return (
    <>
      <div className="chips">{SELLER_TYPES.map((s) => <Option key={s} filter="seller" value={s} on={f.sellers.includes(s)} count={n({ sellers: [s] })} onClick={() => pick(f.sellers.includes(s) ? {} : { sellers: [s] })}>{F[s]}</Option>)}
        <Option filter="featured" value="1" on={f.featuredOnly} count={n({ featuredOnly: true })} onClick={() => pick({ featuredOnly: !f.featuredOnly })}>{F.featured}</Option></div>
      <p className="hint">{F.sellerNote}</p>
    </>
  );
}

/** The one value chosen in a group, in words. "" = nothing chosen. */
export function usePicked() {
  const { t, p, u } = useI18n();
  const F = u.filters;
  return (g: GroupId, f: Filters): string => {
    switch (g) {
      case 'category': return f.categories[0] ? t.categories[f.categories[0]] : '';
      case 'code': return f.code || (f.codeType ? (f.codeType === 'letter' ? F.letters : F.numbers) : '');
      case 'digits': return f.digits == null ? '' : f.digits >= 5 ? t.catalogue.digits5 : f.digits === 1 ? u.card.digits1 : fmt(u.card.digits, { n: f.digits });
      case 'pattern': {
        const at = (['starts', 'ends', 'contains'] as const).find((k) => f[k]);
        return f.traits[0] ? t.identity.traits[f.traits[0]].t : f.pattern || (at ? `${p.catalog[at]} ${f[at]}` : '');
      }
      case 'price': {
        if (f.pricing) return f.pricing === 'listed' ? F.listed : F.request;
        const [a, b] = [f.minPrice, f.maxPrice];
        return a != null && b != null ? `${fmtK(a)} – ${fmtK(b)}` : a != null ? fmt(F.from, { n: fmtK(a) }) : b != null ? fmt(F.to, { n: fmtK(b) }) : '';
      }
      case 'availability': return f.statuses[0] ? t.status[f.statuses[0]] : '';
      case 'seller': return f.sellers[0] ? F[f.sellers[0]] : f.featuredOnly ? F.featured : '';
    }
  };
}

/** Cars or motorcycles. */
export function VehicleSwitch({ list, f, update }: Props) {
  const { u } = useI18n();
  return (
    <div className="veh-switch" role="group" aria-label={u.vehicle.label} data-testid="vehicle-switch">
      {([null, ...VEHICLES] as const).map((v) => (
        <button key={v ?? 'all'} type="button" aria-pressed={f.vehicle === v} onClick={() => update({ vehicle: v })} data-filter="vehicle" data-value={v ?? 'all'}>
          {v && <Icon name={v} />}<b>{u.vehicle[v ?? 'all']}</b><span className="num">{countWith(list, f, { vehicle: v })}</span>
        </button>
      ))}
    </div>
  );
}

const applyText = (F: { apply: string; apply1: string; apply0: string }, n: number) => (n === 0 ? F.apply0 : n === 1 ? F.apply1 : fmt(F.apply, { n }));

/** Wide screens: one button per question, each opening a small panel. */
export function FilterBar({ list, f, update, results }: Props & { results: number }) {
  const { u } = useI18n();
  const picked = usePicked();
  const [open, setOpen] = useState<GroupId | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(null); };
    const esc = (e: KeyboardEvent) => { if (e.key !== 'Escape') return; setOpen(null); ref.current?.querySelector<HTMLElement>(`[data-group=${open}]`)?.focus(); };
    document.addEventListener('mousedown', away); document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', away); document.removeEventListener('keydown', esc); };
  }, [open]);
  return (
    <div className="f-bar" role="group" aria-label={u.filters.region} ref={ref} data-testid="filter-bar">
      {GROUPS.map((g, i) => {
        const n = picked(g, f);
        return (
          <div key={g} className={`f-item${i > 3 ? ' end' : ''}`}>
            <button type="button" className={`f-btn${n ? ' has' : ''}`} aria-expanded={open === g} aria-haspopup="dialog" onClick={() => setOpen(open === g ? null : g)} aria-label={n ? `${u.filters[g]}: ${n}` : undefined} data-group={g} data-testid={`fg-${g}`}>
              <span>{n || u.filters[g]}</span><Icon name="chevron" className="rot" />
            </button>
            <AnimatePresence>
              {open === g && (
                <m.div className={`f-pop pop-${g}`} role="dialog" aria-label={u.filters[g]} initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.16 }}>
                  <div className="f-pop-body"><Group g={g} list={list} f={f} update={update} /></div>
                  <div className="f-pop-foot">
                    <button type="button" className="btn-link" disabled={!n} onClick={() => update(GROUP_RESET[g])}>{u.filters.clear}</button>
                    <button type="button" className="btn btn-dark btn-sm" onClick={() => setOpen(null)} data-testid="pop-apply">{applyText(u.filters, results)}</button>
                  </div>
                </m.div>
              )}
            </AnimatePresence>
          </div>
        );
      })}
    </div>
  );
}

/** Phones and small tablets: a full-height sheet with the same questions, one section each. */
export function FilterDrawer({ list, f, update, results, open, onClose, onClear }: Props & { results: number; open: boolean; onClose: () => void; onClear: () => void }) {
  const { t, u } = useI18n();
  const picked = usePicked();
  const ref = useRef<HTMLDialogElement>(null);
  const active = activeFilterCount({ ...f, q: '' });
  useEffect(() => {
    const d = ref.current; if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
    document.body.style.overflow = open ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [open]);
  const names = (g: 'emirate'): string => f.emirates.map((e: EmirateId) => t.emirates[e]).join('، ') || u.filters[g];
  return (
    <dialog ref={ref} className={`f-sheet${open ? ' open' : ''}`} aria-label={u.filters.region} onClose={onClose} onClick={(e) => { if (e.target === ref.current) onClose(); }} data-testid="filters">
      {open && (
        <div className="fs-in">
          <header><h2>{u.filters.open}{active > 0 && <em className="num">{active}</em>}</h2><button type="button" className="x" onClick={onClose} aria-label={t.nav.close}><Icon name="close" /></button></header>
          <div className="fs-body">
            <VehicleSwitch list={list} f={f} update={update} />
            <section className="fs-em"><p className="g-label" title={names('emirate')}>{u.filters.emirate}</p>
              <div className="em-grid">{EMIRATES.map((e) => <Option key={e} filter="emirate" value={e} on={f.emirates.includes(e)} count={countWith(list, f, { emirates: [e] })} onClick={() => update({ emirates: f.emirates.includes(e) ? [] : [e] })}>{t.emirates[e]}</Option>)}</div>
            </section>
            {GROUPS.map((g, i) => {
              const n = picked(g, f);
              return (
                <details key={g} open={i < 2 || !!n || undefined} data-testid={`fg-${g}`}>
                  <summary>{u.filters[g]}{n && <em>{n}</em>}<Icon name="chevron" className="rot" /></summary>
                  <div className="fs-group"><Group g={g} list={list} f={f} update={update} /></div>
                </details>
              );
            })}
          </div>
          <footer>
            <button type="button" className="btn btn-outline" onClick={onClear} disabled={!active}>{u.filters.clearAll}</button>
            <button type="button" className="btn btn-gold" onClick={() => { onClose(); setTimeout(() => document.querySelector('.em-rail')?.scrollIntoView({ block: 'start' }), 60); }} aria-live="polite" data-testid="sheet-apply">{applyText(u.filters, results)}</button>
          </footer>
        </div>
      )}
    </dialog>
  );
}
