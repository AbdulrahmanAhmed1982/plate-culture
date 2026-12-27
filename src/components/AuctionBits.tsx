import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { Link } from 'react-router-dom';
import { useI18n, fmt } from '../i18n';
import { useAuth } from '../services/auth';
import { useDB, type Auction, type AuctionType } from '../services/db';
import { activeAuctionFor, bidsOf, formatUae, hasAccess, phaseOf, tickAuctions, topBid } from '../services/auctions';
import { SITE } from '../config/site';
import { formatPrice } from '../utils/format';
import Plate from './Plate';
import Icon, { type IconName } from './Icon';
import Reveal, { stagger } from './Reveal';

export const TYPE_ICON: Record<AuctionType, IconName> = { open: 'gavel', sealed: 'lock', invite: 'mail' };
export const plateText = (a: Auction) => `${a.plate.code} ${a.plate.number}`.trim();
export const auctionRef = (a: Auction) => a.id.toUpperCase();

/* One shared one-second clock, running only while something on the page shows a countdown. */
let now = Date.now();
let timer: ReturnType<typeof setInterval> | undefined;
const watchers = new Set<() => void>();
function watch(fn: () => void) {
  watchers.add(fn);
  now = Date.now();
  timer ??= setInterval(() => { now = Date.now(); tickAuctions(now); watchers.forEach((w) => w()); }, 1000);
  return () => { watchers.delete(fn); if (!watchers.size) { clearInterval(timer); timer = undefined; } };
}
export const useNow = () => useSyncExternalStore(watch, () => now);

/** Site-wide: opens and closes due auctions on every page, so results and alerts do not wait for the auction page. */
export function useAuctionClock() {
  useEffect(() => {
    tickAuctions();
    const id = setInterval(() => tickAuctions(), 15_000);
    return () => clearInterval(id);
  }, []);
}

export function Countdown({ to, size = 'sm' }: { to: string; size?: 'sm' | 'lg' }) {
  const { a } = useI18n();
  const left = Math.max(0, Math.ceil((new Date(to).getTime() - useNow()) / 1000));
  const d = Math.floor(left / 86400), h = Math.floor(left / 3600) % 24, min = Math.floor(left / 60) % 60, s = left % 60;
  const parts: [number, string][] = d ? [[d, a.time.d], [h, a.time.h], [min, a.time.m]] : [[h, a.time.h], [min, a.time.m], [s, a.time.s]];
  if (size === 'lg' && d) parts.push([s, a.time.s]);
  return (
    <span className={`countdown ${size}${left < 300 ? ' soon' : ''}`} role="timer" data-testid="countdown" data-left={left}>
      {parts.map(([v, u]) => <span key={u} className="cd"><b className="num">{String(v).padStart(2, '0')}</b><i>{u}</i></span>)}
    </span>
  );
}

export function TypeTag({ type }: { type: AuctionType }) {
  const { a } = useI18n();
  return <span className={`au-type t-${type}`}><Icon name={TYPE_ICON[type]} />{a.types[type]}</span>;
}

/** The headline figure of an auction: what this visitor may know about its price right now. */
function useHeadline(x: Auction): { k: string; v: string } {
  const { a, lang } = useI18n();
  const { user } = useAuth();
  const d = useDB((s) => s);
  if (!hasAccess(d, x, user)) return { k: a.card.current, v: a.card.hidden };
  const phase = phaseOf(x);
  const bids = bidsOf(d, x.id);
  if (phase === 'ended') return x.finalPrice ? { k: a.card.final, v: formatPrice(x.finalPrice, lang) } : { k: a.admin.result, v: a.card.unsold };
  if (x.type === 'sealed' && phase === 'live') return { k: a.card.sealed, v: String(bids.length) };
  const top = topBid(bids);
  return top ? { k: a.card.current, v: formatPrice(top.amount, lang) } : { k: a.card.start, v: formatPrice(x.startPrice, lang) };
}

