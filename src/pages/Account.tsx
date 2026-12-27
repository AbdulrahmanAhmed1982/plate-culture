import { useEffect, useMemo, useState, type FormEvent } from 'react';
import CodeSelect from '../components/CodeSelect';
import PhotoUpload from '../components/PhotoUpload';
import { loadPhotos, savePhotos } from '../services/photos';
import { Link, useSearchParams } from 'react-router-dom';
import { MovingPhoto } from '../components/PageHero';
import { AnimatePresence, m } from 'framer-motion';
import { useI18n, fmt } from '../i18n';
import { useSeo } from '../hooks/useSeo';
import { useAuth, can } from '../services/auth';
import { update, useDB, type MemberListing, type User } from '../services/db';
import {
  allListings, createListing, deleteListing, editListing, markRead, ownerSetStatus, removeSavedSearch, requestVerification,
  respondOffer, sanitizeListing, setInquiryStatus, statsFor, toggleAlert, type ListingInput,
} from '../services/market';
import { CATEGORIES, EMIRATES, plateLabel } from '../data/catalog';
import { vehicleOf, type CategoryId, type EmirateId, type PlateNumber } from '../data/types';
import VehicleField from '../components/VehicleField';
import { formatDate, formatPrice } from '../utils/format';
import { toLatinDigits } from '../utils/patterns';
import NumberCard from '../components/NumberCard';
import Plate from '../components/Plate';
import Icon, { type IconName } from '../components/Icon';
import Counter from '../components/Counter';
import { MyAuctions, Rewards } from './AccountAuctions';

type Tab = keyof ReturnType<typeof useI18n>['p']['account']['tabs'];
const ICONS: Record<Tab, IconName> = {
  overview: 'grid', wishlist: 'heart', searches: 'search', alerts: 'bell', inquiries: 'chat', offers: 'tag', auctions: 'gavel', rewards: 'star', recent: 'eye',
  listings: 'list', add: 'plus', analytics: 'chart', verification: 'shield', bulk: 'layers', dealer: 'building', plans: 'gem', profile: 'user', prefs: 'sliders',
};

function tabsFor(u: User): Tab[] {
  const base: Tab[] = ['overview', 'wishlist', 'searches', 'alerts', 'inquiries', 'offers', 'auctions', 'rewards', 'recent'];
  const seller: Tab[] = can.sell(u) ? ['listings', 'add', 'analytics', 'verification'] : [];
  const dealer: Tab[] = can.bulk(u) ? ['bulk', 'dealer', 'plans'] : [];
  return [...base, ...seller, ...dealer, 'profile', 'prefs'];
}

const d10 = (iso: string) => iso.slice(0, 10);

export default function Account() {
  const { p } = useI18n();
  const A = p.account;
  useSeo(`${A.title} | PLATE CULTURE`, A.title, { noindex: true });
  const { user } = useAuth();
  const [sp, setSp] = useSearchParams();
  if (!user) return null; // Guard handles redirect
  const tabs = tabsFor(user);
  const tab = (tabs.includes(sp.get('tab') as Tab) ? sp.get('tab') : 'overview') as Tab;
  const go = (t: Tab) => setSp(t === 'overview' ? {} : { tab: t }, { replace: false });

  return (
    <>
    <div className="dash-banner"><MovingPhoto name="silhouette" /></div>
    <section className="dash">
      <div className="container dash-layout">
        <aside className="dash-side" aria-label={A.title}>
          <div className="dash-user">
            <span className="avatar lg" aria-hidden="true">{user.name.charAt(0).toUpperCase()}</span>
            <div><b>{user.name}</b><span className="small muted">{p.auth.roles[user.role]}</span></div>
          </div>
          <nav className="dash-nav" role="tablist" aria-orientation="vertical">
            {tabs.map((t) => (
              <button key={t} type="button" role="tab" aria-selected={tab === t} className={tab === t ? 'on' : ''} onClick={() => go(t)} data-testid={`tab-${t}`}>
                <Icon name={ICONS[t]} /><span>{A.tabs[t]}</span>
              </button>
            ))}
            {user.role === 'admin' && <Link to="/admin" className="dash-admin-link"><Icon name="chart" />{p.nav.admin}</Link>}
          </nav>
        </aside>
        <div className="dash-main" role="tabpanel">
          <h1 className="dash-title">{A.tabs[tab]}</h1>
          <AnimatePresence mode="wait">
            <m.div key={tab} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.25 }}>
              <Panel tab={tab} user={user} go={go} />
            </m.div>
          </AnimatePresence>
        </div>
      </div>
    </section>
    </>
  );
}

function Empty({ text, cta }: { text: string; cta?: React.ReactNode }) {
  return <div className="empty-state small-empty"><Icon name="info" /><p>{text}</p>{cta}</div>;
}

