import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { m } from 'framer-motion';
import { useI18n, fmt } from '../i18n';
import { useSeo } from '../hooks/useSeo';
import { applyFilters, EMPTY_FILTERS, sortNumbers, type Filters, type SortKey } from '../utils/filters';
import { popularity, useListings } from '../services/market';
import { useDB } from '../services/db';
import { ARTICLES, articlePhoto } from '../data/insights';
import NumberCard from '../components/NumberCard';
import Icon, { type IconName } from '../components/Icon';
import Plate from '../components/Plate';
import HeroScene from '../components/HeroScene';
import MotionLayer, { MotionToggle } from '../components/motion';
import HeroPhoto from '../components/HeroPhoto';
import Photo from '../components/Photo';
import SmartSearch from '../components/SmartSearch';
import PlateDesigner from '../components/PlateDesigner';
import { HomeAuctions } from '../components/AuctionBits';
import ConciergeForm from '../components/ConciergeForm';
import Reveal, { stagger } from '../components/Reveal';

const ease = [0.16, 1, 0.3, 1] as const;

type CatKey = 'single' | 'double' | 'triple' | 'repeating' | 'sequential' | 'symmetrical' | 'rare' | 'collector';
const CATS: { key: CatKey; q: string; f: Partial<Filters>; sample: string }[] = [
  { key: 'single', q: 'digits=1', f: { digits: 1 }, sample: '7' },
  { key: 'double', q: 'digits=2', f: { digits: 2 }, sample: '91' },
  { key: 'triple', q: 'digits=3', f: { digits: 3 }, sample: '888' },
  { key: 'repeating', q: 'trait=repeated', f: { traits: ['repeated'] }, sample: '7777' },
  { key: 'sequential', q: 'trait=sequential', f: { traits: ['sequential'] }, sample: '1234' },
  { key: 'symmetrical', q: 'trait=palindrome', f: { traits: ['palindrome'] }, sample: '1221' },
  { key: 'rare', q: 'trait=double', f: { traits: ['double'] }, sample: '2020' },
  { key: 'collector', q: 'featured=1', f: { featuredOnly: true }, sample: '1' },
];
const WHY_ICONS: IconName[] = ['gem', 'shield', 'search', 'user', 'eye', 'lock'];
const SORTS: SortKey[] = ['featured', 'newest', 'popular', 'price-asc', 'price-desc'];