export function AuctionCard({ x }: { x: Auction }) {
  const { t, a, lang } = useI18n();
  const head = useHeadline(x);
  const phase = phaseOf(x);
  return (
    <article className={`card au-card is-${phase}`} data-testid="auction-card" data-id={x.id} data-phase={phase} data-type={x.type}>
      <div className="stage">
        <div className="tags"><span className={`au-phase p-${phase}`}>{a.phases[phase]}</span><TypeTag type={x.type} /></div>
        <Plate {...x.plate} demo={SITE.demoMode && x.plateId.startsWith('pc-')} />
      </div>
      <div className="body">
        <div className="au-head">
          <div><span className="small muted">{head.k}</span><b className="num au-price">{head.v}</b></div>
          <div className="au-when">
            {phase === 'live' || phase === 'upcoming'
              ? <><span className="small muted">{phase === 'live' ? a.time.ends : a.time.starts}</span><Countdown to={phase === 'live' ? x.endAt : x.startAt} /></>
              : <><span className="small muted">{a.time.closedAt}</span><span className="small">{formatUae(x.endAt, lang)}</span></>}
          </div>
        </div>
        <div className="meta"><span>{t.emirates[x.plate.emirate]}</span><span className="ltr">{auctionRef(x)}</span></div>
        <Link to={`/auctions/${x.id}`} className={`btn btn-sm btn-block ${phase === 'live' ? 'btn-gold' : 'btn-outline'}`} aria-label={`${phase === 'live' ? a.card.view : phase === 'upcoming' ? a.card.soon : a.card.result}: ${plateText(x)}`}>
          {phase === 'live' ? a.card.view : phase === 'upcoming' ? a.card.soon : a.card.result}
        </Link>
      </div>
    </article>
  );
}

/** Home page band with the auctions that close first. */
export function HomeAuctions() {
  const { a } = useI18n();
  const all = useDB((d) => d.auctions);
  const list = useMemo(() => all.filter((x) => phaseOf(x) === 'live').sort((x, y) => x.endAt.localeCompare(y.endAt)).slice(0, 4), [all]);
  if (!list.length) return null;
  return (
    <section className="lux-section dark-lux" data-testid="home-auctions">
      <div className="container">
        <Reveal className="lux-head">
          <div><p className="eyebrow">{a.eyebrow}</p><h2 className="display-2">{a.home.title}</h2><p className="sec-lead">{a.home.lead}</p></div>
          <Link to="/auctions" className="link-arrow">{a.home.cta}<Icon name="arrow" /></Link>
        </Reveal>
        <div className="grid-cards lux-grid scroller">{list.map((x, i) => <Reveal key={x.id} delay={stagger(i)} y={18}><AuctionCard x={x} /></Reveal>)}</div>
      </div>
    </section>
  );
}

/** Shown on a plate's own page while it is in an auction. */
export function InAuctionNote({ plateId }: { plateId: string }) {
  const { a, lang } = useI18n();
  const d = useDB((s) => s);
  const x = activeAuctionFor(d, plateId);
  if (!x) return null;
  return (
    <div className="notice au-note" role="note" data-testid="in-auction"><Icon name="gavel" />
      <span><strong>{a.detail.runsIn}</strong> · {a.types[x.type]} · {a.time.closesAt} {formatUae(x.endAt, lang)}<br /><Link to={`/auctions/${x.id}`} className="btn-link">{a.card.view}</Link></span>
    </div>
  );
}

/** Copy feedback that clears itself. */
export function useFlash(): [string, (v: string) => void] {
  const [v, set] = useState('');
  useEffect(() => { if (!v) return; const id = setTimeout(() => set(''), 1800); return () => clearTimeout(id); }, [v]);
  return [v, set];
}

export const bidderName = (a: { detail: { you: string; bidder: string; demoBidder: string } }, userId: string, no: number, me?: string) =>
  userId === me ? a.detail.you : fmt(userId.startsWith('demo-') ? a.detail.demoBidder : a.detail.bidder, { n: no });
