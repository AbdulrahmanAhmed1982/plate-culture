import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { MovingPhoto } from '../components/PageHero';
import { AnimatePresence, m } from 'framer-motion';
import { useI18n, fmt } from '../i18n';
import { useSeo } from '../hooks/useSeo';
import { useAuth } from '../services/auth';
import { update, useDB, type DB, type MemberListingStatus, type Role, type User } from '../services/db';
import { adminSetListing, adminSetUser, allListings, decideVerification, setInquiryStatus, statsFor } from '../services/market';
import { plateLabel } from '../data/catalog';
import type { PlateNumber } from '../data/types';
import { formatDate, formatPrice } from '../utils/format';
import { isPositivePrice } from '../utils/validation';
import Icon, { type IconName } from '../components/Icon';
import Counter from '../components/Counter';
import Modal from '../components/Modal';
import AuctionsAdmin from './AuctionsAdmin';

type Tab = 'overview' | 'listings' | 'auctions' | 'users' | 'verifications' | 'concierge' | 'inquiries' | 'reports' | 'analytics' | 'newsletter';
const TABS: Tab[] = ['overview', 'listings', 'auctions', 'users', 'verifications', 'concierge', 'inquiries', 'reports', 'analytics', 'newsletter'];
const ICONS: Record<Tab, IconName> = { overview: 'grid', listings: 'list', auctions: 'gavel', users: 'user', verifications: 'shield', concierge: 'gem', inquiries: 'chat', reports: 'alert', analytics: 'chart', newsletter: 'mail' };
const d10 = (iso: string) => iso.slice(0, 10);

/** Real-number KPIs derived only from recorded data. */
export function kpis(d: DB) {
  const all = allListings(d);
  const memberStatus = (s: MemberListingStatus) => d.listings.filter((l) => l.status === s).length;
  return {
    total: all.length,
    active: all.filter((n) => (n.status === 'available' || n.status === 'under-negotiation') && !n.suspended).length,
    pending: memberStatus('pending-review'),
    sold: all.filter((n) => n.status === 'sold').length,
    buyers: d.users.filter((u) => u.role === 'buyer').length,
    sellers: d.users.filter((u) => u.role === 'seller').length,
    dealers: d.users.filter((u) => u.role === 'dealer').length,
    inquiries: d.inquiries.filter((q) => q.status === 'new').length,
    verifications: d.verifications.filter((v) => v.status === 'pending').length,
    concierge: d.concierge.filter((c) => c.status !== 'closed').length,
    reports: d.reports.filter((r) => r.status === 'open').length,
    offers: d.offers.length,
  };
}

export default function Admin() {
  const { p } = useI18n();
  const A = p.admin;
  useSeo(`${A.title} | PLATE CULTURE`, A.title, { noindex: true });
  const [sp, setSp] = useSearchParams();
  const tab = (TABS.includes(sp.get('tab') as Tab) ? sp.get('tab') : 'overview') as Tab;
  const d = useDB((x) => x);
  const k = useMemo(() => kpis(d), [d]);
  const badge: Partial<Record<Tab, number>> = { listings: k.pending, auctions: d.auctions.filter((a) => a.outcome === 'pending').length, verifications: k.verifications, concierge: d.concierge.filter((c) => c.status === 'new').length, inquiries: k.inquiries, reports: k.reports };
  return (
    <>
    <div className="dash-banner"><MovingPhoto name="silhouette" /></div>
    <section className="dash admin">
      <div className="container dash-layout">
        <aside className="dash-side" aria-label={A.title}>
          <div className="dash-user"><span className="avatar lg" aria-hidden="true">A</span><div><b>{A.title}</b><span className="small muted">{p.auth.roles.admin}</span></div></div>
          <nav className="dash-nav" role="tablist" aria-orientation="vertical">
            {TABS.map((t) => (
              <button key={t} type="button" role="tab" aria-selected={tab === t} className={tab === t ? 'on' : ''} onClick={() => setSp(t === 'overview' ? {} : { tab: t })} data-testid={`atab-${t}`}>
                <Icon name={ICONS[t]} /><span>{A.tabs[t]}</span>{!!badge[t] && <em>{badge[t]}</em>}
              </button>
            ))}
            <Link to="/account" className="dash-admin-link"><Icon name="user" />{p.nav.account}</Link>
          </nav>
        </aside>
        <div className="dash-main" role="tabpanel">
          <h1 className="dash-title">{A.tabs[tab]}</h1>
          <AnimatePresence mode="wait">
            <m.div key={tab} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.22 }}>
              {tab === 'overview' && <Overview k={k} />}
              {tab === 'listings' && <Listings />}
              {tab === 'auctions' && <AuctionsAdmin />}
              {tab === 'users' && <Users />}
              {tab === 'verifications' && <Verifications />}
              {tab === 'concierge' && <ConciergeList />}
              {tab === 'inquiries' && <InquiriesAdmin />}
              {tab === 'reports' && <Reports />}
              {tab === 'analytics' && <Analytics />}
              {tab === 'newsletter' && <Newsletter />}
            </m.div>
          </AnimatePresence>
        </div>
      </div>
    </section>
    </>
  );
}

