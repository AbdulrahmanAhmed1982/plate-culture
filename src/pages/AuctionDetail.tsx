import { useState, type FormEvent } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useI18n, fmt } from '../i18n';
import { useSeo } from '../hooks/useSeo';
import { useAuth } from '../services/auth';
import { useDB, type Auction, type DB, type User } from '../services/db';
import {
  bidderNo, bidsOf, blockedReason, depositPctFor, entryOf, formatUae, hasAccess, joinAuction, leaveAuction, minBid, phaseOf, placeBid, pointsOf,
  redeemInvite, tierOf, topBid, visibleBids, type BidError,
} from '../services/auctions';
import { auctionRef, bidderName, Countdown, plateText, TypeTag, useNow } from '../components/AuctionBits';
import { MovingPhoto } from '../components/PageHero';
import { SITE } from '../config/site';
import { formatPrice } from '../utils/format';
import { toLatinDigits } from '../utils/patterns';
import FormField, { aria, CheckField } from '../components/FormField';
import Modal from '../components/Modal';
import Plate from '../components/Plate';
import Icon from '../components/Icon';
import NotFound from './NotFound';

const digits = (s: string) => toLatinDigits(s).replace(/\D/g, '').slice(0, 9);
const grouped = (s: string) => (s ? Number(s).toLocaleString('en-US') : '');

export default function AuctionDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const x = useDB((d) => d.auctions).find((a) => a.id === id?.toLowerCase());
  if (!x || (phaseOf(x) === 'draft' && user?.role !== 'admin')) return <NotFound />;
  return <Detail x={x} />;
}

function Detail({ x }: { x: Auction }) {
  const { t, a, lang } = useI18n();
  const { user } = useAuth();
  const now = useNow();
  const d = useDB((s) => s);
  const label = plateText(x);
  useSeo(`${a.types[x.type]} · ${label} | PLATE CULTURE`, `${a.types[x.type]} · ${label} · ${t.emirates[x.plate.emirate]}`, { noindex: !!x.sample || x.type === 'invite' });
  const phase = phaseOf(x, now);
  const access = hasAccess(d, x, user);
  const bids = visibleBids(d, x, user, now);
  const total = bidsOf(d, x.id).length;
  const top = topBid(bids);
  const secret = x.type === 'sealed' && phase !== 'ended';
  const pct = depositPctFor(d, x, user?.id);
  const reserve = x.reserve == null ? a.detail.noReserve : secret ? a.detail.reserveSealed : !access ? a.card.hidden : top && top.amount >= x.reserve ? a.detail.met : a.detail.notMet;

  return (
    <>
      <section className="detail-hero au-hero">
        <MovingPhoto name={x.plate.vehicle === 'bike' ? 'bike' : 'rain'} />
        <div className="container">
          <nav className="crumbs" aria-label={t.detail.breadcrumbs}><Link to="/auctions">{a.detail.back}</Link><Icon name="chevron" className="flip-rtl" /><span aria-current="page" className="ltr">{auctionRef(x)}</span></nav>
          <div className="au-stage">
            <div className="au-plate"><Plate {...x.plate} demo={SITE.demoMode && x.plateId.startsWith('pc-')} /></div>
            <div className="au-clock">
              <div className="au-tags"><span className={`au-phase p-${phase}`} data-testid="auction-phase" data-phase={phase}>{a.phases[phase]}</span><TypeTag type={x.type} /></div>
              <h1>{label} <small>{t.emirates[x.plate.emirate]}</small></h1>
              {(phase === 'live' || phase === 'upcoming') && <><span className="cd-label">{phase === 'live' ? a.time.ends : a.time.starts}</span><Countdown size="lg" to={phase === 'live' ? x.endAt : x.startAt} /></>}
              <p className="small">{a.typeInfo[x.type]}</p>
            </div>
          </div>
        </div>
      </section>

      <div className="container detail-body au-body">
        <div className="detail-main">
          {SITE.demoMode && <div className="notice" role="note"><Icon name="info" /><span>{a.demo}</span></div>}
          <section className="panel">
            <dl className="au-facts">
              <div><dt>{a.time.opensAt}</dt><dd>{formatUae(x.startAt, lang)}</dd></div>
              <div><dt>{phase === 'ended' ? a.time.closedAt : a.time.closesAt}</dt><dd data-testid="closes-at">{formatUae(x.endAt, lang)}</dd></div>
              <div><dt>{a.card.start}</dt><dd className="num">{formatPrice(x.startPrice, lang)}</dd></div>
              {x.type !== 'sealed' && <div><dt>{a.detail.increment}</dt><dd className="num">{formatPrice(x.increment, lang)}</dd></div>}
              <div><dt>{a.detail.reserve}</dt><dd data-testid="reserve">{reserve}</dd></div>
              <div><dt>{a.detail.deposit}</dt><dd>{fmt(a.detail.depositOf, { n: x.depositPct })}{user && pct !== x.depositPct && <small className="ok-text">{fmt(a.detail.yours, { n: pct, tier: a.rewards.tiers[tierOf(pointsOf(d, user.id))] })}</small>}</dd></div>
            </dl>
            <p className="small muted">{a.time.uae}{x.type !== 'sealed' && x.extendMin > 0 && ` ${fmt(a.detail.late, { n: x.extendMin })}`}{x.extensions > 0 && ` ${fmt(a.time.extended, { n: x.extensions })}`}</p>
            {x.notes && <><h2 className="mt">{a.detail.notes}</h2><p className="desc">{x.notes}</p></>}
            {d.listings.some((l) => l.id === x.plateId) || x.plateId.startsWith('pc-') ? <Link to={`/numbers/${x.plateId}`} className="btn-link">{a.detail.plate}<Icon name="arrow" className="flip-rtl" /></Link> : null}
          </section>

          {access && phase !== 'upcoming' && phase !== 'draft' && (
            <section className="panel" data-testid="bid-log">
              <h2>{secret || x.type === 'sealed' ? a.detail.logSealed : a.detail.log}</h2>
              {secret && <p className="small" data-testid="sealed-count" data-count={total}><Icon name="lock" className="i-inline" /> {fmt(a.detail.sealedCount, { n: total })}</p>}
              {!total ? <p className="muted">{a.detail.noBids}</p> : (
                <ol className="bid-log">
                  {[...bids].sort((m, n) => n.amount - m.amount || m.at.localeCompare(n.at)).slice(0, 30).map((b) => (
                    <li key={b.id} className={b.userId === user?.id ? 'me' : ''}>
                      <span>{bidderName(a, b.userId, bidderNo(d, x.id, b.userId), user?.id)}{!secret && b.id === top?.id && <em>{phase === 'ended' && x.winnerId ? a.result.winner : a.detail.leading}</em>}</span>
                      <b className="num">{formatPrice(b.amount, lang)}</b><time className="small muted" dateTime={b.at}>{formatUae(b.at, lang)}</time>
                    </li>
                  ))}
                </ol>
              )}
            </section>
          )}
        </div>
        <aside className="au-side"><SidePanel x={x} d={d} user={user} now={now} access={access} /></aside>
      </div>
    </>
  );
}

