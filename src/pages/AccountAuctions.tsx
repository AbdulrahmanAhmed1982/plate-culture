import { Link } from 'react-router-dom';
import { useI18n, fmt } from '../i18n';
import { useDB, type User } from '../services/db';
import { bidsOf, formatUae, phaseOf, pointsOf, POINTS, TIERS, tierOf, topBid } from '../services/auctions';
import { plateText } from '../components/AuctionBits';
import { formatPrice } from '../utils/format';
import Icon from '../components/Icon';

/** Auctions this member joined: their limit, deposit and result. */
export function MyAuctions({ user }: { user: User }) {
  const { a, lang } = useI18n();
  const d = useDB((s) => s);
  const rows = d.auctionEntries.filter((e) => e.userId === user.id).flatMap((e) => { const x = d.auctions.find((y) => y.id === e.auctionId); return x ? [{ e, x }] : []; })
    .sort((m, n) => n.e.at.localeCompare(m.e.at));
  if (!rows.length) return <div className="empty-state small-empty"><Icon name="gavel" /><p>{a.mine.none}</p><Link to="/auctions" className="btn btn-dark btn-sm">{a.home.cta}</Link></div>;
  return (
    <div className="table-wrap"><table className="data-table" data-testid="my-auctions">
      <thead><tr><th>{a.admin.plate}</th><th>{a.mine.best}</th><th>{a.mine.limit}</th><th>{a.mine.deposit}</th><th>{a.mine.status}</th><th>{a.time.closesAt}</th></tr></thead>
      <tbody>{rows.map(({ e, x }) => {
        const phase = phaseOf(x);
        const all = bidsOf(d, x.id);
        const best = topBid(all.filter((b) => b.userId === user.id));
        const st = phase === 'cancelled' ? a.phases.cancelled : phase === 'ended' ? (x.winnerId === user.id ? a.mine.won : a.mine.lost) : !best ? a.mine.registered : x.type === 'sealed' ? a.mine.offerIn : topBid(all)?.userId === user.id ? a.mine.leading : a.mine.outbid;
        return (
          <tr key={x.id}>
            <td><Link to={`/auctions/${x.id}`} className="ltr strong">{plateText(x)}</Link><div className="small muted">{a.types[x.type]}</div></td>
            <td className="num">{best ? formatPrice(best.amount, lang) : '—'}</td><td className="num">{formatPrice(e.limit, lang)}</td>
            <td className="num">{formatPrice(e.deposit, lang)}<div className="small muted">{a.mine.depositStatus[e.status]}</div></td>
            <td><span className={`pill-st${st === a.mine.won || st === a.mine.leading ? ' st-available' : st === a.mine.outbid ? ' st-under-negotiation' : ''}`} data-testid="my-auction-status">{st}</span></td>
            <td>{formatUae(x.endAt, lang)}</td>
          </tr>
        );
      })}</tbody>
    </table></div>
  );
}

export function Rewards({ user }: { user: User }) {
  const { a, lang } = useI18n();
  const d = useDB((s) => s);
  const points = pointsOf(d, user.id);
  const tier = tierOf(points);
  const next = TIERS.find((t) => t.from > points);
  const log = d.rewards.filter((r) => r.userId === user.id).slice().reverse();
  const signed = (n: number) => (n > 0 ? `+${n}` : String(n));
  return (
    <div data-testid="rewards">
      <p className="muted">{a.rewards.lead}</p>
      <div className={`rw-card tier-${tier}`}>
        <span>{a.rewards.tiers[tier]}</span>
        <b className="num" data-testid="reward-points" data-value={points}>{fmt(a.rewards.points, { n: points })}</b>
        <div className="rw-track" role="progressbar" aria-valuemin={0} aria-valuemax={next?.from ?? points} aria-valuenow={points} aria-label={a.rewards.title}><i style={{ inlineSize: `${next ? (points / next.from) * 100 : 100}%` }} /></div>
        <small>{next ? fmt(a.rewards.next, { n: next.from - points, tier: a.rewards.tiers[next.id] }) : a.rewards.top}</small>
      </div>
      <ul className="rw-tiers">{TIERS.map((t) => <li key={t.id} className={`tier-${t.id}${t.id === tier ? ' on' : ''}`}><b>{a.rewards.tiers[t.id]}</b><span className="small">{fmt(a.rewards.from, { n: t.from })}</span><p>{a.rewards.perks[t.id]}</p></li>)}</ul>
      <h2 className="dash-h2">{a.rewards.earn}</h2>
      <ul className="rw-earn">{(['bid', 'win', 'default'] as const).map((k) => <li key={k}><b className="num ltr">{signed(POINTS[k])}</b>{a.rewards.kinds[k]}</li>)}</ul>
      <h2 className="dash-h2">{a.rewards.history}</h2>
      {log.length ? <ul className="row-list">{log.map((r) => { const x = d.auctions.find((y) => y.id === r.auctionId); return <li key={r.id}><span>{a.rewards.kinds[r.kind]}{x && <> · <span className="ltr">{plateText(x)}</span></>}<span className="small muted"> · {formatUae(r.at, lang)}</span></span><b className="num ltr">{signed(r.points)}</b></li>; })}</ul>
        : <p className="muted">{a.rewards.none}</p>}
      <p className="small muted mt">{a.rewards.cash}</p>
    </div>
  );
}