function Overview({ k }: { k: ReturnType<typeof kpis> }) {
  const { p } = useI18n();
  const K = p.admin.kpi;
  const items: [keyof typeof K, number, Tab][] = [
    ['total', k.total, 'listings'], ['active', k.active, 'listings'], ['pending', k.pending, 'listings'], ['sold', k.sold, 'listings'],
    ['buyers', k.buyers, 'users'], ['sellers', k.sellers, 'users'], ['dealers', k.dealers, 'users'], ['inquiries', k.inquiries, 'inquiries'],
    ['verifications', k.verifications, 'verifications'], ['concierge', k.concierge, 'concierge'], ['reports', k.reports, 'reports'], ['offers', k.offers, 'analytics'],
  ];
  return (
    <>
      <p className="muted">{p.admin.lead}</p>
      <div className="kpi-grid four" data-testid="admin-kpis">
        {items.map(([key, v, t]) => (
          <Link key={key} to={`/admin?tab=${t}`} className="kpi" data-testid={`kpi-${key}`} data-value={v}><Counter value={v} className="kpi-v num" /><span>{K[key]}</span></Link>
        ))}
      </div>
    </>
  );
}

const Empty = ({ text }: { text: string }) => <div className="empty-state small-empty"><Icon name="info" /><p>{text}</p></div>;