function Panel({ tab, user, go }: { tab: Tab; user: User; go: (t: Tab) => void }) {
  switch (tab) {
    case 'overview': return <Overview user={user} go={go} />;
    case 'wishlist': return <Wishlist user={user} />;
    case 'searches': return <Searches user={user} />;
    case 'alerts': return <Alerts user={user} />;
    case 'inquiries': return <Inquiries user={user} />;
    case 'offers': return <Offers user={user} />;
    case 'auctions': return <MyAuctions user={user} />;
    case 'rewards': return <Rewards user={user} />;
    case 'recent': return <Recent user={user} />;
    case 'listings': return <MyListings user={user} go={go} />;
    case 'add': return <ListingForm user={user} />;
    case 'analytics': return <Analytics user={user} />;
    case 'verification': return <Verification user={user} />;
    case 'bulk': return <Bulk user={user} />;
    case 'dealer': return <DealerProfile user={user} />;
    case 'plans': return <Plans />;
    case 'profile': return <Profile user={user} />;
    case 'prefs': return <Prefs user={user} />;
  }
}

/* --------------------------------------------------------------- overview */
function Overview({ user, go }: { user: User; go: (t: Tab) => void }) {
  const { p } = useI18n();
  const S = p.account.stat;
  const d = useDB((x) => x);
  const mine = d.listings.filter((l) => l.ownerId === user.id);
  const stats = [
    { k: S.wishlist, v: d.favorites.filter((f) => f.userId === user.id).length, t: 'wishlist' as Tab },
    { k: S.searches, v: d.savedSearches.filter((s) => s.userId === user.id).length, t: 'searches' as Tab },
    { k: S.unread, v: d.notifications.filter((n) => n.userId === user.id && !n.read).length, t: 'alerts' as Tab },
    { k: S.offers, v: d.offers.filter((o) => (o.buyerId === user.id || o.sellerId === user.id) && o.status === 'pending').length, t: 'offers' as Tab },
    ...(can.sell(user) ? [
      { k: S.live, v: mine.filter((l) => ['available', 'under-negotiation'].includes(l.status)).length, t: 'listings' as Tab },
      { k: S.pending, v: mine.filter((l) => l.status === 'pending-review').length, t: 'listings' as Tab },
      { k: S.views, v: mine.reduce((a, l) => a + statsFor(d, l.id).views, 0), t: 'analytics' as Tab },
      { k: S.inq, v: d.inquiries.filter((q) => q.toUserId === user.id).length, t: 'inquiries' as Tab },
    ] : []),
  ];
  const recentNotifs = d.notifications.filter((n) => n.userId === user.id).slice(-4).reverse();
  return (
    <>
      <p className="muted">{fmt(p.account.hello, { name: user.name })} · {p.account.role}: <b>{p.auth.roles[user.role]}</b></p>
      <div className="kpi-grid" data-testid="account-kpis">
        {stats.map((s) => (
          <button key={s.k} type="button" className="kpi" onClick={() => go(s.t)}><Counter value={s.v} className="kpi-v num" /><span>{s.k}</span></button>
        ))}
      </div>
      <h2 className="dash-h2">{p.account.tabs.alerts}</h2>
      {recentNotifs.length ? <NotifList items={recentNotifs} /> : <Empty text={p.account.empty.alerts} />}
      <p className="small muted mt"><Icon name="lock" />{p.auth.localNote}</p>
    </>
  );
}

/* --------------------------------------------------------------- buyer */
function useListingMap() {
  const all = useDB(allListings);
  return useMemo(() => new Map(all.map((n) => [n.id, n])), [all]);
}

function Wishlist({ user }: { user: User }) {
  const { p } = useI18n();
  const favs = useDB((d) => d.favorites);
  const map = useListingMap();
  const items = favs.filter((f) => f.userId === user.id).map((f) => map.get(f.listingId)).filter((x): x is PlateNumber => !!x);
  return items.length ? <div className="grid-cards" data-testid="wishlist">{items.map((n) => <NumberCard key={n.id} n={n} />)}</div>
    : <Empty text={p.account.empty.wishlist} cta={<Link to="/numbers" className="btn btn-dark btn-sm">{p.nav.explore}</Link>} />;
}

function Searches({ user }: { user: User }) {
  const { p } = useI18n();
  const all = useDB((d) => d.savedSearches);
  const mine = all.filter((s) => s.userId === user.id);
  if (!mine.length) return <Empty text={p.account.empty.searches} cta={<Link to="/numbers" className="btn btn-dark btn-sm">{p.nav.explore}</Link>} />;
  return (
    <ul className="row-list" data-testid="saved-searches">
      {mine.map((s) => (
        <li key={s.id}>
          <div><b>{s.name}</b><div className="small muted ltr">{decodeURIComponent(s.query) || '—'}</div></div>
          <div className="row-actions">
            <button type="button" className={`toggle${s.alert ? ' on' : ''}`} aria-pressed={s.alert} onClick={() => toggleAlert(user.id, s.id)} data-testid="alert-toggle"><Icon name="bell" />{s.alert ? p.account.alertOn : p.account.alertOff}</button>
            <Link to={`/numbers?${s.query}`} className="btn btn-outline btn-sm">{p.account.run}</Link>
            <button type="button" className="btn-link" onClick={() => removeSavedSearch(user.id, s.id)}>{p.account.remove}</button>
          </div>
        </li>
      ))}
    </ul>
  );
}

