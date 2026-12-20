import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { m } from 'framer-motion';
import { useI18n, fmt } from '../i18n';
import { useSeo } from '../hooks/useSeo';
import { CATEGORIES, EMIRATES, STATUSES } from '../data/catalog';
import { popularity, saveSearch, track, useListings } from '../services/market';
import { useDB } from '../services/db';
import { useAuth } from '../services/auth';
import { toLatinDigits } from '../utils/patterns';
import {
  activeFilterCount, applyFilters, EMPTY_FILTERS, filtersFromParams, filtersToParams, type Filters, type SortKey,
} from '../utils/filters';
import { whatsappLink } from '../utils/whatsapp';
import { SEARCH_TRAITS, analyze } from '../utils/identity';
import { normalisePattern, PATTERN_PRESETS } from '../utils/patterns';
import NumberCard from '../components/NumberCard';
import Icon from '../components/Icon';

const ALLOWED = { emirates: EMIRATES, categories: CATEGORIES, statuses: STATUSES, traits: SEARCH_TRAITS };
const PRICE_PRESETS: [number | null, number | null][] = [[null, 10000], [10000, 30000], [30000, 60000], [60000, null]];
const toggle = <T,>(arr: T[], v: T) => (arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]);
const fmtK = (n: number) => (n >= 1000 ? `${n / 1000}K` : String(n));
const PAGE = 12;
const VIEW_KEY = 'pc.view';