/* ----------------------------------------------------------- listings */
function Listings() {
  const { t, p, lang } = useI18n();
  const A = p.admin;
  const { user } = useAuth();
  const d = useDB((x) => x);
  const all = useMemo(() => allListings(d), [d]);
  const [filter, setFilter] = useState<'all' | 'pending' | 'live' | 'sold' | 'hidden'>('pending');
  const [q, setQ] = useState('');
  const [soldFor, setSoldFor] = useState<PlateNumber | null>(null);
  const memberStatus = (n: PlateNumber) => d.listings.find((l) => l.id === n.id)?.status ?? d.overrides[n.id]?.status ?? n.status;
  const rows = all.filter((n) => {
    const st = memberStatus(n);
    if (filter === 'pending' && st !== 'pending-review') return false;
    if (filter === 'live' && !(st === 'available' || st === 'under-negotiation')) return false;
    if (filter === 'sold' && st !== 'sold') return false;
    if (filter === 'hidden' && !(st === 'rejected' || st === 'suspended')) return false;
    if (q && !`${n.code}${n.number} ${n.id} ${n.sellerName ?? ''}`.toLowerCase().includes(q.toLowerCase().replace(/\s/g, ''))) return false;
    return true;
  });
  if (!user) return null;
  const set = (id: string, patch: Parameters<typeof adminSetListing>[2]) => adminSetListing(user, id, patch);
  return (
    <>
      <div className="admin-tools">
        <div className="seg-pills" role="group" aria-label={A.filter}>
          {(['pending', 'live', 'sold', 'hidden', 'all'] as const).map((f) => (
            <button key={f} type="button" className="pill" aria-pressed={filter === f} onClick={() => setFilter(f)} data-testid={`lf-${f}`}>
              {f === 'all' ? A.all : f === 'pending' ? A.kpi.pending : f === 'live' ? A.kpi.active : f === 'sold' ? A.kpi.sold : `${A.reject} / ${A.suspend}`}
            </button>
          ))}
        </div>
        <input className="input" placeholder={A.search} value={q} onChange={(e) => setQ(e.target.value)} aria-label={A.search} />
      </div>
      {!rows.length ? <Empty text={A.noRows} /> : (
        <div className="table-wrap"><table className="data-table" data-testid="admin-listings">
          <thead><tr><th>{p.account.plate}</th><th>{A.seller}</th><th>{A.price}</th><th>{A.status}</th><th>{A.created}</th><th>{A.actions}</th></tr></thead>
          <tbody>{rows.map((n) => {
            const st = memberStatus(n);
            const member = n.source === 'member';
            const ml = d.listings.find((l) => l.id === n.id);
            return (
              <tr key={n.id} data-id={n.id}>
                <td><Link to={`/numbers/${n.id}`} className="ltr strong">{plateLabel(n)}</Link><div className="small muted">{t.emirates[n.emirate]} · <span className={`src src-${n.source}`}>{A.source[n.source ?? 'sample']}</span>{n.featured && <> · <Icon name="star" className="i-inline" /></>}</div></td>
                <td>{member ? <>{n.sellerName}<div className="small muted">{n.sellerRole === 'dealer' ? p.auth.roles.dealer : p.auth.roles.seller}{n.sellerVerified ? ` · ${p.card.verifiedSeller}` : ''}</div></> : <span className="muted">{p.common.sample}</span>}</td>
                <td className="num">{formatPrice(n.price, lang)}</td>
                <td><span className={`pill-st st-${st}`} data-testid="admin-status">{p.account.listingStatus[st as keyof typeof p.account.listingStatus]}</span>{ml?.verified && <div className="small"><Icon name="shield" className="i-inline" />{p.card.verifiedSeller}</div>}</td>
                <td>{formatDate(n.addedAt, lang)}</td>
                <td className="row-actions">
                  {st === 'pending-review' && <><button type="button" className="btn btn-dark btn-sm" onClick={() => set(n.id, { status: 'available' })} data-testid="approve">{A.approve}</button>
                    <button type="button" className="btn-link danger" onClick={() => set(n.id, { status: 'rejected', adminNote: window.prompt(A.note) ?? '' })} data-testid="reject">{A.reject}</button></>}
                  {(st === 'available' || st === 'under-negotiation') && <><button type="button" className="btn-link" onClick={() => setSoldFor(n)} data-testid="mark-sold">{A.sold}</button>
                    <button type="button" className="btn-link danger" onClick={() => set(n.id, { status: 'suspended' })} data-testid="suspend">{A.suspend}</button></>}
                  {(st === 'suspended' || st === 'rejected' || st === 'sold') && <button type="button" className="btn-link" onClick={() => set(n.id, { status: 'available' })} data-testid="restore">{A.restore}</button>}
                  <button type="button" className="btn-link" onClick={() => set(n.id, { featured: !n.featured })} data-testid="feature">{n.featured ? A.unfeature : A.feature}</button>
                  {member && <button type="button" className="btn-link" onClick={() => set(n.id, { verified: !ml?.verified })}>{ml?.verified ? A.unverify : A.verify}</button>}
                  <button type="button" className="btn-link" onClick={() => { const v = (window.prompt(A.pricePrompt, n.price == null ? 'poa' : String(n.price)) ?? '').trim(); if (/^poa$/i.test(v)) set(n.id, { price: null }); else if (isPositivePrice(v)) set(n.id, { price: Math.round(Number(v.replace(/,/g, ''))) }); }}>{A.edit}</button>
                </td>
              </tr>
            );
          })}</tbody>
        </table></div>
      )}
      <Modal open={!!soldFor} onClose={() => setSoldFor(null)} title={soldFor ? `${A.sold}: ${plateLabel(soldFor)}` : ''} testId="sold-dialog">
        {soldFor && <SoldForm n={soldFor} onDone={(price, disclose) => { set(soldFor.id, { status: 'sold', soldPrice: price, soldPriceDisclosed: disclose && !!price }); setSoldFor(null); }} onCancel={() => setSoldFor(null)} />}
      </Modal>
    </>
  );
}

