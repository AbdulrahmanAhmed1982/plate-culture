import { useMemo, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useI18n, fmt } from '../i18n';
import { useSeo } from '../hooks/useSeo';
import { EMIRATES, plateLabel } from '../data/catalog';
import type { EmirateId } from '../data/types';
import { ARTICLES, articlePhoto, getArticle } from '../data/insights';
import { clearCompare, toggleCompare, useListings, valuate } from '../services/market';
import { useDB } from '../services/db';
import { analyze } from '../utils/identity';
import { formatDate, formatPrice } from '../utils/format';
import { toLatinDigits } from '../utils/patterns';
import NumberCard, { SellerTag } from '../components/NumberCard';
import ConciergeForm from '../components/ConciergeForm';
import Plate from '../components/Plate';
import StatusBadge from '../components/StatusBadge';
import CodeSelect from '../components/CodeSelect';
import Icon from '../components/Icon';
import Reveal, { stagger } from '../components/Reveal';
import PageHero from '../components/PageHero';
import Photo from '../components/Photo';
import type { PhotoName } from '../data/photos';
import NotFound from './NotFound';

export function PageHead({ eyebrow, title, lead, photo, children }: { eyebrow?: string; title: string; lead?: string; photo?: PhotoName; children?: React.ReactNode }) {
  return (
    <PageHero photo={photo} className="lux-page-hero">
      {eyebrow && <p className="eyebrow">{eyebrow}</p>}
      <h1 className="display-2">{title}</h1>
      {lead && <p>{lead}</p>}
      {children}
    </PageHero>
  );
}

/* ---------------------------------------------------------------- Find My Number */
export function FindMyNumber() {
  const { p } = useI18n();
  useSeo(`${p.concierge.pageTitle} | PLATE CULTURE`, p.concierge.lead);
  return (
    <>
      <PageHead photo="cabin" eyebrow={p.concierge.eyebrow} title={p.concierge.title} lead={p.concierge.lead} />
      <section className="section">
        <div className="container narrow-form"><div className="form-card"><ConciergeForm /></div></div>
      </section>
    </>
  );
}

/* ---------------------------------------------------------------- Valuation */
export function Valuation() {
  const { t, p, lang } = useI18n();
  const V = p.valuation;
  useSeo(`${V.title} | PLATE CULTURE`, V.lead);
  const all = useListings();
  const [f, setF] = useState({ emirate: 'dubai' as EmirateId, code: '', number: '' });
  const [run, setRun] = useState<typeof f | null>(null);
  const res = useMemo(() => (run ? valuate(all, run.emirate, run.code, run.number) : null), [all, run]);
  const valid = /^\d{1,5}$/.test(f.number);
  function onSubmit(e: FormEvent) { e.preventDefault(); if (valid) setRun({ ...f }); }
  return (
    <>
      <PageHead photo="tail" eyebrow={V.eyebrow} title={V.title} lead={V.lead} />
      <section className="section">
        <div className="container val-layout">
          <form className="form-card val-form" onSubmit={onSubmit} noValidate data-testid="valuation-form">
            <div className="field"><label htmlFor="v-em">{V.emirate}</label>
              <select id="v-em" className="select" value={f.emirate} onChange={(e) => setF({ ...f, emirate: e.target.value as EmirateId })}>{EMIRATES.map((x) => <option key={x} value={x}>{t.emirates[x]}</option>)}</select></div>
            <div className="grid-2">
              <div className="field"><label htmlFor="v-code">{V.code}</label><CodeSelect id="v-code" emirate={f.emirate} value={f.code} onChange={(code) => setF({ ...f, code })} empty={p.codes.none} data-testid="v-code" /></div>
              <div className="field"><label htmlFor="v-num">{V.number}</label><input id="v-num" className="input ltr-input num" inputMode="numeric" maxLength={5} value={f.number} onChange={(e) => setF({ ...f, number: toLatinDigits(e.target.value).replace(/\D/g, '').slice(0, 5) })} data-testid="v-number" /></div>
            </div>
            <div className="val-preview"><Plate code={f.code || '·'} number={f.number || '0000'} emirate={f.emirate} /></div>
            <button type="submit" className="btn btn-gold btn-lg btn-block" disabled={!valid} data-testid="v-submit">{V.run}</button>
            <p className="small muted">{V.legal}</p>
          </form>
          <div className="val-result" aria-live="polite">
            {res && (
              <Reveal className="panel" data-testid="valuation-result">
                <div className="val-top">
                  <span className={`conf conf-${res.confidence}`} data-testid="v-confidence">{V.conf[res.confidence]}</span>
                  <span className="small muted">{V.traits}: {res.traits.map((x) => t.identity.traits[x].t).join(' · ')}</span>
                </div>
                {res.confidence === 'none' ? (
                  <p className="val-none" data-testid="v-unavailable">{V.unavailable}</p>
                ) : (
                  <>
                    <p className="label">{V.range}</p>
                    <p className="val-range num" data-testid="v-range">{formatPrice(res.low!, lang)} — {formatPrice(res.high!, lang)}</p>
                    <p className="small muted">{fmt(V.basedOn, { n: res.comparables.length, tx: res.transactionsUsed })}</p>
                    {res.confidence === 'low' && <p className="notice"><Icon name="alert" />{V.lowNote}</p>}
                    <h3 className="mt">{V.comps}</h3>
                    <ul className="comp-list">{res.comparables.map((n) => (
                      <li key={n.id}><Link to={`/numbers/${n.id}`} className="ltr">{plateLabel(n)}</Link><span>{t.emirates[n.emirate]}</span><b className="num">{formatPrice(n.price, lang)}</b><span className="small muted">{t.common.askingPrice}</span></li>
                    ))}</ul>
                  </>
                )}
                <p className="small muted mt">{V.legal}</p>
              </Reveal>
            )}
            <div className="panel">
              <h3>{V.expert}</h3>
              <p className="small muted">{V.expertLead}</p>
              <ConciergeForm kind="valuation" initial={run ? { emirate: run.emirate, code: run.code, pattern: run.number } : undefined} key={run ? `${run.emirate}${run.code}${run.number}` : 'x'} />
            </div>
          </div>
        </div>
      </section>
    </>
  );
}