export default function Home() {
  const { t, p, u, lang } = useI18n();
  useSeo(t.meta.home.title, t.meta.home.desc);
  const all = useListings();
  const pop = useDB(popularity);
  const [sort, setSort] = useState<SortKey>('featured');
  const live = useMemo(() => all.filter((n) => n.status !== 'sold'), [all]);
  const featured = useMemo(() => {
    const base = sort === 'featured' ? live.filter((n) => n.featured) : live;
    return sortNumbers(base, sort, pop).slice(0, 8);
  }, [live, sort, pop]);
  const catCount = (f: Partial<Filters>) => applyFilters(all, { ...EMPTY_FILTERS, ...f }).length;
  const sortLabel: Record<SortKey, string> = {
    featured: t.catalogue.sortOptions.featured, newest: t.catalogue.sortOptions.newest, 'price-asc': t.catalogue.sortOptions['price-asc'], 'price-desc': t.catalogue.sortOptions['price-desc'], popular: p.catalog.popular,
  };

  return (
    <>
      {/* 2 · HERO */}
      <section className="lux-hero" aria-labelledby="hero-h">
        <HeroScene />
        <HeroPhoto />
        <div className="lux-hero-veil" aria-hidden="true" />
        <MotionToggle />
        <div className="container lux-hero-inner">
          <div className="lux-hero-copy">
            <m.p className="eyebrow" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, ease }}>{p.hero.eyebrow}</m.p>
            <h1 id="hero-h" className="display">
              <m.span className="l1" initial={{ opacity: 0, y: 28 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.9, ease, delay: 0.1 }}>{p.hero.title1}</m.span>
              <m.span className="l2" initial={{ opacity: 0, y: 28 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.9, ease, delay: 0.25 }}>{p.hero.title2}</m.span>
            </h1>
            <m.p className="lead" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, ease, delay: 0.45 }}>{p.hero.lead}</m.p>
            <m.div className="ctas" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, ease, delay: 0.6 }}>
              <Link to="/numbers" className="btn btn-gold btn-lg" data-testid="hero-explore">{p.hero.explore}<Icon name="arrow" className="flip-rtl" /></Link>
              <Link to="/list-your-number" className="btn btn-ghost-light btn-lg" data-testid="hero-sell">{p.hero.sell}</Link>
            </m.div>
          </div>
        </div>
      </section>

      {/* 3 · SMART SEARCH */}
      <section className="ss-wrap" aria-label={p.search.title}>
        <div className="container">
          <Reveal y={30}><SmartSearch /></Reveal>
        </div>
      </section>

      {/* 4 · FEATURED */}
      <section className="lux-section">
        <div className="container">
          <Reveal className="lux-head">
            <div>
              <p className="eyebrow ink">{p.featured.eyebrow}</p>
              <h2 className="display-2">{p.featured.title}</h2>
              <p className="sec-lead">{p.featured.lead}</p>
            </div>
            <Link to="/numbers" className="link-arrow">{p.featured.all}<Icon name="arrow" /></Link>
          </Reveal>
          <div className="sort-tabs" role="tablist" aria-label={p.featured.sortLabel}>
            {SORTS.map((s) => (
              <button key={s} type="button" role="tab" aria-selected={sort === s} className={sort === s ? 'on' : ''} onClick={() => setSort(s)} data-testid={`home-sort-${s}`}>{sortLabel[s]}</button>
            ))}
          </div>
          <m.div key={sort} className="grid-cards lux-grid scroller" data-testid="featured" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.4 }}>
            {featured.map((n, i) => (
              <Reveal key={n.id} delay={stagger(i)} y={18}><NumberCard n={n} /></Reveal>
            ))}
          </m.div>
        </div>
      </section>

      <HomeAuctions />

      {/* 5 · CATEGORIES */}
      <section className="lux-section paper">
        <div className="container">
          <Reveal className="lux-head">
            <div>
              <p className="eyebrow ink">{p.categories.eyebrow}</p>
              <h2 className="display-2">{p.categories.title}</h2>
              <p className="sec-lead">{p.categories.lead}</p>
            </div>
          </Reveal>
          <div className="cat-grid" data-testid="categories">
            {CATS.map((c, i) => {
              const n = catCount(c.f);
              return (
                <Reveal key={c.key} delay={stagger(i, 0.05)} y={16}>
                  <Link to={`/numbers?${c.q}`} className={`cat-card cat-${c.key}`} data-testid="category-card">
                    <span className="cat-num ltr" aria-hidden="true">{c.sample}</span>
                    <div className="cat-txt">
                      <h3>{p.categories.items[c.key].t}</h3>
                      <p>{p.categories.items[c.key].d}</p>
                    </div>
                    <span className="cat-foot">{n ? fmt(p.categories.count, { n }) : p.categories.none}<Icon name="arrow" className="flip-rtl" /></span>
                  </Link>
                </Reveal>
              );
            })}
          </div>
          <Reveal y={16}>
            <div className="bike-band" data-testid="bike-band">
              <Photo name="bike" decorative />
              <div className="bb-txt">
                <h3><Icon name="bike" />{u.vehicle.bikesTitle}</h3>
                <p>{u.vehicle.bikesLead}</p>
                <div className="row-actions">
                  <Link to="/numbers?vehicle=bike" className="btn btn-gold" data-testid="home-bikes">{u.vehicle.bikesCta}<Icon name="arrow" className="flip-rtl" /></Link>
                  <Link to="/list-your-number?vehicle=bike" className="btn btn-ghost-light">{p.hero.sell}</Link>
                </div>
              </div>
              <div className="bb-plates" aria-hidden="true"><Plate vehicle="bike" code="2" number="500" emirate="dubai" demo /><Plate vehicle="bike" code="1" number="8080" emirate="dubai" demo /></div>
            </div>
          </Reveal>
        </div>
      </section>

      {/* 6 · DRAW YOUR PLATE */}
      <section className="lux-section dark-lux" id="draw">
        <div className="container">
          <Reveal className="lux-head center">
            <div>
              <p className="eyebrow">{p.designer.eyebrow}</p>
              <h2 className="display-2">{p.designer.title}</h2>
              <p className="sec-lead">{p.designer.lead}</p>
            </div>
          </Reveal>
          <Reveal><PlateDesigner compact /></Reveal>
        </div>
      </section>

      {/* 7 · CONCIERGE */}
      <section className="lux-section" id="concierge">
        <div className="container concierge-wrap">
          <Reveal className="concierge-copy">
            <p className="eyebrow ink">{p.concierge.eyebrow}</p>
            <h2 className="display-2">{p.concierge.title}</h2>
            <p className="sec-lead">{p.concierge.lead}</p>
            <div className="concierge-plates" aria-hidden="true">
              <Photo name="showroom" sizes="(max-width: 900px) 100vw, 40vw" decorative />
              <Plate code="?" number="77??" emirate="abu-dhabi" variant="midnight" />
            </div>
          </Reveal>
          <Reveal delay={0.1} className="concierge-card"><ConciergeForm /></Reveal>
        </div>
      </section>

      {/* 8 · WHY */}
      <section className="lux-section dark-lux why-photo">
        <div className="wp-media" aria-hidden="true"><Photo name="wheel" decorative /><MotionLayer scene="wheel" /></div>
        <div className="container">
          <Reveal className="lux-head">
            <div>
              <p className="eyebrow">{p.why.eyebrow}</p>
              <h2 className="display-2">{p.why.title}</h2>
            </div>
          </Reveal>
          <div className="why-lux">
            {p.why.items.map((w, i) => (
              <Reveal key={w.t} delay={stagger(i, 0.06)} className="why-item">
                <Icon name={WHY_ICONS[i]} className="ic" />
                <h3>{w.t}</h3>
                <p>{w.d}</p>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* 9 · JOURNEYS */}
      <section className="lux-section">
        <div className="container">
          <Reveal className="lux-head center">
            <div>
              <p className="eyebrow ink">{p.journeys.eyebrow}</p>
              <h2 className="display-2">{p.journeys.title}</h2>
            </div>
          </Reveal>
          <div className="journeys">
            {([['buy', '/numbers'], ['sell', '/list-your-number'], ['find', '/find-my-number']] as const).map(([k, to], i) => (
              <Reveal key={k} delay={stagger(i, 0.1)} className="journey">
                <div className="j-media"><Photo name={(['porsche', 'bentley', 'cabin'] as const)[i]} sizes="(max-width: 900px) 100vw, 33vw" /><span className="j-no">0{i + 1}</span></div>
                <h3>{p.journeys[k].t}</h3>
                <ol>{p.journeys[k].s.map((s, j) => <li key={s}><span>{j + 1}</span>{s}</li>)}</ol>
                <Link to={to} className="link-arrow">{k === 'buy' ? p.nav.explore : k === 'sell' ? p.nav.sell : p.nav.find}<Icon name="arrow" /></Link>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* 10 · INSIGHTS */}
      <section className="lux-section paper">
        <div className="container">
          <Reveal className="lux-head">
            <div>
              <p className="eyebrow ink">{p.insights.eyebrow}</p>
              <h2 className="display-2">{p.insights.title}</h2>
              <p className="sec-lead">{p.insights.lead}</p>
            </div>
            <Link to="/insights" className="link-arrow">{p.insights.all}<Icon name="arrow" /></Link>
          </Reveal>
          <div className="insight-grid">
            {ARTICLES.slice(0, 3).map((a, i) => (
              <Reveal key={a.slug} delay={stagger(i, 0.08)}>
                <Link to={`/insights/${a.slug}`} className="insight-card" data-testid="insight-card">
                  <div className="ic-visual"><Photo name={articlePhoto(a.slug)} sizes="(max-width: 900px) 100vw, 33vw" decorative /><Plate code={a.plate.code} number={a.plate.number} emirate={a.plate.emirate} variant={i === 1 ? 'champagne' : i === 2 ? 'midnight' : 'classic'} /></div>
                  <div className="ic-body">
                    <span className="ic-tag">{a.tag[lang]} · {fmt(p.insights.minutes, { n: a.minutes })}</span>
                    <h3>{a.title[lang]}</h3>
                    <p>{a.excerpt[lang]}</p>
                    <span className="link-arrow">{p.insights.read}<Icon name="arrow" /></span>
                  </div>
                </Link>
              </Reveal>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