function SoldForm({ n, onDone, onCancel }: { n: PlateNumber; onDone: (price: number | null, disclose: boolean) => void; onCancel: () => void }) {
  const { p } = useI18n();
  const [price, setPrice] = useState('');
  const [disclose, setDisclose] = useState(false);
  return (
    <form className="modal-form" onSubmit={(e) => { e.preventDefault(); onDone(price ? Number(price) : null, disclose); }}>
      <p className="small muted ltr">{n.code} {n.number}</p>
      <div className="field"><label htmlFor="sp">{p.admin.soldPrice}</label><input id="sp" className="input ltr-input num" inputMode="numeric" value={price} onChange={(e) => setPrice(e.target.value.replace(/\D/g, '').slice(0, 10))} /></div>
      <label className="check"><input type="checkbox" checked={disclose} onChange={(e) => setDisclose(e.target.checked)} /><span>{p.admin.disclose}</span></label>
      <div className="modal-actions"><button type="button" className="btn btn-outline" onClick={onCancel}>{p.common.cancel}</button><button type="submit" className="btn btn-dark" data-testid="confirm-sold">{p.admin.confirmSold}</button></div>
    </form>
  );
}

/* ----------------------------------------------------------- users */
function Users() {
  const { p, lang } = useI18n();
  const A = p.admin;
  const { user } = useAuth();
  const users = useDB((d) => d.users);
  const [q, setQ] = useState('');
  const [role, setRole] = useState<'' | Role>('');
  const rows = users.filter((u) => (!role || u.role === role) && (!q || `${u.name} ${u.email}`.toLowerCase().includes(q.toLowerCase())));
  if (!user) return null;
  return (
    <>
      <div className="admin-tools">
        <input className="input" placeholder={A.search} value={q} onChange={(e) => setQ(e.target.value)} aria-label={A.search} data-testid="user-search" />
        <select className="select" value={role} onChange={(e) => setRole(e.target.value as Role | '')} aria-label={A.role}>
          <option value="">{A.all}</option>{(['buyer', 'seller', 'dealer', 'admin'] as Role[]).map((r) => <option key={r} value={r}>{p.auth.roles[r]}</option>)}
        </select>
      </div>
      {!rows.length ? <Empty text={A.noRows} /> : (
        <div className="table-wrap"><table className="data-table" data-testid="admin-users">
          <thead><tr><th>{p.auth.name}</th><th>{A.role}</th><th>{p.account.tabs.verification}</th><th>{A.created}</th><th>{A.active}</th><th>{A.actions}</th></tr></thead>
          <tbody>{rows.map((u: User) => (
            <tr key={u.id}>
              <td><b>{u.name}</b>{u.id === user.id && <span className="small muted"> ({A.you})</span>}<div className="small ltr muted">{u.email}</div>{u.dealer?.company && <div className="small">{u.dealer.company}</div>}</td>
              <td>
                <select className="select sm" value={u.role} disabled={u.id === user.id} onChange={(e) => adminSetUser(user, u.id, { role: e.target.value as Role })} aria-label={A.makeRole}>
                  {(['buyer', 'seller', 'dealer', 'admin'] as Role[]).map((r) => <option key={r} value={r}>{p.auth.roles[r]}</option>)}
                </select>
              </td>
              <td><span className={`pill-st st-${u.verification}`}>{p.account.verification.accountState[u.verification]}</span></td>
              <td>{formatDate(d10(u.createdAt), lang)}</td>
              <td>{u.active ? p.common.yes : p.common.no}</td>
              <td>{u.id !== user.id && <button type="button" className={`btn-link${u.active ? ' danger' : ''}`} onClick={() => adminSetUser(user, u.id, { active: !u.active })} data-testid="toggle-active">{u.active ? A.deactivate : A.activate}</button>}</td>
            </tr>
          ))}</tbody>
        </table></div>
      )}
    </>
  );
}

