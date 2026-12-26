import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { MovingPhoto } from '../components/PageHero';
import { m } from 'framer-motion';
import { useI18n, fmt } from '../i18n';
import { useSeo } from '../hooks/useSeo';
import { CATEGORIES, EMIRATES, STATUSES } from '../data/catalog';
import { popularity, saveSearch, track, useListings } from '../services/market';
import { useDB } from '../services/db';
import { useAuth } from '../services/auth';
import {
  activeFilterCount, applyFilters, EMPTY_FILTERS, filtersFromParams, filtersToParams, reconcile, type Filters, type SortKey,
} from '../utils/filters';
import { whatsappLink } from '../utils/whatsapp';
import { SEARCH_TRAITS } from '../utils/identity';
import NumberCard from '../components/NumberCard';
import { EmirateRail, FilterBar, FilterDrawer, fmtK } from '../components/FilterPanel';
import Icon from '../components/Icon';

const ALLOWED = { emirates: EMIRATES, categories: CATEGORIES, statuses: STATUSES, traits: SEARCH_TRAITS };
const PAGE = 12;
const VIEW_KEY = 'pc.view';

export default function Numbers() {
  const { t, p, u, lang } = useI18n();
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
  // A shared link can ask for a code the emirate does not use; reconcile() clears it and tells us, so the page can say so.
  const { filters, dropped } = useMemo(() => reconcile(filtersFromParams(params, ALLOWED)), [params]);
  const [droppedNow, setDroppedNow] = useState('');
  const [qDraft, setQDraft] = useState(filters.q);
  const [sheetOpen, setSheetOpen] = useState(false);

  useEffect(() => setQDraft(filters.q), [filters.q]);

  const update = (patch: Partial<Filters>) => {
    const next = reconcile({ ...filters, ...patch });
    setDroppedNow(next.dropped[0] ?? '');
    setParams(filtersToParams(next.filters, params), { replace: true });
  };

  // Debounced live search
  useEffect(() => {
    if (qDraft === filters.q) return;
    const id = setTimeout(() => update({ q: qDraft.trim() }), 220);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [qDraft]);

  const results = useMemo(() => applyFilters(NUMBERS, filters, pop), [NUMBERS, filters, pop]);
  useEffect(() => { setLimit(PAGE); }, [params]);
  useEffect(() => {
    if (!filters.q) return;
    const id = setTimeout(() => track('search', { query: filters.q.slice(0, 40) }), 1200);
    return () => clearTimeout(id);
  }, [filters.q]);
  const sortOptions: Record<SortKey, string> = { ...t.catalogue.sortOptions, popular: p.catalog.popular };
  function doSave() {
    if (!user) { navTo(`/login?next=${encodeURIComponent('/numbers?' + params.toString())}`); return; }
    saveSearch(user.id, saveName || p.catalog.saveSearch, params.toString(), saveAlert);
    setSaveOpen(false); setSaveName(''); setSavedMsg(true); setTimeout(() => setSavedMsg(false), 3000);
  }
  const active = activeFilterCount(filters);
  const resultsText = results.length === 1 ? t.catalogue.result1 : fmt(t.catalogue.results, { n: results.length });
  const droppedCode = droppedNow || dropped[0] || '';

  const chipsActive: { key: string; label: string; remove: () => void }[] = [
    ...(filters.q ? [{ key: 'q', label: `“${filters.q}”`, remove: () => update({ q: '' }) }] : []),
    ...filters.emirates.map((e) => ({ key: e, label: t.emirates[e], remove: () => update({ emirates: filters.emirates.filter((x) => x !== e) }) })),
    ...filters.categories.map((c) => ({ key: c, label: t.categories[c], remove: () => update({ categories: filters.categories.filter((x) => x !== c) }) })),
    ...filters.statuses.map((s) => ({ key: s, label: t.status[s], remove: () => update({ statuses: filters.statuses.filter((x) => x !== s) }) })),
    ...(filters.minPrice != null ? [{ key: 'min', label: `${t.catalogue.min} ${fmtK(filters.minPrice)}`, remove: () => update({ minPrice: null }) }] : []),
    ...(filters.maxPrice != null ? [{ key: 'max', label: `${t.catalogue.max} ${fmtK(filters.maxPrice)}`, remove: () => update({ maxPrice: null }) }] : []),
    ...(filters.codeType ? [{ key: 'ctype', label: `${u.filters.codeType}: ${filters.codeType === 'letter' ? u.filters.letters : u.filters.numbers}`, remove: () => update({ codeType: null }) }] : []),
    ...(filters.pricing ? [{ key: 'pricing', label: filters.pricing === 'listed' ? u.filters.listed : u.filters.request, remove: () => update({ pricing: null }) }] : []),
    ...filters.sellers.map((x) => ({ key: `se-${x}`, label: `${u.filters.seller}: ${u.filters[x]}`, remove: () => update({ sellers: filters.sellers.filter((y) => y !== x) }) })),
    ...(filters.featuredOnly ? [{ key: 'feat', label: t.catalogue.featuredOnly, remove: () => update({ featuredOnly: false }) }] : []),
    ...(filters.code ? [{ key: 'code', label: `${t.catalogue.code}: ${filters.code}`, remove: () => update({ code: '' }) }] : []),
    ...(filters.pattern ? [{ key: 'pat', label: `${t.catalogue.pattern}: ${filters.pattern}`, remove: () => update({ pattern: '' }) }] : []),
    ...filters.traits.map((x) => ({ key: `tr-${x}`, label: t.identity.traits[x].t, remove: () => update({ traits: filters.traits.filter((y) => y !== x) }) })),
    ...(filters.starts ? [{ key: 'st', label: `${p.catalog.starts} ${filters.starts}`, remove: () => update({ starts: '' }) }] : []),
    ...(filters.ends ? [{ key: 'en', label: `${p.catalog.ends} ${filters.ends}`, remove: () => update({ ends: '' }) }] : []),
    ...(filters.contains ? [{ key: 'co', label: `${p.catalog.contains} ${filters.contains}`, remove: () => update({ contains: '' }) }] : []),
    ...(filters.digits != null ? [{ key: 'dig', label: `${t.catalogue.digits}: ${filters.digits >= 5 ? t.catalogue.digits5 : filters.digits}`, remove: () => update({ digits: null }) }] : []),
  ];

  const clearAll = () => { setQDraft(''); setDroppedNow(''); setParams(filtersToParams({ ...EMPTY_FILTERS, sort: filters.sort }, params), { replace: true }); };

  return (
    <>
      <section className="cat-head">
        <MovingPhoto name="sell" />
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
        <EmirateRail list={NUMBERS} f={filters} update={update} />
        <div className="f-dock">
          <FilterBar list={NUMBERS} f={filters} update={update} results={results.length} />
          <button type="button" className="btn btn-dark filter-toggle" onClick={() => setSheetOpen(true)} aria-haspopup="dialog" data-testid="filter-toggle">
            <Icon name="sliders" />{u.filters.open}{active > 0 && <em className="num">{active}</em>}
          </button>
          <div className="sort-box">
            <label htmlFor="sort">{u.filters.sortBy}</label>
            <select id="sort" className="select" value={filters.sort} onChange={(e) => update({ sort: e.target.value as SortKey })} data-testid="sort">
              {(Object.keys(sortOptions) as SortKey[]).map((k) => <option key={k} value={k}>{sortOptions[k]}</option>)}
            </select>
          </div>
        </div>
        <FilterDrawer list={NUMBERS} f={filters} update={update} results={results.length} open={sheetOpen} onClose={() => setSheetOpen(false)} onClear={clearAll} />

        <div className="toolbar">
          <span className="count" aria-live="polite" data-testid="result-count" data-count={results.length}>{resultsText}</span>
          <div className="right">
            <div className="view-toggle" role="group" aria-label={`${p.catalog.grid} / ${p.catalog.list}`}>
              <button type="button" aria-pressed={view === 'grid'} aria-label={p.catalog.grid} onClick={() => setView('grid')} data-testid="view-grid"><Icon name="grid" /></button>
              <button type="button" aria-pressed={view === 'list'} aria-label={p.catalog.list} onClick={() => setView('list')} data-testid="view-list"><Icon name="list" /></button>
            </div>
            <button type="button" className="btn btn-outline btn-sm" onClick={() => (user ? setSaveOpen((x) => !x) : doSave())} data-testid="save-search-btn" title={user ? undefined : p.catalog.loginToSave}><Icon name="bell" />{p.catalog.saveSearch}</button>
          </div>
        </div>

        {droppedCode && <p className="notice drop-note" role="status" data-testid="code-dropped"><Icon name="info" /><span>{fmt(p.codes.dropped, { code: droppedCode })}</span></p>}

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
          <div className="active-chips" role="group" aria-label={u.filters.active} data-testid="active-chips">
            {chipsActive.map((c) => (
              <button key={c.key} type="button" className="chip" onClick={c.remove} aria-label={fmt(t.catalogue.removeFilter, { x: c.label })}>
                {c.label}<Icon name="close" />
              </button>
            ))}
            <button type="button" className="chip clear-all" onClick={clearAll} data-testid="clear-all">{u.filters.clearAll}</button>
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
      </section>
    </>
  );
}