function SidePanel({ x, d, user, now, access }: { x: Auction; d: DB; user: User | null; now: number; access: boolean }) {
  const { a, lang } = useI18n();
  const phase = phaseOf(x, now);
  const entry = entryOf(d, x.id, user?.id);
  const top = topBid(visibleBids(d, x, user, now));
  const [raise, setRaise] = useState(false);

  if (phase === 'cancelled') return <section className="panel buy-box"><h2>{a.detail.cancelled}</h2>{x.cancelReason && <p>{x.cancelReason}</p>}</section>;
  if (phase === 'ended') {
    const mine = !!user && x.winnerId === user.id;
    const title = x.outcome === 'unsold' || !x.outcome ? a.result.unsold : x.outcome === 'defaulted' ? a.result.defaulted : mine ? a.result.youWon : a.result.won;
    return (
      <section className={`panel buy-box au-result${mine ? ' won' : ''}`} data-testid="auction-result" data-outcome={x.outcome}>
        <h2>{title}</h2>
        {x.finalPrice && access ? <p className="au-big num">{formatPrice(x.finalPrice, lang)}</p> : null}
        <p className="small muted">{x.outcome === 'unsold' ? a.result.unsoldLead : x.outcome === 'completed' ? a.result.completed : mine && x.outcome === 'pending' ? a.result.youWonLead : ''}</p>
        {entry && <p className="small"><Icon name="shield" className="i-inline" /> {a.detail.deposit}: <b className="num">{formatPrice(entry.deposit, lang)}</b> · {a.mine.depositStatus[entry.status]}</p>}
        <Link to="/auctions" className="btn btn-outline btn-block">{a.home.cta}</Link>
      </section>
    );
  }
  if (!access) return <InviteGate x={x} user={user} />;

  const why = blockedReason(d, x, user);
  return (
    <section className="panel buy-box au-box" data-testid="auction-box">
      {x.type !== 'sealed' && <div className="au-now"><span className="small muted">{top ? a.card.current : a.card.start}</span><p className="au-big num" data-testid="current-bid" data-value={top?.amount ?? x.startPrice}>{formatPrice(top?.amount ?? x.startPrice, lang)}</p>
        {top && top.userId === user?.id && <span className="pill-st st-available" data-testid="leading"><Icon name="check" className="i-inline" /> {a.bid.leadingNow}</span>}</div>}
      {!user ? <Link to={`/login?next=${encodeURIComponent(`/auctions/${x.id}`)}`} className="btn btn-gold btn-block" data-testid="auction-login">{a.join.login}</Link>
        : why ? <p className="notice neutral"><Icon name="info" /><span data-testid="blocked">{a.errors[why]}</span></p>
          : !entry || raise ? <JoinForm x={x} d={d} user={user} onDone={() => setRaise(false)} />
            : <>
              {phase === 'live' ? <BidForm x={x} d={d} user={user} /> : <p className="notice ok-note"><Icon name="check" /><span>{a.join.done}. {a.join.opens}</span></p>}
              <dl className="au-mine" data-testid="my-entry">
                <div><dt>{a.join.yourLimit}</dt><dd className="num">{formatPrice(entry.limit, lang)}</dd></div>
                <div><dt>{a.join.held}</dt><dd className="num" data-testid="my-deposit" data-value={entry.deposit}>{formatPrice(entry.deposit, lang)}</dd></div>
              </dl>
              <div className="row-actions">
                <button type="button" className="btn-link" onClick={() => setRaise(true)} data-testid="raise-limit">{a.join.raise}</button>
                {!bidsOf(d, x.id).some((b) => b.userId === user.id) && <button type="button" className="btn-link danger" onClick={() => leaveAuction(user, x.id)} data-testid="leave">{a.join.leave}</button>}
              </div>
            </>}
    </section>
  );
}