/* ----------------------------------------------------------- verifications */
function Verifications() {
  const { p, lang } = useI18n();
  const { user } = useAuth();
  const d = useDB((x) => x);
  const V = p.account.verification;
  if (!d.verifications.length || !user) return <Empty text={p.admin.noRows} />;
  return (
    <div className="table-wrap"><table className="data-table" data-testid="admin-verifications">
      <thead><tr><th>{p.auth.name}</th><th>{p.admin.role}</th><th>{p.account.plate}</th><th>{p.account.verification.note}</th><th>{p.admin.status}</th><th>{p.admin.actions}</th></tr></thead>
      <tbody>{d.verifications.map((v) => {
        const u = d.users.find((x) => x.id === v.userId);
        const l = d.listings.find((x) => x.id === v.listingId);
        return (
          <tr key={v.id}>
            <td><b>{u?.name ?? '—'}</b><div className="small ltr muted">{u?.email}</div><div className="small muted">{formatDate(d10(v.at), lang)}</div></td>
            <td>{V.types[v.type]}</td>
            <td>{l ? <Link to={`/numbers/${l.id}`} className="ltr">{l.code} {l.number}</Link> : '—'}</td>
            <td className="msg-cell">{v.note || '—'}</td>
            <td><span className={`pill-st st-${v.status}`}>{V.vStatus[v.status]}</span></td>
            <td className="row-actions">{v.status === 'pending' && <><button type="button" className="btn btn-dark btn-sm" onClick={() => decideVerification(user, v.id, true)} data-testid="verif-approve">{p.admin.approve}</button><button type="button" className="btn-link danger" onClick={() => decideVerification(user, v.id, false)}>{p.admin.reject}</button></>}</td>
          </tr>
        );
      })}</tbody>
    </table></div>
  );
}

/* ----------------------------------------------------------- concierge */
function ConciergeList() {
  const { t, p, lang } = useI18n();
  const items = useDB((d) => d.concierge);
  if (!items.length) return <Empty text={p.admin.noRows} />;
  const setStatus = (id: string, status: 'new' | 'in-progress' | 'closed') => update((d) => { const c = d.concierge.find((x) => x.id === id); if (c) c.status = status; });
  return (
    <div className="table-wrap"><table className="data-table" data-testid="admin-concierge">
      <thead><tr><th>{p.concierge.name}</th><th>{p.concierge.pattern}</th><th>{p.concierge.budgetMax}</th><th>{p.concierge.notes}</th><th>{p.admin.status}</th><th>{p.admin.actions}</th></tr></thead>
      <tbody>{items.map((c) => (
        <tr key={c.id}>
          <td><b>{c.name}</b><div className="small ltr">{c.phone || c.email}</div><div className="small muted">{c.id.toUpperCase()} · {formatDate(d10(c.at), lang)} · {c.kind === 'valuation' ? p.nav.valuation : p.nav.find}</div></td>
          <td><span className="ltr">{c.code} {c.pattern || '—'}</span><div className="small muted">{c.emirate === 'any' ? p.common.any : t.emirates[c.emirate]}</div></td>
          <td className="num">{c.budgetMin || c.budgetMax ? `${c.budgetMin ?? 0}–${c.budgetMax ?? '∞'}` : '—'}</td>
          <td className="msg-cell">{c.notes || '—'}</td>
          <td><span className={`pill-st st-${c.status}`}>{c.status === 'new' ? p.account.inqStatus.new : c.status === 'closed' ? p.account.inqStatus.closed : p.admin.inProgress}</span></td>
          <td className="row-actions">
            {c.status === 'new' && <button type="button" className="btn-link" onClick={() => setStatus(c.id, 'in-progress')}>{p.admin.inProgress}</button>}
            {c.status !== 'closed' && <button type="button" className="btn-link" onClick={() => setStatus(c.id, 'closed')}>{p.admin.closeReq}</button>}
          </td>
        </tr>
      ))}</tbody>
    </table></div>
  );
}