export default function Numbers() {
  const { t, p, lang } = useI18n();
  useSeo(t.meta.numbers.title, t.meta.numbers.desc);
  const NUMBERS = useListings();
  const pop = useDB(popularity);
  const { user } = useAuth();
  const navTo = useNavigate();
  const [view, setView] = useState<'grid' | 'list'>(() => { try { return localStorage.getItem(VIEW_KEY) === 'list' ? 'list' : 'grid'; } catch { return 'grid'; } });
  const [limit, setLimit] = useState(PAGE);
  const [saveOpen, setSaveOpen] = useState(false);
  const [saveName, setSaveName] = useState('');
  const [saveAlert, setSaveAlert] = useState(true);
  const [savedMsg, setSavedMsg] = useState(false);
  useEffect(() => { try { localStorage.setItem(VIEW_KEY, view); } catch { /* ignore */ } }, [view]);
  const [params, setParams] = useSearchParams();
  const filters = useMemo(() => filtersFromParams(params, ALLOWED), [params]);
  const [qDraft, setQDraft] = useState(filters.q);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [patDraft, setPatDraft] = useState(filters.pattern);
  const [codeDraft, setCodeDraft] = useState(filters.code);

  useEffect(() => setQDraft(filters.q), [filters.q]);
  useEffect(() => setPatDraft(filters.pattern), [filters.pattern]);
  useEffect(() => setCodeDraft(filters.code), [filters.code]);
  const patInvalid = patDraft.trim() !== '' && !normalisePattern(patDraft);

  const update = (patch: Partial<Filters>) =>
    setParams(filtersToParams({ ...filters, ...patch }, params), { replace: true });

  // Debounced live search
  useEffect(() => {
    if (qDraft === filters.q) return;
    const id = setTimeout(() => update({ q: qDraft.trim() }), 220);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [qDraft]);

  useEffect(() => {
    document.body.style.overflow = sheetOpen ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [sheetOpen]);

  const results = useMemo(() => applyFilters(NUMBERS, filters, pop), [NUMBERS, filters, pop]);
  useEffect(() => { setLimit(PAGE); }, [params]);
  useEffect(() => {
    if (!filters.q) return;
    const id = setTimeout(() => track('search', { query: filters.q.slice(0, 40) }), 1200);
    return () => clearTimeout(id);
  }, [filters.q]);
  const sortOptions: Record<SortKey, string> = { ...t.catalogue.sortOptions, popular: p.catalog.popular };
  const digitsField = (k: 'starts' | 'ends' | 'contains', label: string) => (
    <div>
      <label htmlFor={`f-${k}`} className="mini-label">{label}</label>
      <input id={`f-${k}`} className="input ltr-input num" inputMode="numeric" maxLength={5} placeholder={p.catalog.digitsPh} value={filters[k]}
        onChange={(e) => update({ [k]: toLatinDigits(e.target.value).replace(/\D/g, '').slice(0, 5) } as Partial<Filters>)} data-testid={`f-${k}`} />
    </div>
  );
  function doSave() {
    if (!user) { navTo(`/login?next=${encodeURIComponent('/numbers?' + params.toString())}`); return; }
    saveSearch(user.id, saveName || p.catalog.saveSearch, params.toString(), saveAlert);
    setSaveOpen(false); setSaveName(''); setSavedMsg(true); setTimeout(() => setSavedMsg(false), 3000);
  }
  const active = activeFilterCount(filters);
  const priceError = filters.minPrice != null && filters.maxPrice != null && filters.minPrice > filters.maxPrice;
  const resultsText = results.length === 1 ? t.catalogue.result1 : fmt(t.catalogue.results, { n: results.length });
  const count = (pred: (n: (typeof NUMBERS)[number]) => boolean) => NUMBERS.filter(pred).length;

  const chipsActive: { key: string; label: string; remove: () => void }[] = [
    ...(filters.q ? [{ key: 'q', label: `“${filters.q}”`, remove: () => update({ q: '' }) }] : []),
    ...filters.emirates.map((e) => ({ key: e, label: t.emirates[e], remove: () => update({ emirates: filters.emirates.filter((x) => x !== e) }) })),
    ...filters.categories.map((c) => ({ key: c, label: t.categories[c], remove: () => update({ categories: filters.categories.filter((x) => x !== c) }) })),
    ...filters.statuses.map((s) => ({ key: s, label: t.status[s], remove: () => update({ statuses: filters.statuses.filter((x) => x !== s) }) })),
    ...(filters.minPrice != null ? [{ key: 'min', label: `${t.catalogue.min} ${fmtK(filters.minPrice)}`, remove: () => update({ minPrice: null }) }] : []),
    ...(filters.maxPrice != null ? [{ key: 'max', label: `${t.catalogue.max} ${fmtK(filters.maxPrice)}`, remove: () => update({ maxPrice: null }) }] : []),
    ...(filters.featuredOnly ? [{ key: 'feat', label: t.catalogue.featuredOnly, remove: () => update({ featuredOnly: false }) }] : []),
    ...(filters.code ? [{ key: 'code', label: `${t.catalogue.code}: ${filters.code}`, remove: () => update({ code: '' }) }] : []),
    ...(filters.pattern ? [{ key: 'pat', label: `${t.catalogue.pattern}: ${filters.pattern}`, remove: () => update({ pattern: '' }) }] : []),
    ...filters.traits.map((x) => ({ key: `tr-${x}`, label: t.identity.traits[x].t, remove: () => update({ traits: filters.traits.filter((y) => y !== x) }) })),
    ...(filters.starts ? [{ key: 'st', label: `${p.catalog.starts} ${filters.starts}`, remove: () => update({ starts: '' }) }] : []),
    ...(filters.ends ? [{ key: 'en', label: `${p.catalog.ends} ${filters.ends}`, remove: () => update({ ends: '' }) }] : []),
    ...(filters.contains ? [{ key: 'co', label: `${p.catalog.contains} ${filters.contains}`, remove: () => update({ contains: '' }) }] : []),
    ...(filters.digits != null ? [{ key: 'dig', label: `${t.catalogue.digits}: ${filters.digits >= 5 ? t.catalogue.digits5 : filters.digits}`, remove: () => update({ digits: null }) }] : []),
  ];

  const clearAll = () => { setQDraft(''); setPatDraft(''); setCodeDraft(''); setParams(filtersToParams({ ...EMPTY_FILTERS, sort: filters.sort }, params), { replace: true }); };

  const filterPanel = (
    <aside className={`filters${sheetOpen ? ' open' : ''}`} aria-label={t.catalogue.filters} data-testid="filters">
      <div className="sheet-head">
        <h2>{t.catalogue.filters}</h2>
        <button type="button" className="x" onClick={() => setSheetOpen(false)} aria-label={t.nav.close}><Icon name="close" /></button>
      </div>
      <h2 className="desk">
        {t.catalogue.filters}
        {active > 0 && <button type="button" className="clear" onClick={clearAll}>{t.catalogue.clear}</button>}
      </h2>
      <div className="sheet-scroll">
        <div className="f-group" role="group" aria-labelledby="f-em">
          <span className="label" id="f-em">{t.catalogue.emirate}</span>
          <div className="chips">
            {EMIRATES.map((e) => (
              <button key={e} type="button" className="chip" aria-pressed={filters.emirates.includes(e)} onClick={() => update({ emirates: toggle(filters.emirates, e) })} data-filter="emirate" data-value={e}>
                {t.emirates[e]} <span className="count">{count((n) => n.emirate === e)}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="f-group" role="group" aria-labelledby="f-tr">
          <span className="label" id="f-tr">{t.catalogue.traits}</span>
          <div className="chips">
            {SEARCH_TRAITS.map((x) => (
              <button key={x} type="button" className="chip" aria-pressed={filters.traits.includes(x)} onClick={() => update({ traits: toggle(filters.traits, x) })} data-filter="trait" data-value={x}>
                {t.identity.traits[x].t} <span className="count">{count((n) => analyze(n.number).includes(x))}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="f-group" role="group" aria-labelledby="f-pat">
          <span className="label" id="f-pat">{t.catalogue.pattern}</span>
          <div className="price-row">
            <div>
              <label htmlFor="f-pattern" className="visually-hidden">{t.catalogue.pattern}</label>
              <input id="f-pattern" className="input ltr-input num" maxLength={5} autoCapitalize="characters" placeholder={t.catalogue.patternPlaceholder} value={patDraft}
                onChange={(e) => { const v = e.target.value.toUpperCase(); setPatDraft(v); const p = normalisePattern(v); if (p || !v.trim()) update({ pattern: p }); }}
                aria-invalid={patInvalid || undefined} aria-describedby="f-pattern-help" data-testid="pattern-input" />
            </div>
            <div>
              <label htmlFor="f-code" className="visually-hidden">{t.catalogue.code}</label>
              <input id="f-code" className="input ltr-input" maxLength={3} autoCapitalize="characters" placeholder={`${t.catalogue.code} · ${t.catalogue.codePlaceholder}`} value={codeDraft}
                onChange={(e) => { const v = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 3); setCodeDraft(v); update({ code: v }); }} data-testid="code-input" />
            </div>
          </div>
          {patInvalid ? <p className="error" id="f-pattern-help"><Icon name="alert" />{t.catalogue.patternInvalid}</p> : <p className="hint" id="f-pattern-help">{t.catalogue.patternHelp}</p>}
          <div className="price-presets" aria-label={t.catalogue.presets}>
            {PATTERN_PRESETS.map((p) => (
              <button key={p} type="button" className="chip ltr" aria-pressed={filters.pattern === p} onClick={() => update({ pattern: filters.pattern === p ? '' : p })} data-filter="pattern" data-value={p}>{p}</button>
            ))}
          </div>
        </div>

        <div className="f-group" role="group" aria-labelledby="f-sec">
          <span className="label" id="f-sec">{p.search.mode}</span>
          <div className="triple-row">
            {digitsField('starts', p.catalog.starts)}
            {digitsField('ends', p.catalog.ends)}
            {digitsField('contains', p.catalog.contains)}
          </div>
        </div>

        <div className="f-group" role="group" aria-labelledby="f-cat">
          <span className="label" id="f-cat">{t.catalogue.category}</span>
          <div className="chips">
            {CATEGORIES.map((c) => (
              <button key={c} type="button" className="chip" aria-pressed={filters.categories.includes(c)} onClick={() => update({ categories: toggle(filters.categories, c) })} data-filter="category" data-value={c}>
                {t.categories[c]} <span className="count">{count((n) => n.category === c)}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="f-group" role="group" aria-labelledby="f-price">
          <span className="label" id="f-price">{t.catalogue.price}</span>
          <div className="price-row">
            <div>
              <label htmlFor="f-min" className="visually-hidden">{t.catalogue.min}</label>
              <input id="f-min" className="input ltr-input num" inputMode="numeric" placeholder={t.catalogue.min}
                value={filters.minPrice ?? ''} onChange={(e) => update({ minPrice: e.target.value.replace(/\D/g, '') === '' ? null : Number(e.target.value.replace(/\D/g, '')) })} />
            </div>
            <div>
              <label htmlFor="f-max" className="visually-hidden">{t.catalogue.max}</label>
              <input id="f-max" className="input ltr-input num" inputMode="numeric" placeholder={t.catalogue.max}
                value={filters.maxPrice ?? ''} onChange={(e) => update({ maxPrice: e.target.value.replace(/\D/g, '') === '' ? null : Number(e.target.value.replace(/\D/g, '')) })} />
            </div>
          </div>
          <div className="price-presets">
            {PRICE_PRESETS.map(([a, b]) => {
              const on = filters.minPrice === a && filters.maxPrice === b;
              const label = a == null ? `< ${fmtK(b!)}` : b == null ? `${fmtK(a)}+` : `${fmtK(a)}–${fmtK(b)}`;
              return (
                <button key={label} type="button" className="chip ltr" aria-pressed={on} onClick={() => update(on ? { minPrice: null, maxPrice: null } : { minPrice: a, maxPrice: b })}>{label}</button>
              );
            })}
          </div>
          {priceError && <p className="error" role="alert"><Icon name="alert" />{t.catalogue.priceRangeError}</p>}
        </div>

        <div className="f-group" role="group" aria-labelledby="f-dig">
          <span className="label" id="f-dig">{t.catalogue.digits}</span>
          <div className="chips">
            {[null, 1, 2, 3, 4, 5].map((d) => (
              <button key={String(d)} type="button" className="chip" aria-pressed={filters.digits === d} onClick={() => update({ digits: d })} data-filter="digits" data-value={String(d)}>
                {d == null ? t.catalogue.digitsAny : d >= 5 ? t.catalogue.digits5 : d}
              </button>
            ))}
          </div>
        </div>

        <div className="f-group" role="group" aria-labelledby="f-st">
          <span className="label" id="f-st">{t.catalogue.status}</span>
          <div className="chips">
            {STATUSES.map((s) => (
              <button key={s} type="button" className="chip" aria-pressed={filters.statuses.includes(s)} onClick={() => update({ statuses: toggle(filters.statuses, s) })} data-filter="status" data-value={s}>
                {t.status[s]}
              </button>
            ))}
          </div>
        </div>

        <label className="check">
          <input type="checkbox" checked={filters.featuredOnly} onChange={(e) => update({ featuredOnly: e.target.checked })} data-filter="featured" />
          <span>{t.catalogue.featuredOnly}</span>
        </label>
      </div>
      <div className="sheet-foot">
        <button type="button" className="btn btn-outline" onClick={clearAll}>{t.catalogue.clear}</button>
        <button type="button" className="btn btn-dark" onClick={() => setSheetOpen(false)}>{fmt(t.catalogue.applyFilters, { n: results.length })}</button>
      </div>
    </aside>
  );

  return (
    <>
      <section className="cat-head">
        <div className="container">
          <h1>{t.catalogue.title}</h1>
          <p>{t.catalogue.lead}</p>
          <form className="cat-search" role="search" onSubmit={(e) => { e.preventDefault(); update({ q: qDraft.trim() }); }}>
            <div className="box">
              <Icon name="search" />
              <label htmlFor="cat-q" className="visually-hidden">{t.catalogue.search}</label>
              <input id="cat-q" type="search" value={qDraft} onChange={(e) => setQDraft(e.target.value)} placeholder={t.catalogue.searchPlaceholder} autoComplete="off" data-testid="search-input" />
              {qDraft && <button type="button" className="clear-q" onClick={() => { setQDraft(''); update({ q: '' }); }} aria-label={t.catalogue.clear}><Icon name="close" /></button>}
            </div>
          </form>
        </div>
      </section>

      <section className="cat-body container">
        <div className="cat-layout">
          {filterPanel}
          <div className={`drawer-backdrop${sheetOpen ? ' open' : ''}`} style={{ zIndex: 65 }} onClick={() => setSheetOpen(false)} aria-hidden="true" />

          <div>
            <div className="toolbar">
              <span className="count" aria-live="polite" data-testid="result-count" data-count={results.length}>{resultsText}</span>
              <div className="right">
                <button type="button" className="btn btn-outline btn-sm filter-toggle" onClick={() => setSheetOpen(true)} data-testid="filter-toggle">
                  <Icon name="sliders" />{t.catalogue.showFilters}{active > 0 ? ` (${active})` : ''}
                </button>
                <label htmlFor="sort" className="visually-hidden">{t.catalogue.sort}</label>
                <select id="sort" className="select" value={filters.sort} onChange={(e) => update({ sort: e.target.value as SortKey })} data-testid="sort">
                  {(Object.keys(sortOptions) as SortKey[]).map((k) => <option key={k} value={k}>{sortOptions[k]}</option>)}
                </select>
                <div className="view-toggle" role="group" aria-label={`${p.catalog.grid} / ${p.catalog.list}`}>
                  <button type="button" aria-pressed={view === 'grid'} aria-label={p.catalog.grid} onClick={() => setView('grid')} data-testid="view-grid"><Icon name="grid" /></button>
                  <button type="button" aria-pressed={view === 'list'} aria-label={p.catalog.list} onClick={() => setView('list')} data-testid="view-list"><Icon name="list" /></button>
                </div>
                <button type="button" className="btn btn-outline btn-sm" onClick={() => (user ? setSaveOpen((x) => !x) : doSave())} data-testid="save-search-btn" title={user ? undefined : p.catalog.loginToSave}><Icon name="bell" />{p.catalog.saveSearch}</button>
              </div>
            </div>

            {saveOpen && user && (
              <form className="save-search" onSubmit={(e) => { e.preventDefault(); doSave(); }} data-testid="save-search-form">
                <label htmlFor="ss-name" className="visually-hidden">{p.catalog.saveName}</label>
                <input id="ss-name" className="input" placeholder={p.catalog.saveName} value={saveName} maxLength={60} onChange={(e) => setSaveName(e.target.value)} />
                <label className="check"><input type="checkbox" checked={saveAlert} onChange={(e) => setSaveAlert(e.target.checked)} /><span>{p.catalog.alert}</span></label>
                <button type="submit" className="btn btn-dark btn-sm" data-testid="save-search-submit">{p.common.save}</button>
              </form>
            )}
            {savedMsg && <p className="notice ok-note" role="status" data-testid="search-saved"><Icon name="check" />{p.catalog.saved} · <Link to="/account?tab=searches">{p.account.tabs.searches}</Link></p>}

            {chipsActive.length > 0 && (
              <div className="active-chips">
                {chipsActive.map((c) => (
                  <button key={c.key} type="button" className="chip" onClick={c.remove} aria-label={fmt(t.catalogue.removeFilter, { x: c.label })}>
                    {c.label}<Icon name="close" />
                  </button>
                ))}
                <button type="button" className="chip" onClick={clearAll} style={{ background: 'transparent', color: 'var(--gold-ink)', fontWeight: 600 }}>{t.catalogue.clear}</button>
              </div>
            )}

            {results.length ? (
              <>
                <m.div key={params.toString() + view} className={`grid-cards${view === 'list' ? ' list-view' : ''}`} data-testid="results" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }}>
                  {results.slice(0, limit).map((n) => <NumberCard key={n.id} n={n} view={view} />)}
                </m.div>
                <div className="load-more">
                  <span className="small muted" data-testid="showing">{fmt(p.catalog.showing, { a: Math.min(limit, results.length), b: results.length })}</span>
                  {limit < results.length && <button type="button" className="btn btn-outline" onClick={() => setLimit((l) => l + PAGE)} data-testid="load-more">{p.catalog.loadMore}</button>}
                </div>
              </>
            ) : (
              <div className="empty" data-testid="empty">
                <Icon name="search" />
                <h2>{t.catalogue.emptyTitle}</h2>
                <p>{t.catalogue.emptyLead}</p>
                <div className="row">
                  <button type="button" className="btn btn-dark" onClick={clearAll}>{t.catalogue.clear}</button>
                  <a className="btn btn-outline" target="_blank" rel="noopener noreferrer"
                    href={whatsappLink(lang === 'ar' ? `مرحباً، أبحث عن رقم لوحة مميز${filters.q ? `: ${filters.q}` : ''}.` : `Hello, I am looking for a distinctive plate number${filters.q ? `: ${filters.q}` : ''}.`)}>
                    <Icon name="whatsapp" />{t.catalogue.emptyCta}
                  </a>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>
    </>
  );
}
