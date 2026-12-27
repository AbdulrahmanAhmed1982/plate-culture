import { Link, useSearchParams } from 'react-router-dom';
import { useI18n, fmt } from '../i18n';
import { useSeo } from '../hooks/useSeo';
import { useDB, type AuctionType } from '../services/db';
import { phaseOf, POINTS, TIERS, type Phase } from '../services/auctions';
import { AuctionCard, TYPE_ICON, useNow } from '../components/AuctionBits';
import PageHero from '../components/PageHero';
import Icon from '../components/Icon';
import { SITE } from '../config/site';

const TYPES: AuctionType[] = ['open', 'sealed', 'invite'];
const PHASES: Phase[] = ['live', 'upcoming', 'ended'];

export default function Auctions() {
  const { a } = useI18n();
  useSeo(`${a.title} | PLATE CULTURE`, a.lead);
  const now = useNow();
  const all = useDB((d) => d.auctions);
  const [sp, setSp] = useSearchParams();
  const type = TYPES.find((t) => t === sp.get('type')) ?? null;
  const phase = PHASES.find((p) => p === sp.get('phase')) ?? null;
  const set = (k: string, v: string | null) => { const q = new URLSearchParams(sp); if (v) q.set(k, v); else q.delete(k); setSp(q, { replace: true }); };
  const list = all.map((x) => ({ x, p: phaseOf(x, now) }))
    .filter(({ x, p }) => PHASES.includes(p) && (!type || x.type === type) && (!phase || p === phase))
    // Live auctions first (closing soonest), then upcoming (opening soonest), then results (newest).
    .sort((m, n) => PHASES.indexOf(m.p) - PHASES.indexOf(n.p) || (m.p === 'ended' ? n.x.endAt.localeCompare(m.x.endAt) : m.p === 'live' ? m.x.endAt.localeCompare(n.x.endAt) : m.x.startAt.localeCompare(n.x.startAt)));

  return (
    <>
      <PageHero photo="bentley" className="lux-page-hero">
        <p className="eyebrow">{a.eyebrow}</p>
        <h1 className="display-2">{a.title}</h1>
        <p>{a.lead}</p>
      </PageHero>
      <div className="container au-page">
        {SITE.demoMode && <div className="notice" role="note" data-testid="auction-demo"><Icon name="info" /><span>{a.demo}</span></div>}

        <div className="au-types" role="group" aria-label={a.filter.type}>
          {TYPES.map((t) => (
            <button key={t} type="button" className="au-type-card" aria-pressed={type === t} onClick={() => set('type', type === t ? null : t)} data-testid={`type-${t}`}>
              <Icon name={TYPE_ICON[t]} /><b>{a.types[t]}</b><span>{a.typeInfo[t]}</span>
            </button>
          ))}
        </div>

        <div className="au-bar">
          <div className="seg-pills" role="group" aria-label={a.filter.phase}>
            <button type="button" className="pill" aria-pressed={!phase} onClick={() => set('phase', null)}>{a.filter.any}</button>
            {PHASES.map((p) => <button key={p} type="button" className="pill" aria-pressed={phase === p} onClick={() => set('phase', p)} data-testid={`phase-${p}`}>{a.phases[p]}</button>)}
          </div>
          <span className="small muted" aria-live="polite" data-testid="auction-count" data-count={list.length}>{list.length === 1 ? a.count1 : fmt(a.count, { n: list.length })} · {a.time.uae}</span>
        </div>

        {list.length ? <div className="grid-cards au-grid">{list.map(({ x }) => <AuctionCard key={x.id} x={x} />)}</div>
          : <div className="empty-state"><Icon name="gavel" /><p>{a.none}</p>{(type || phase) && <button type="button" className="btn btn-dark btn-sm" onClick={() => setSp({}, { replace: true })}>{a.clear}</button>}</div>}

        <section className="au-how" aria-labelledby="how-h">
          <h2 id="how-h" className="display-2">{a.how.title}</h2>
          <ol>{a.how.items.map((s, i) => <li key={s.t}><span className="num">{i + 1}</span><h3>{s.t}</h3><p>{s.d}</p></li>)}</ol>
        </section>

        <section className="au-rewards" aria-labelledby="rw-h" data-testid="rewards-band">
          <div>
            <h2 id="rw-h" className="display-2">{a.rewards.title}</h2>
            <p>{a.rewards.lead}</p>
            <ul className="rw-earn">
              <li><b className="num ltr">+{POINTS.bid}</b>{a.rewards.kinds.bid}</li>
              <li><b className="num ltr">+{POINTS.win}</b>{a.rewards.kinds.win}</li>
            </ul>
            <Link to="/account?tab=rewards" className="btn btn-gold">{a.rewards.see}</Link>
            <p className="small">{a.rewards.cash}</p>
          </div>
          <ul className="rw-tiers">{TIERS.map((t) => <li key={t.id} className={`tier-${t.id}`}><b>{a.rewards.tiers[t.id]}</b><span className="small">{fmt(a.rewards.from, { n: t.from })}</span><p>{a.rewards.perks[t.id]}</p></li>)}</ul>
        </section>

        <div className="notice neutral" role="note"><Icon name="shield" /><span>{a.legal}</span></div>
      </div>
    </>
  );
}