/* ----------------------------------------------------------- inquiries */
function InquiriesAdmin() {
  const { p, lang } = useI18n();
  const { user } = useAuth();
  const d = useDB((x) => x);
  const all = useMemo(() => new Map(allListings(d).map((n) => [n.id, n])), [d]);
  if (!d.inquiries.length || !user) return <Empty text={p.admin.noRows} />;
  return (
    <div className="table-wrap"><table className="data-table" data-testid="admin-inquiries">
      <thead><tr><th>{p.account.plate}</th><th>{p.account.from}</th><th>{p.detail.inqMsg}</th><th>{p.admin.status}</th><th>{p.admin.actions}</th></tr></thead>
      <tbody>{d.inquiries.map((q) => {
        const n = all.get(q.listingId);
        return (
          <tr key={q.id}>
            <td><Link to={`/numbers/${q.listingId}`} className="ltr">{n ? plateLabel(n) : q.listingId}</Link><div className="small muted">{n?.source === 'member' ? n.sellerName : p.common.sample}</div></td>
            <td><b>{q.name}</b><div className="small ltr">{q.phone}</div><div className="small muted">{formatDate(d10(q.at), lang)}</div></td>
            <td className="msg-cell">{q.message}</td>
            <td><span className={`pill-st st-${q.status}`}>{p.account.inqStatus[q.status]}</span></td>
            <td className="row-actions">{q.status !== 'closed' && <button type="button" className="btn-link" onClick={() => setInquiryStatus(user, q.id, q.status === 'new' ? 'replied' : 'closed')}>{q.status === 'new' ? p.account.replied : p.account.close}</button>}</td>
          </tr>
        );
      })}</tbody>
    </table></div>
  );
}

/* ----------------------------------------------------------- reports */
function Reports() {
  const { t, p, lang } = useI18n();
  const { user } = useAuth();
  const d = useDB((x) => x);
  const all = useMemo(() => new Map(allListings(d).map((n) => [n.id, n])), [d]);
  if (!d.reports.length || !user) return <Empty text={p.admin.noRows} />;
  const set = (id: string, status: 'reviewed' | 'dismissed') => update((x) => { const r = x.reports.find((y) => y.id === id); if (r) r.status = status; });
  return (
    <div className="table-wrap"><table className="data-table" data-testid="admin-reports">
      <thead><tr><th>{p.account.plate}</th><th>{t.trust.reportReason}</th><th>{t.trust.reportDetails}</th><th>{p.admin.status}</th><th>{p.admin.actions}</th></tr></thead>
      <tbody>{d.reports.map((r) => {
        const n = all.get(r.listingId);
        return (
          <tr key={r.id}>
            <td><Link to={`/numbers/${r.listingId}`} className="ltr">{n ? plateLabel(n) : r.listingId}</Link><div className="small muted">{formatDate(d10(r.at), lang)}</div></td>
            <td>{(t.trust.reportReasons as Record<string, string>)[r.reason] ?? r.reason}</td>
            <td className="msg-cell">{r.details || '—'}</td>
            <td>{r.status === 'open' ? p.account.inqStatus.new : r.status === 'reviewed' ? p.admin.reviewed : p.admin.dismiss}</td>
            <td className="row-actions">{r.status === 'open' && <><button type="button" className="btn-link" onClick={() => set(r.id, 'reviewed')}>{p.admin.reviewed}</button><button type="button" className="btn-link" onClick={() => set(r.id, 'dismissed')}>{p.admin.dismiss}</button>{n && <button type="button" className="btn-link danger" onClick={() => adminSetListing(user, n.id, { status: 'suspended' })}>{p.admin.suspend}</button>}</>}</td>
          </tr>
        );
      })}</tbody>
    </table></div>
  );
}