function NotifList({ items }: { items: ReturnType<typeof useDB<import('../services/db').Notification[]>> }) {
  const { lang } = useI18n();
  return (
    <ul className="notif-list" data-testid="notif-list">
      <AnimatePresence initial={false}>
        {items.map((n) => (
          <m.li key={n.id} className={n.read ? '' : 'unread'} initial={{ opacity: 0, x: lang === 'ar' ? -12 : 12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0 }}>
            <span className={`n-ic n-${n.type}`}><Icon name={n.type === 'auction' ? 'gavel' : n.type === 'offer' ? 'tag' : n.type === 'inquiry' ? 'chat' : n.type === 'price' ? 'chart' : n.type === 'match' ? 'search' : 'bell'} /></span>
            <div><b>{n.title[lang]}</b><p className="small">{n.body[lang]}</p><time className="small muted" dateTime={n.at}>{formatDate(d10(n.at), lang)}</time></div>
            <Link to={n.link} className="btn btn-outline btn-sm">{lang === 'ar' ? 'فتح' : 'Open'}</Link>
          </m.li>
        ))}
      </AnimatePresence>
    </ul>
  );
}

function Alerts({ user }: { user: User }) {
  const { p } = useI18n();
  const all = useDB((d) => d.notifications);
  const mine = all.filter((n) => n.userId === user.id).slice().reverse();
  if (!mine.length) return <Empty text={p.account.empty.alerts} />;
  return (
    <>
      <div className="row-end"><button type="button" className="btn btn-outline btn-sm" onClick={() => markRead(user.id)} data-testid="mark-all">{p.account.markAll}</button></div>
      <NotifList items={mine} />
    </>
  );
}

function Inquiries({ user }: { user: User }) {
  const { p, lang } = useI18n();
  const A = p.account;
  const all = useDB((d) => d.inquiries);
  const map = useListingMap();
  const sent = all.filter((q) => q.fromUserId === user.id);
  const received = all.filter((q) => q.toUserId === user.id);
  const row = (q: (typeof all)[number], incoming: boolean) => {
    const n = map.get(q.listingId);
    return (
      <tr key={q.id}>
        <td><Link to={`/numbers/${q.listingId}`} className="ltr">{n ? plateLabel(n) : q.listingId}</Link></td>
        <td>{incoming ? <><b>{q.name}</b><div className="small ltr">{q.phone}</div></> : '—'}</td>
        <td className="msg-cell">{q.message}</td>
        <td><span className={`pill-st st-${q.status}`}>{A.inqStatus[q.status]}</span></td>
        <td>{formatDate(d10(q.at), lang)}</td>
        {incoming && <td className="row-actions">{q.status === 'new' && <button type="button" className="btn-link" onClick={() => setInquiryStatus(user, q.id, 'replied')}>{A.replied}</button>}{q.status !== 'closed' && <button type="button" className="btn-link" onClick={() => setInquiryStatus(user, q.id, 'closed')}>{A.close}</button>}</td>}
      </tr>
    );
  };
  if (!sent.length && !received.length) return <Empty text={A.empty.inquiries} />;
  return (
    <>
      {can.sell(user) && (
        <><h2 className="dash-h2">{A.received}</h2>
          {received.length ? <div className="table-wrap"><table className="data-table" data-testid="inq-received"><thead><tr><th>{A.plate}</th><th>{A.from}</th><th>{p.detail.inqMsg}</th><th>{A.status}</th><th>{A.date}</th><th /></tr></thead><tbody>{received.map((q) => row(q, true))}</tbody></table></div> : <Empty text={A.empty.inquiries} />}</>
      )}
      <h2 className="dash-h2">{A.sent}</h2>
      {sent.length ? <div className="table-wrap"><table className="data-table" data-testid="inq-sent"><thead><tr><th>{A.plate}</th><th>{A.from}</th><th>{p.detail.inqMsg}</th><th>{A.status}</th><th>{A.date}</th></tr></thead><tbody>{sent.map((q) => row(q, false))}</tbody></table></div> : <Empty text={A.empty.inquiries} />}
    </>
  );
}