function InviteGate({ x, user }: { x: Auction; user: User | null }) {
  const { a } = useI18n();
  const [sp] = useSearchParams();
  const [code, setCode] = useState(sp.get('invite') ?? '');
  const [bad, setBad] = useState(false);
  const demo = x.invites.find((i) => i.reusable);
  const back = `/auctions/${x.id}${code ? `?invite=${encodeURIComponent(code)}` : ''}`;
  return (
    <section className="panel buy-box" data-testid="invite-gate">
      <h2><Icon name="mail" />{a.invite.title}</h2>
      <p className="small muted">{a.invite.lead} {x.goldAccess && a.invite.gold}</p>
      {!user ? <Link to={`/login?next=${encodeURIComponent(back)}`} className="btn btn-gold btn-block">{a.join.login}</Link> : (
        <form className="modal-form" onSubmit={(e) => { e.preventDefault(); setBad(!redeemInvite(user, x.id, code)); }} noValidate>
          <FormField id="inv-code" label={a.invite.code} error={bad ? a.invite.bad : undefined}><input {...aria('inv-code', bad ? a.invite.bad : undefined)} className="input ltr-input" value={code} onChange={(e) => { setCode(e.target.value.toUpperCase().slice(0, 20)); setBad(false); }} autoComplete="off" data-testid="invite-code" /></FormField>
          <button type="submit" className="btn btn-gold btn-block" data-testid="invite-submit">{a.invite.submit}</button>
        </form>
      )}
      {demo && SITE.demoMode && <p className="small muted">{fmt(a.invite.demoCode, { code: demo.code })}</p>}
    </section>
  );
}