/* ----------------------------------------------------------- analytics */
function BarList({ rows, testId, unit }: { rows: { label: string; value: number; to?: string }[]; testId: string; unit?: string }) {
  const { p } = useI18n();
  const max = Math.max(1, ...rows.map((r) => r.value));
  if (!rows.length) return <Empty text={p.account.analytics.none} />;
  return (
    <ol className="barlist" data-testid={testId}>
      {rows.map((r) => (
        <li key={r.label} title={`${r.label}: ${r.value}${unit ? ` ${unit}` : ''}`}>
          <span className="bl-label ltr">{r.to ? <Link to={r.to}>{r.label}</Link> : r.label}</span>
          <span className="bl-track"><m.span className="bl-bar" initial={{ inlineSize: 0 }} whileInView={{ inlineSize: `${(r.value / max) * 100}%` }} viewport={{ once: true }} transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }} /></span>
          <b className="num">{r.value}</b>
        </li>
      ))}
    </ol>
  );
}

function Analytics() {
  const { p, lang } = useI18n();
  const A = p.admin;
  const d = useDB((x) => x);
  const all = useMemo(() => allListings(d), [d]);
  const label = (id: string) => { const n = all.find((x) => x.id === id); return n ? plateLabel(n) : id; };
  const count = (arr: (string | undefined)[]) => { const m: Record<string, number> = {}; arr.forEach((x) => { if (x) m[x] = (m[x] ?? 0) + 1; }); return Object.entries(m).sort((a, b) => b[1] - a[1]).slice(0, 8); };
  const viewed = count(d.events.filter((e) => e.type === 'view').map((e) => e.listingId)).map(([id, v]) => ({ label: label(id), value: v, to: `/numbers/${id}` }));
  const favd = count(d.favorites.map((f) => f.listingId)).map(([id, v]) => ({ label: label(id), value: v, to: `/numbers/${id}` }));
  const searches = count(d.events.filter((e) => e.type === 'search').map((e) => e.query?.toUpperCase())).map(([q, v]) => ({ label: q, value: v }));
  const days = [...Array(14)].map((_, i) => { const dt = new Date(Date.now() - (13 - i) * 864e5); return dt.toISOString().slice(0, 10); });
  const perDay = days.map((day) => ({ day, v: d.inquiries.filter((q) => q.at.slice(0, 10) === day).length }));
  const maxDay = Math.max(1, ...perDay.map((x) => x.v));
  const perf = all.filter((n) => n.source === 'member').map((n) => ({ n, s: statsFor(d, n.id) })).sort((a, b) => b.s.views - a.s.views).slice(0, 10);
  const dealers = d.users.filter((u) => u.role === 'dealer').map((u) => {
    const ls = d.listings.filter((l) => l.ownerId === u.id);
    const s = ls.reduce((a, l) => { const x = statsFor(d, l.id); return { views: a.views + x.views, inq: a.inq + x.inquiries, offers: a.offers + x.offers }; }, { views: 0, inq: 0, offers: 0 });
    return { u, count: ls.length, live: ls.filter((l) => l.status === 'available').length, ...s };
  });
  const exportCsv = () => {
    const rows = [['listing', 'views', 'favorites', 'inquiries', 'offers'], ...all.map((n) => { const s = statsFor(d, n.id); return [plateLabel(n), s.views, s.favorites, s.inquiries, s.offers]; })];
    const blob = new Blob([rows.map((r) => r.join(',')).join('\n')], { type: 'text/csv' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'plate-culture-listing-performance.csv'; a.click(); URL.revokeObjectURL(a.href);
  };
  return (
    <>
      <p className="muted">{A.lead}</p>
      <div className="row-end"><button type="button" className="btn btn-outline btn-sm" onClick={exportCsv}><Icon name="download" />{A.export}</button></div>
      <div className="report-grid">
        <div className="panel"><h2 className="dash-h2">{A.mostViewed}</h2><BarList rows={viewed} testId="most-viewed" /></div>
        <div className="panel"><h2 className="dash-h2">{A.mostFav}</h2><BarList rows={favd} testId="most-fav" /></div>
        <div className="panel"><h2 className="dash-h2">{A.searches}</h2><BarList rows={searches} testId="top-searches" /></div>
        <div className="panel">
          <h2 className="dash-h2">{A.inquiryVolume}</h2>
          <div className="colchart" role="img" aria-label={`${A.inquiryVolume}: ${perDay.map((x) => `${x.day} ${x.v}`).join(', ')}`} data-testid="inq-chart">
            {perDay.map((x) => (
              <div key={x.day} className="col" title={`${formatDate(x.day, lang)}: ${x.v}`}>
                <span className="col-v num">{x.v || ''}</span>
                <m.span className="col-bar" initial={{ blockSize: 0 }} whileInView={{ blockSize: `${(x.v / maxDay) * 100}%` }} viewport={{ once: true }} transition={{ duration: 0.6 }} />
                <span className="col-l num">{x.day.slice(8)}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
      <h2 className="dash-h2">{A.perf}</h2>
      {perf.length ? (
        <div className="table-wrap"><table className="data-table" data-testid="listing-perf"><thead><tr><th>{p.account.plate}</th><th>{p.account.analytics.views}</th><th>{p.account.analytics.favs}</th><th>{p.account.analytics.inq}</th><th>{p.account.analytics.offers}</th></tr></thead>
          <tbody>{perf.map(({ n, s }) => <tr key={n.id}><td className="ltr">{plateLabel(n)}</td><td className="num">{s.views}</td><td className="num">{s.favorites}</td><td className="num">{s.inquiries}</td><td className="num">{s.offers}</td></tr>)}</tbody></table></div>
      ) : <Empty text={p.account.analytics.none} />}
      <h2 className="dash-h2">{A.dealerPerf}</h2>
      {dealers.length ? (
        <div className="table-wrap"><table className="data-table" data-testid="dealer-perf"><thead><tr><th>{p.auth.roles.dealer}</th><th>{p.account.stat.listings}</th><th>{p.account.stat.live}</th><th>{p.account.analytics.views}</th><th>{p.account.analytics.inq}</th><th>{p.account.analytics.offers}</th></tr></thead>
          <tbody>{dealers.map((x) => <tr key={x.u.id}><td>{x.u.dealer?.company || x.u.name}</td><td className="num">{x.count}</td><td className="num">{x.live}</td><td className="num">{x.views}</td><td className="num">{x.inq}</td><td className="num">{x.offers}</td></tr>)}</tbody></table></div>
      ) : <Empty text={p.account.analytics.none} />}
      <p className="small muted mt">{fmt('{n} events', { n: d.events.length })}</p>
    </>
  );
}

function Newsletter() {
  const { p, lang } = useI18n();
  const list = useDB((d) => d.newsletter);
  if (!list.length) return <Empty text={p.admin.noRows} />;
  return <ul className="row-list" data-testid="admin-newsletter">{list.map((x) => <li key={x.email}><span className="ltr">{x.email}</span><span className="small muted">{formatDate(d10(x.at), lang)}</span></li>)}</ul>;
}