function Offers({ user }: { user: User }) {
  const { p, lang } = useI18n();
  const A = p.account;
  const all = useDB((d) => d.offers);
  const users = useDB((d) => d.users);
  const map = useListingMap();
  const made = all.filter((o) => o.buyerId === user.id);
  const received = all.filter((o) => o.sellerId === user.id);
  const table = (rows: typeof all, incoming: boolean, testId: string) => (
    <div className="table-wrap"><table className="data-table" data-testid={testId}>
      <thead><tr><th>{A.plate}</th><th>{A.amount}</th>{incoming && <th>{A.from}</th>}<th>{A.status}</th><th>{A.date}</th><th /></tr></thead>
      <tbody>{rows.map((o) => {
        const n = map.get(o.listingId);
        return (
          <tr key={o.id}>
            <td><Link to={`/numbers/${o.listingId}`} className="ltr">{n ? plateLabel(n) : o.listingId}</Link>{n && <div className="small muted">{formatPrice(n.price, lang)}</div>}</td>
            <td className="num strong">{formatPrice(o.amount, lang)}</td>
            {incoming && <td>{users.find((u) => u.id === o.buyerId)?.name ?? '—'}{o.message && <div className="small muted">{o.message}</div>}</td>}
            <td><span className={`pill-st st-${o.status}`}>{A.offerStatus[o.status]}</span></td>
            <td>{formatDate(d10(o.at), lang)}</td>
            <td className="row-actions">{o.status === 'pending' && (incoming
              ? <><button type="button" className="btn btn-dark btn-sm" onClick={() => respondOffer(user, o.id, 'accepted')} data-testid="offer-accept">{A.accept}</button><button type="button" className="btn-link" onClick={() => respondOffer(user, o.id, 'declined')} data-testid="offer-decline">{A.decline}</button></>
              : <button type="button" className="btn-link" onClick={() => respondOffer(user, o.id, 'withdrawn')} data-testid="offer-withdraw">{A.withdraw}</button>)}</td>
          </tr>
        );
      })}</tbody>
    </table></div>
  );
  if (!made.length && !received.length) return <Empty text={A.empty.offers} />;
  return (
    <>
      {can.sell(user) && <><h2 className="dash-h2">{A.received}</h2>{received.length ? table(received, true, 'offers-received') : <Empty text={A.empty.offers} />}</>}
      <h2 className="dash-h2">{A.sent}</h2>
      {made.length ? table(made, false, 'offers-made') : <Empty text={A.empty.offers} />}
    </>
  );
}

function Recent({ user }: { user: User }) {
  const { p } = useI18n();
  const ids = useDB((d) => d.recent[user.id] ?? []);
  const map = useListingMap();
  const items = ids.map((id) => map.get(id)).filter((x): x is PlateNumber => !!x);
  return items.length ? <div className="grid-cards" data-testid="recent">{items.map((n) => <NumberCard key={n.id} n={n} />)}</div> : <Empty text={p.account.empty.recent} />;
}