/* ---------------------------------------------------------------- Compare */
export function Compare() {
  const { t, p, u, lang } = useI18n();
  const C = p.compare;
  useSeo(`${C.title} | PLATE CULTURE`, C.lead, { noindex: true });
  const ids = useDB((d) => d.compare);
  const all = useListings();
  const items = ids.map((id) => all.find((n) => n.id === id)).filter((x): x is NonNullable<typeof x> => !!x);
  return (
    <>
      <PageHead photo="match" title={C.title} lead={C.lead} />
      <section className="section">
        <div className="container">
          {items.length === 0 ? (
            <div className="empty-state" data-testid="compare-empty"><Icon name="scale" /><p>{C.empty}</p><Link to="/numbers" className="btn btn-dark">{p.nav.explore}</Link></div>
          ) : (
            <>
              <div className="table-wrap">
                <table className="cmp-table" data-testid="compare-table">
                  <thead><tr><th scope="col"><span className="visually-hidden">—</span></th>{items.map((n) => (
                    <th key={n.id} scope="col"><Plate code={n.code} number={n.number} emirate={n.emirate} vehicle={n.vehicle} /><div className="cmp-actions"><Link to={`/numbers/${n.id}`} className="btn btn-outline btn-sm">{p.card.details}</Link><button type="button" className="btn-link" onClick={() => toggleCompare(n.id)}>{C.remove}</button></div></th>
                  ))}</tr></thead>
                  <tbody>
                    <tr><th scope="row">{C.rows.price}</th>{items.map((n) => <td key={n.id} className="num strong">{formatPrice(n.price, lang)}</td>)}</tr>
                    <tr><th scope="row">{u.vehicle.label}</th>{items.map((n) => <td key={n.id}>{n.vehicle === 'bike' ? u.vehicle.oneBike : u.vehicle.oneCar}</td>)}</tr>
                    <tr><th scope="row">{C.rows.emirate}</th>{items.map((n) => <td key={n.id}>{t.emirates[n.emirate]}</td>)}</tr>
                    <tr><th scope="row">{C.rows.code}</th>{items.map((n) => <td key={n.id} className="ltr">{n.code || '—'}</td>)}</tr>
                    <tr><th scope="row">{C.rows.digits}</th>{items.map((n) => <td key={n.id} className="num">{n.number.length}</td>)}</tr>
                    <tr><th scope="row">{C.rows.pattern}</th>{items.map((n) => <td key={n.id}>{analyze(n.number).map((x) => t.identity.traits[x].t).join(' · ')}</td>)}</tr>
                    <tr><th scope="row">{C.rows.status}</th>{items.map((n) => <td key={n.id}><StatusBadge status={n.status} /></td>)}</tr>
                    <tr><th scope="row">{C.rows.seller}</th>{items.map((n) => <td key={n.id}>{n.source === 'member' ? n.sellerName : p.detail.sampleSeller}</td>)}</tr>
                    <tr><th scope="row">{C.rows.verification}</th>{items.map((n) => <td key={n.id}><SellerTag n={n} /></td>)}</tr>
                    <tr><th scope="row">{C.rows.listed}</th>{items.map((n) => <td key={n.id}>{formatDate(n.addedAt, lang)}</td>)}</tr>
                  </tbody>
                </table>
              </div>
              <div className="row-center"><button type="button" className="btn btn-outline" onClick={clearCompare}>{C.clear}</button></div>
            </>
          )}
        </div>
      </section>
    </>
  );
}