function JoinForm({ x, d, user, onDone }: { x: Auction; d: DB; user: User; onDone: () => void }) {
  const { a, p, lang } = useI18n();
  const entry = entryOf(d, x.id, user.id);
  const [limit, setLimit] = useState('');
  const [ok, setOk] = useState(!!entry);
  const [err, setErr] = useState<BidError | 'terms' | null>(null);
  const pct = depositPctFor(d, x, user.id);
  const least = minBid(d, x);
  const deposit = Math.max(entry?.deposit ?? 0, Math.ceil((Number(limit) * pct) / 100));
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!ok) return setErr('terms');
    const r = joinAuction(user, x.id, Number(limit));
    setErr(r);
    if (!r) onDone();
  };
  const limErr = err && err !== 'terms' ? a.errors[err] : undefined;
  return (
    <form className="modal-form" onSubmit={submit} noValidate data-testid="join-form">
      <h2>{entry ? a.join.raise : a.join.title}</h2>
      <p className="small muted">{a.join.lead}</p>
      <FormField id="jl" label={a.join.limit} error={limErr} hint={fmt(a.bid.min, { n: formatPrice(entry ? Math.max(least, entry.limit + 1) : least, lang) })}>
        <input {...aria('jl', limErr, 'h')} className="input ltr-input num" inputMode="numeric" value={grouped(limit)} onChange={(e) => { setLimit(digits(e.target.value)); setErr(null); }} data-testid="join-limit" />
      </FormField>
      <div className="au-deposit"><span>{a.join.deposit} ({pct}%)</span><b className="num" data-testid="join-deposit" data-value={deposit}>{formatPrice(deposit, lang)}</b></div>
      <p className="small muted"><Icon name="shield" className="i-inline" /> {a.join.noMoney}</p>
      {!entry && <CheckField id="jt" checked={ok} onChange={(v) => { setOk(v); setErr(null); }} error={err === 'terms' ? a.errors.terms : undefined} testId="join-terms">{a.join.terms}</CheckField>}
      <button type="submit" className="btn btn-gold btn-block" data-testid="join-submit">{entry ? a.join.raise : a.join.submit}</button>
      {entry && <button type="button" className="btn-link" onClick={onDone}>{p.common.cancel}</button>}
    </form>
  );
}

function BidForm({ x, d, user }: { x: Auction; d: DB; user: User }) {
  const { a, p, lang } = useI18n();
  const sealed = x.type === 'sealed';
  const least = minBid(d, x);
  const entry = entryOf(d, x.id, user.id)!;
  const mine = topBid(bidsOf(d, x.id).filter((b) => b.userId === user.id));
  const leading = !sealed && topBid(bidsOf(d, x.id))?.userId === user.id;
  const [amount, setAmount] = useState('');
  const [err, setErr] = useState<BidError | null>(null);
  const [ask, setAsk] = useState(false);
  const [done, setDone] = useState(false);
  const change = (v: string) => { setAmount(v); setErr(null); setDone(false); };
  const review = (e: FormEvent) => {
    e.preventDefault();
    const n = Number(amount);
    const bad: BidError | null = !n ? 'amount' : n < least ? 'min' : n > entry.limit ? 'over' : null;
    setErr(bad);
    if (!bad) setAsk(true);
  };
  const confirm = () => { const r = placeBid(user, x.id, Number(amount)); setAsk(false); setErr(r); if (!r) { setDone(true); setAmount(''); } };
  if (leading) return null;
  const message = err ? a.errors[err] : undefined;
  return (
    <>
      <form className="modal-form" onSubmit={review} noValidate data-testid="bid-form">
        <h2>{sealed ? a.bid.sealedTitle : a.bid.title}</h2>
        {sealed && <p className="small muted">{a.bid.sealedLead}</p>}
        {sealed && mine && <p className="small strong" data-testid="my-offer" data-value={mine.amount}>{fmt(a.bid.current, { n: formatPrice(mine.amount, lang) })}</p>}
        {!sealed && <div className="quick-bids">{[0, 1, 4].map((k) => least + k * x.increment).filter((n) => n <= entry.limit).map((n) => <button key={n} type="button" className="chip num" aria-pressed={Number(amount) === n} onClick={() => change(String(n))} data-testid="quick-bid">{n.toLocaleString('en-US')}</button>)}</div>}
        <FormField id="bd" label={a.bid.amount} error={message} hint={fmt(a.bid.min, { n: formatPrice(least, lang) })}>
          <input {...aria('bd', message, 'h')} className="input ltr-input num" inputMode="numeric" value={grouped(amount)} onChange={(e) => change(digits(e.target.value))} data-testid="bid-amount" />
        </FormField>
        <button type="submit" className="btn btn-gold btn-block" data-testid="bid-review">{sealed && mine ? a.bid.replace : a.bid.submit}</button>
        <p className="small ok-text" role="status" data-testid="bid-ok">{done ? a.bid.ok : ''}</p>
      </form>
      <Modal open={ask} onClose={() => setAsk(false)} title={a.bid.confirmTitle} testId="bid-confirm">
        <p className="au-big num">{formatPrice(Number(amount), lang)}</p>
        <p className="ltr strong">{plateText(x)}</p>
        <p className="small muted">{sealed ? a.bid.sealedLead : a.bid.confirmLead} {a.join.noMoney}</p>
        <div className="modal-actions"><button type="button" className="btn btn-outline" onClick={() => setAsk(false)}>{p.common.cancel}</button><button type="button" className="btn btn-gold" onClick={confirm} data-testid="bid-yes">{fmt(a.bid.confirm, { n: formatPrice(Number(amount), lang) })}</button></div>
      </Modal>
    </>
  );
}