/* --------------------------------------------------------------- seller */
function MyListings({ user, go }: { user: User; go: (t: Tab) => void }) {
  const { t, p, lang } = useI18n();
  const A = p.account;
  const d = useDB((x) => x);
  const mine = d.listings.filter((l) => l.ownerId === user.id);
  const [editing, setEditing] = useState<string | null>(null);
  if (!mine.length) return <Empty text={A.empty.listings} cta={<button type="button" className="btn btn-gold btn-sm" onClick={() => go('add')}>{A.tabs.add}</button>} />;
  return (
    <ul className="listing-rows" data-testid="my-listings">
      {mine.map((l) => {
        const s = statsFor(d, l.id);
        const live = !['pending-review', 'rejected', 'suspended'].includes(l.status);
        return (
          <li key={l.id}>
            <div className="lr-plate"><Plate vehicle={l.vehicle} code={l.code} number={l.number} emirate={l.emirate} /></div>
            <div className="lr-body">
              <div className="lr-top"><b className="num">{formatPrice(l.price, lang)}</b><span className={`pill-st st-${l.status}`} data-testid="listing-status">{A.listingStatus[l.status]}</span>{l.verified && <span className="seller-tag ok"><Icon name="shield" />{p.card.verifiedSeller}</span>}</div>
              <div className="small muted">{t.emirates[l.emirate]} · {t.categories[l.category]} · {l.id.toUpperCase()} · {formatDate(d10(l.createdAt), lang)}</div>
              <div className="small">{A.stat.views} {s.views} · {A.stat.favs} {s.favorites} · {A.stat.inq} {s.inquiries} · {p.account.analytics.offers} {s.offers}</div>
              {l.adminNote && <p className="small notice">{l.adminNote}</p>}
              <div className="row-actions">
                <Link to={`/numbers/${l.id}`} className="btn btn-outline btn-sm">{p.card.details}</Link>
                <button type="button" className="btn btn-outline btn-sm" onClick={() => setEditing(editing === l.id ? null : l.id)} data-testid="edit-listing"><Icon name="edit" />{A.edit}</button>
                {live && l.status !== 'available' && <button type="button" className="btn-link" onClick={() => ownerSetStatus(user, l.id, 'available')}>{A.markAvail}</button>}
                {live && l.status !== 'under-negotiation' && <button type="button" className="btn-link" onClick={() => ownerSetStatus(user, l.id, 'under-negotiation')}>{A.markNeg}</button>}
                {live && l.status !== 'sold' && <button type="button" className="btn-link" onClick={() => ownerSetStatus(user, l.id, 'sold')}>{A.markSold}</button>}
                <button type="button" className="btn-link danger" onClick={() => { if (window.confirm(A.confirmDelete)) deleteListing(user, l.id); }}>{A.delete}</button>
              </div>
              {editing === l.id && <ListingForm user={user} existing={l} onDone={() => setEditing(null)} />}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

function ListingForm({ user, existing, onDone }: { user: User; existing?: MemberListing; onDone?: () => void }) {
  const { t, p, u } = useI18n();
  const A = p.account.add;
  const [f, setF] = useState({
    code: existing?.code ?? '', number: existing?.number ?? '', vehicle: vehicleOf(existing ?? {}), emirate: (existing?.emirate ?? '') as EmirateId | '', category: (existing?.category ?? '') as CategoryId | '',
    price: existing?.price != null ? String(existing.price) : '', onRequest: existing ? existing.price == null : false, negotiable: existing?.negotiable ?? true, description: existing?.description ?? '', ownerConfirmed: !!existing,
  });
  const [err, setErr] = useState('');
  const [photos, setPhotos] = useState<string[]>([]);
  const [stored, setStored] = useState<string[]>([]);
  const editingId = existing?.id;
  useEffect(() => { if (editingId) void loadPhotos(editingId).then((x) => { setPhotos(x); setStored(x); }); }, [editingId]);
  const photosChanged = photos.length !== stored.length || photos.some((x, i) => x !== stored[i]);
  const [done, setDone] = useState('');
  const set = (k: keyof typeof f, v: string | boolean) => { setF((x) => ({ ...x, [k]: v })); setErr(''); };
  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const input = { ...f, price: f.onRequest ? null : Number(f.price) } as unknown as ListingInput;
    if (!sanitizeListing(input, existing) || !f.ownerConfirmed) { setErr(A.invalid); return; }
    if (existing) {
      // Photos first: the listing must not say "in review" for pictures the browser could not keep.
      if (photosChanged && !await savePhotos(existing.id, photos)) { setErr(u.photos.errors.save); return; }
      editListing(user, existing.id, input, photosChanged); onDone?.(); return;
    }
    const m = createListing(user, input);
    if (!m) { setErr(A.invalid); return; }
    const kept = await savePhotos(m.id, photos);
    setDone(m.id.toUpperCase()); setPhotos([]);
    setF({ code: '', number: '', vehicle: f.vehicle, emirate: '', category: '', price: '', onRequest: false, negotiable: true, description: '', ownerConfirmed: false });
    if (!kept) setErr(u.photos.errors.save);
  }
  return (
    <form className="form-card listing-form" noValidate onSubmit={onSubmit} data-testid={existing ? 'edit-form' : 'add-form'}>
      {!existing && <p className="muted">{A.lead}</p>}
      {done && <p className="notice ok-note" role="status" data-testid="add-success"><Icon name="check" />{fmt(A.done, { ref: done })}</p>}
      <VehicleField value={f.vehicle} onChange={(v) => set('vehicle', v)} />
      <div className="lf-preview"><Plate vehicle={f.vehicle} code={f.code || (f.vehicle === 'bike' ? '' : '·')} number={f.number || '0000'} emirate={(f.emirate || 'dubai') as EmirateId} /></div>
      <div className="grid-2">
        <div className="field"><label htmlFor="lf-em">{A.emirate}</label><select id="lf-em" className="select" value={f.emirate} onChange={(e) => set('emirate', e.target.value)} data-testid="lf-emirate"><option value="">{A.choose}</option>{EMIRATES.map((x) => <option key={x} value={x}>{t.emirates[x]}</option>)}</select></div>
        <div className="field"><label htmlFor="lf-cat">{A.category}</label><select id="lf-cat" className="select" value={f.category} onChange={(e) => set('category', e.target.value)} data-testid="lf-category"><option value="">{A.choose}</option>{CATEGORIES.map((x) => <option key={x} value={x}>{t.categories[x]}</option>)}</select></div>
        <div className="field"><label htmlFor="lf-code">{A.code}</label><CodeSelect id="lf-code" vehicle={f.vehicle} emirate={f.emirate} needsEmirate value={f.code} onChange={(v) => set('code', v)} empty={A.choose} data-testid="lf-code" /></div>
        <div className="field"><label htmlFor="lf-num">{A.number}</label><input id="lf-num" className="input ltr-input num" inputMode="numeric" maxLength={5} value={f.number} onChange={(e) => set('number', toLatinDigits(e.target.value).replace(/\D/g, '').slice(0, 5))} data-testid="lf-number" /></div>
        <div className="field"><label htmlFor="lf-price">{A.price}</label><input id="lf-price" className="input ltr-input num" inputMode="numeric" value={f.onRequest ? '' : f.price} disabled={f.onRequest} onChange={(e) => set('price', toLatinDigits(e.target.value).replace(/\D/g, '').slice(0, 10))} data-testid="lf-price" />
          <label className="check"><input type="checkbox" checked={f.onRequest} onChange={(e) => set('onRequest', e.target.checked)} data-testid="lf-on-request" /><span>{p.codes.priceOnRequest}</span></label></div>
        <label className="check" style={{ alignSelf: 'end' }}><input type="checkbox" checked={f.negotiable} onChange={(e) => set('negotiable', e.target.checked)} /><span>{A.negotiable}</span></label>
      </div>
      <div className="field"><label htmlFor="lf-desc">{A.desc}</label><textarea id="lf-desc" className="textarea" maxLength={800} value={f.description} onChange={(e) => set('description', e.target.value)} /></div>
      <PhotoUpload id={existing ? 'lf-photos-edit' : 'lf-photos'} value={photos} onChange={(x) => { setPhotos(x); setErr(''); }} />
      {existing && photosChanged && <p className="hint"><Icon name="info" className="i-inline" /> {u.photos.review}</p>}
      <label className="check"><input type="checkbox" checked={f.ownerConfirmed} onChange={(e) => set('ownerConfirmed', e.target.checked)} data-testid="lf-confirm" /><span>{A.confirm}</span></label>
      {err && <p className="error" role="alert"><Icon name="alert" />{err}</p>}
      <div className="row-actions">
        <button type="submit" className="btn btn-dark" data-testid="lf-submit">{existing ? p.account.save : A.submit}</button>
        {existing && <button type="button" className="btn btn-outline" onClick={onDone}>{p.account.cancel}</button>}
      </div>
    </form>
  );
}

function Analytics({ user }: { user: User }) {
  const { p, lang } = useI18n();
  const A = p.account.analytics;
  const d = useDB((x) => x);
  const mine = d.listings.filter((l) => l.ownerId === user.id);
  const rows = mine.map((l) => ({ l, s: statsFor(d, l.id) }));
  const max = Math.max(1, ...rows.map((r) => r.s.views));
  if (!rows.length) return <Empty text={A.none} />;
  return (
    <>
      <p className="muted">{A.lead}</p>
      <div className="table-wrap"><table className="data-table" data-testid="analytics">
        <thead><tr><th>{A.listing}</th><th>{A.views}</th><th>{A.favs}</th><th>{A.inq}</th><th>{A.offers}</th></tr></thead>
        <tbody>{rows.map(({ l, s }) => (
          <tr key={l.id}>
            <td><span className="ltr">{l.code} {l.number}</span><div className="small muted">{formatPrice(l.price, lang)}</div></td>
            <td><div className="bar-cell"><span className="bar" style={{ inlineSize: `${(s.views / max) * 100}%` }} /><b className="num">{s.views}</b></div></td>
            <td className="num">{s.favorites}</td><td className="num">{s.inquiries}</td><td className="num">{s.offers}</td>
          </tr>
        ))}</tbody>
      </table></div>
    </>
  );
}

function Verification({ user }: { user: User }) {
  const { p, lang } = useI18n();
  const V = p.account.verification;
  const d = useDB((x) => x);
  const mine = d.listings.filter((l) => l.ownerId === user.id);
  const reqs = d.verifications.filter((v) => v.userId === user.id);
  const [note, setNote] = useState('');
  const [listingId, setListingId] = useState('');
  const [sent, setSent] = useState(false);
  const accType = user.role === 'dealer' ? 'dealer' : 'identity';
  return (
    <>
      <p className="muted">{V.lead}</p>
      <div className="panel">
        <h2 className="dash-h2">{V.account}</h2>
        <p><span className={`pill-st st-${user.verification}`} data-testid="account-verif">{V.accountState[user.verification]}</span></p>
        <div className="field"><label htmlFor="vf-note">{V.note}</label><textarea id="vf-note" className="textarea" maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} /></div>
        <div className="row-actions">
          <button type="button" className="btn btn-dark btn-sm" disabled={user.verification === 'pending' || user.verification === 'verified'} onClick={() => { requestVerification(user, accType, null, note); setSent(true); setNote(''); }} data-testid="verif-account">{V.request}</button>
        </div>
        <h2 className="dash-h2">{V.listingReq}</h2>
        <div className="row-actions">
          <select className="select" value={listingId} onChange={(e) => setListingId(e.target.value)} aria-label={V.listingReq}>
            <option value="">{p.account.add.choose}</option>
            {mine.filter((l) => !l.verified).map((l) => <option key={l.id} value={l.id}>{l.code} {l.number}</option>)}
          </select>
          <button type="button" className="btn btn-outline btn-sm" disabled={!listingId} onClick={() => { requestVerification(user, 'ownership', listingId, note); setSent(true); setListingId(''); }} data-testid="verif-listing">{V.request}</button>
        </div>
        {sent && <p className="notice ok-note" role="status"><Icon name="check" />{V.sent}</p>}
      </div>
      {reqs.length > 0 && (
        <><h2 className="dash-h2">{V.history}</h2>
          <ul className="row-list">{reqs.map((r) => <li key={r.id}><div><b>{V.types[r.type]}</b>{r.listingId && <span className="ltr"> · {r.listingId.toUpperCase()}</span>}<div className="small muted">{formatDate(d10(r.at), lang)}</div></div><span className={`pill-st st-${r.status}`}>{V.vStatus[r.status]}</span></li>)}</ul></>
      )}
    </>
  );
}

/* --------------------------------------------------------------- dealer */
function Bulk({ user }: { user: User }) {
  const { p } = useI18n();
  const B = p.account.bulk;
  const [text, setText] = useState('');
  const [confirm, setConfirm] = useState(false);
  const [msgs, setMsgs] = useState<string[]>([]);
  const [done, setDone] = useState(0);
  function run(e: FormEvent) {
    e.preventDefault();
    const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean).slice(0, 200);
    const errs: string[] = []; const ok: ListingInput[] = [];
    lines.forEach((line, i) => {
      const [code, number, emirate, category, price, vehicle] = line.split(/[,;\t]/).map((x) => x?.trim());
      const v = sanitizeListing({ code: code ?? '', number: number ?? '', emirate: emirate as EmirateId, vehicle: /^bike$/i.test(vehicle ?? '') ? 'bike' : 'car', category: category as CategoryId, price: /^poa$/i.test(price ?? '') ? null : Number(price), negotiable: true, description: '', ownerConfirmed: true });
      if (!v) errs.push(fmt(B.invalid, { l: i + 1, e: line })); else ok.push(v);
    });
    if (!confirm) { setMsgs([p.account.add.invalid]); return; }
    setMsgs(errs);
    if (!errs.length) { ok.forEach((v) => createListing(user, v)); setDone(ok.length); setText(''); }
  }
  return (
    <form className="form-card" onSubmit={run} noValidate data-testid="bulk-form">
      <p className="muted">{B.lead}</p>
      <p className="small"><b>{B.ids}:</b> <span className="ltr">{EMIRATES.join(', ')}</span><br /><b>{B.catIds}:</b> <span className="ltr">{CATEGORIES.join(', ')}</span></p>
      <textarea className="textarea mono ltr-input" rows={8} placeholder={B.example} value={text} onChange={(e) => { setText(e.target.value); setDone(0); }} aria-label={B.lead} data-testid="bulk-text" />
      <label className="check"><input type="checkbox" checked={confirm} onChange={(e) => setConfirm(e.target.checked)} data-testid="bulk-confirm" /><span>{B.confirm}</span></label>
      {msgs.map((m) => <p key={m} className="error"><Icon name="alert" />{m}</p>)}
      {done > 0 && <p className="notice ok-note" role="status" data-testid="bulk-done"><Icon name="check" />{fmt(B.done, { n: done })}</p>}
      <button type="submit" className="btn btn-dark" data-testid="bulk-submit">{B.run}</button>
    </form>
  );
}

function DealerProfile({ user }: { user: User }) {
  const { t, p } = useI18n();
  const D = p.account.dealer;
  const [f, setF] = useState(user.dealer ?? { company: '', tradeLicenceRef: '', about: '', emirate: '' as EmirateId | '' });
  const [ok, setOk] = useState(false);
  function save(e: FormEvent) {
    e.preventDefault();
    update((d) => { const u = d.users.find((x) => x.id === user.id); if (u) u.dealer = { company: f.company.slice(0, 100), tradeLicenceRef: f.tradeLicenceRef.slice(0, 40), about: f.about.slice(0, 600), emirate: f.emirate }; });
    setOk(true);
  }
  return (
    <form className="form-card" onSubmit={save} data-testid="dealer-form">
      <p className="muted">{D.lead}</p>
      <div className="grid-2">
        <div className="field"><label htmlFor="dp-co">{D.company}</label><input id="dp-co" className="input" value={f.company} onChange={(e) => setF({ ...f, company: e.target.value })} /></div>
        <div className="field"><label htmlFor="dp-lic">{D.licence}</label><input id="dp-lic" className="input ltr-input" value={f.tradeLicenceRef} onChange={(e) => setF({ ...f, tradeLicenceRef: e.target.value })} /></div>
      </div>
      <div className="field"><label htmlFor="dp-em">{D.emirate}</label><select id="dp-em" className="select" value={f.emirate} onChange={(e) => setF({ ...f, emirate: e.target.value as EmirateId })}><option value="">{p.account.add.choose}</option>{EMIRATES.map((x) => <option key={x} value={x}>{t.emirates[x]}</option>)}</select></div>
      <div className="field"><label htmlFor="dp-ab">{D.about}</label><textarea id="dp-ab" className="textarea" maxLength={600} value={f.about} onChange={(e) => setF({ ...f, about: e.target.value })} /></div>
      {ok && <p className="notice ok-note" role="status"><Icon name="check" />{D.saved}</p>}
      <button type="submit" className="btn btn-dark">{p.common.save}</button>
    </form>
  );
}

function Plans() {
  const { p } = useI18n();
  const P = p.account.plans;
  return (
    <>
      <p className="notice" role="note" data-testid="plans-note"><Icon name="info" />{P.lead}</p>
      <div className="plans">
        {P.items.map((x, i) => (
          <div key={x.t} className={`plan${i === 1 ? ' mid' : ''}`}>
            <span className="badge-soon">{P.badge}</span>
            <h3>{x.t}</h3><p className="plan-price">{x.p}</p>
            <ul>{x.f.map((f) => <li key={f}><Icon name="check" />{f}</li>)}</ul>
            <button type="button" className="btn btn-outline btn-block" disabled>{P.cta}</button>
          </div>
        ))}
      </div>
    </>
  );
}

/* --------------------------------------------------------------- settings */
function Profile({ user }: { user: User }) {
  const { p } = useI18n();
  const P = p.account.profile;
  const { changePassword } = useAuth();
  const [f, setF] = useState({ name: user.name, phone: user.phone });
  const [ok, setOk] = useState(false);
  const [pw, setPw] = useState({ cur: '', next: '' });
  const [pwMsg, setPwMsg] = useState('');
  function save(e: FormEvent) {
    e.preventDefault();
    if (f.name.trim().length < 2) return;
    update((d) => { const u = d.users.find((x) => x.id === user.id); if (u) { u.name = f.name.trim().slice(0, 80); u.phone = f.phone.trim().slice(0, 20); } });
    setOk(true);
  }
  async function savePw(e: FormEvent) {
    e.preventDefault();
    const r = await changePassword(pw.cur, pw.next);
    setPwMsg(r ? p.auth.errors[r] : P.pwSaved);
    if (!r) setPw({ cur: '', next: '' });
  }
  return (
    <>
      <form className="form-card" onSubmit={save} data-testid="profile-form">
        <div className="field"><label htmlFor="pf-name">{P.name}</label><input id="pf-name" className="input" value={f.name} onChange={(e) => { setF({ ...f, name: e.target.value }); setOk(false); }} /></div>
        <div className="field"><label htmlFor="pf-phone">{P.phone}</label><input id="pf-phone" className="input ltr-input" value={f.phone} onChange={(e) => { setF({ ...f, phone: e.target.value }); setOk(false); }} /></div>
        <div className="field"><label htmlFor="pf-email">{P.email}</label><input id="pf-email" className="input ltr-input" value={user.email} disabled /></div>
        {ok && <p className="notice ok-note" role="status"><Icon name="check" />{P.saved}</p>}
        <button type="submit" className="btn btn-dark">{p.common.save}</button>
      </form>
      <form className="form-card mt" onSubmit={savePw}>
        <h2 className="dash-h2">{P.pwTitle}</h2>
        <div className="grid-2">
          <div className="field"><label htmlFor="pw-cur">{P.current}</label><input id="pw-cur" type="password" className="input ltr-input" autoComplete="current-password" value={pw.cur} onChange={(e) => setPw({ ...pw, cur: e.target.value })} /></div>
          <div className="field"><label htmlFor="pw-new">{P.next}</label><input id="pw-new" type="password" className="input ltr-input" autoComplete="new-password" value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} /></div>
        </div>
        {pwMsg && <p className="small" role="status">{pwMsg}</p>}
        <button type="submit" className="btn btn-outline">{P.pwTitle}</button>
      </form>
    </>
  );
}

function Prefs({ user }: { user: User }) {
  const { p } = useI18n();
  const P = p.account.prefs;
  const keys = ['newMatches', 'priceChanges', 'statusUpdates', 'inquiries', 'offers'] as const;
  return (
    <div className="form-card" data-testid="prefs">
      <p className="muted">{P.lead}</p>
      {keys.map((k) => (
        <label key={k} className="switch-row">
          <span>{P[k]}</span>
          <input type="checkbox" role="switch" checked={user.prefs[k]} onChange={(e) => update((d) => { const u = d.users.find((x) => x.id === user.id); if (u) u.prefs[k] = e.target.checked; })} />
        </label>
      ))}
    </div>
  );
}