/* ---------------------------------------------------------------- Sold archive */
export function Sold() {
  const { p } = useI18n();
  useSeo(`${p.sold.title} | PLATE CULTURE`, p.sold.lead);
  const sold = useListings().filter((n) => n.status === 'sold');
  return (
    <>
      <PageHead photo="wanted" title={p.sold.title} lead={p.sold.lead} />
      <section className="section">
        <div className="container">
          {sold.length ? <div className="grid-cards" data-testid="sold-grid">{sold.map((n) => <NumberCard key={n.id} n={n} />)}</div>
            : <div className="empty-state"><Icon name="archive" /><p>{p.sold.empty}</p></div>}
        </div>
      </section>
    </>
  );
}

/* ---------------------------------------------------------------- Insights */
export function Insights() {
  const { p, lang } = useI18n();
  useSeo(`${p.insights.title} | PLATE CULTURE`, p.insights.lead);
  return (
    <>
      <PageHead photo="dawn" eyebrow={p.insights.eyebrow} title={p.insights.title} lead={p.insights.lead} />
      <section className="section">
        <div className="container insight-grid two">
          {ARTICLES.map((a, i) => (
            <Reveal key={a.slug} delay={stagger(i, 0.06)}>
              <Link to={`/insights/${a.slug}`} className="insight-card" data-testid="insight-card">
                <div className="ic-visual"><Photo name={articlePhoto(a.slug)} sizes="(max-width: 900px) 100vw, 50vw" decorative /><Plate code={a.plate.code} number={a.plate.number} emirate={a.plate.emirate} variant={i % 3 === 1 ? 'champagne' : i % 3 === 2 ? 'midnight' : 'classic'} /></div>
                <div className="ic-body">
                  <span className="ic-tag">{a.tag[lang]} · {fmt(p.insights.minutes, { n: a.minutes })}</span>
                  <h2>{a.title[lang]}</h2>
                  <p>{a.excerpt[lang]}</p>
                  <span className="link-arrow">{p.insights.read}<Icon name="arrow" /></span>
                </div>
              </Link>
            </Reveal>
          ))}
        </div>
        <p className="container small muted">{p.insights.disclaimer}</p>
      </section>
    </>
  );
}

export function Article() {
  const { slug } = useParams();
  const { p, lang } = useI18n();
  const a = getArticle(slug);
  useSeo(a ? `${a.title[lang]} | PLATE CULTURE` : 'PLATE CULTURE', a ? a.excerpt[lang] : '');
  if (!a) return <NotFound />;
  return (
    <article>
      <PageHero photo={articlePhoto(a.slug)} className="lux-page-hero article-hero">
          <Link to="/insights" className="link-arrow back"><Icon name="arrow" className="flip-rtl rot180" />{p.insights.back}</Link>
          <p className="eyebrow">{a.tag[lang]} · {fmt(p.insights.minutes, { n: a.minutes })}</p>
          <h1 className="display-2">{a.title[lang]}</h1>
          <p>{a.excerpt[lang]}</p>
          <div className="article-plate"><Plate code={a.plate.code} number={a.plate.number} emirate={a.plate.emirate} variant="midnight" /></div>
      </PageHero>
      <section className="section">
        <div className="container prose" data-testid="article-body">
          {a.body[lang].map((para, i) => <p key={i}>{para}</p>)}
          <p className="notice neutral"><Icon name="info" />{p.insights.disclaimer}</p>
        </div>
      </section>
    </article>
  );
}

/* ---------------------------------------------------------------- FAQ & Guidelines */
export function Faq() {
  const { p } = useI18n();
  useSeo(`${p.faq.title} | PLATE CULTURE`, p.faq.items[0].a);
  return (
    <>
      <PageHead photo="gclass" title={p.faq.title} />
      <section className="section">
        <div className="container prose faq" data-testid="faq">
          {p.faq.items.map((x, i) => (
            <details key={x.q} open={i === 0}><summary>{x.q}<Icon name="plus" /></summary><p>{x.a}</p></details>
          ))}
        </div>
      </section>
    </>
  );
}

export function Guidelines() {
  const { p } = useI18n();
  useSeo(`${p.guidelines.title} | PLATE CULTURE`, p.guidelines.lead);
  return (
    <>
      <PageHead photo="match" title={p.guidelines.title} lead={p.guidelines.lead} />
      <section className="section">
        <div className="container guide-list" data-testid="guidelines">
          {p.guidelines.items.map((x, i) => (
            <Reveal key={x.t} delay={stagger(i, 0.05)} className="guide-item"><span className="g-no">{String(i + 1).padStart(2, '0')}</span><div><h2>{x.t}</h2><p>{x.d}</p></div></Reveal>
          ))}
          <div className="row-center"><Link to="/register?role=seller" className="btn btn-gold btn-lg">{p.nav.sell}</Link></div>
        </div>
      </section>
    </>
  );
}
