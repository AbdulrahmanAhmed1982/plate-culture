import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useI18n, fmt } from '../i18n';
import { useSeo } from '../hooks/useSeo';
import { CATEGORIES, EMIRATES, NUMBERS, WANTED } from '../data/catalog';
import { listingsFor } from '../utils/matching';
import WantedCard from '../components/WantedCard';
import { sortNumbers } from '../utils/filters';
import { generalMessage } from '../utils/whatsapp';
import NumberCard from '../components/NumberCard';
import Icon, { type IconName } from '../components/Icon';
import Plate from '../components/Plate';
import CarArt from '../components/CarArt';
import WhatsAppButton from '../components/WhatsAppButton';
import en from '../i18n/en';
import type { CategoryId } from '../data/types';

const SAMPLE: Record<CategoryId, string> = {
  repeated: '7777', short: '91', pattern: '1212', classic: '1000', personal: '1971', 'smart-deal': '40877',
};
const STEP_ICONS: IconName[] = ['compass', 'search', 'chat', 'shield', 'key'];
const WHY_ICONS: IconName[] = ['sparkle', 'lock', 'eye', 'shield'];

export default function Home() {
  const { t, lang } = useI18n();
  useSeo(t.meta.home.title, t.meta.home.desc);
  const nav = useNavigate();
  const [q, setQ] = useState('');

  const visible = NUMBERS.filter((n) => n.status !== 'sold');
  const featured = sortNumbers(visible.filter((n) => n.featured), 'featured').slice(0, 4);
  const recent = sortNumbers(visible, 'newest').filter((n) => !featured.includes(n)).slice(0, 4);
  const countBy = (pred: (n: (typeof NUMBERS)[number]) => boolean) => NUMBERS.filter(pred).length;
  const countLabel = (c: number) => (c === 1 ? t.common.oneNumber : c === 0 ? t.common.noNumbers : c === 2 && lang === 'ar' ? 'رقمان' : fmt(t.common.numbersCount, { n: c }));

  function onSearch(e: FormEvent) {
    e.preventDefault();
    nav(q.trim() ? `/numbers?q=${encodeURIComponent(q.trim())}` : '/numbers');
  }

  return (
    <>
      {/* HERO */}
      <section className="hero">
        <div className="lines" aria-hidden="true" />
        <div className="container inner">
          <div>
            <p className="eyebrow">{t.home.eyebrow}</p>
            <h1>{t.home.title1}<span className="gold">{t.home.title2}</span></h1>
            <p className="lead">{t.home.lead}</p>
            <div className="ctas">
              <Link to="/numbers" className="btn btn-gold btn-lg">{t.common.explore}<Icon name="arrow" className="flip-rtl" /></Link>
              <Link to="/list-your-number" className="btn btn-ghost-light btn-lg">{t.common.listYours}</Link>
            </div>
            <form className="hero-search" role="search" onSubmit={onSearch}>
              <Icon name="search" />
              <label htmlFor="hero-q" className="visually-hidden">{t.catalogue.search}</label>
              <input id="hero-q" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t.home.searchPlaceholder} inputMode="search" autoComplete="off" />
              <button className="btn btn-gold" type="submit">{t.home.searchCta}</button>
            </form>
            <div className="hero-stats">
              <div><b>7</b><span>{t.home.stats.emirates}</span></div>
              <div><b>{CATEGORIES.length}</b><span>{t.home.stats.styles}</span></div>
              <div><b>{NUMBERS.length}</b><span>{t.home.stats.listings}</span></div>
            </div>
          </div>
          <div className="hero-art">
            <div className="halo" aria-hidden="true" />
            <CarArt title={t.home.heroArt} />
            <div className="plate-float" aria-hidden="true">
              <Plate code="PC" number="2026" emirate="dubai" demo />
            </div>
          </div>
        </div>
      </section>

      {/* SMART SEARCH SHORTCUTS */}
      <section className="smart-strip" aria-labelledby="smart-h">
        <div className="container smart-inner">
          <div>
            <h2 id="smart-h">{t.home.smartTitle}</h2>
            <p>{t.home.smartLead}</p>
          </div>
          <div className="chips" data-testid="smart-chips">
            <Link className="chip ltr" to="/numbers?q=77%3F%3F">77??</Link>
            <Link className="chip ltr" to="/numbers?pattern=AABB">AABB</Link>
            <Link className="chip ltr" to="/numbers?pattern=ABBA">ABBA</Link>
            <Link className="chip" to="/numbers?trait=repeated">{t.identity.traits.repeated.t}</Link>
            <Link className="chip" to="/numbers?trait=palindrome">{t.identity.traits.palindrome.t}</Link>
            <Link className="chip" to="/numbers?trait=sequential">{t.identity.traits.sequential.t}</Link>
            <Link className="chip" to="/numbers?trait=short">{t.identity.traits.short.t}</Link>
          </div>
        </div>
      </section>

      {/* EMIRATES */}
      <section className="section">
        <div className="container">
          <div className="sec-head">
            <div>
              <h2 className="sec-title">{t.home.emiratesTitle}</h2>
              <p className="sec-lead">{t.home.emiratesLead}</p>
            </div>
          </div>
          <div className="emirates-grid">
            {EMIRATES.map((e, i) => (
              <Link key={e} to={`/numbers?emirate=${e}`} className={`em-card${i === 0 ? ' lead-card' : ''}`} data-testid="emirate-card">
                <span className="mono" aria-hidden="true">{en.emirates[e].split(' ').map((w) => w[0]).join('')}</span>
                <div>
                  {lang === 'ar' && <div className="en">{en.emirates[e]}</div>}
                  <div className="name">{t.emirates[e]}</div>
                </div>
                <div className="count">{countLabel(countBy((n) => n.emirate === e))}<Icon name="arrow" className="flip-rtl" /></div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* FEATURED */}
      <section className="section white">
        <div className="container">
          <div className="sec-head">
            <div>
              <p className="eyebrow">{t.home.eyebrow.split('·')[0].trim()}</p>
              <h2 className="sec-title">{t.home.featuredTitle}</h2>
              <p className="sec-lead">{t.home.featuredLead}</p>
            </div>
            <Link to="/numbers?featured=1" className="link-arrow">{t.common.viewAll}<Icon name="arrow" /></Link>
          </div>
          <div className="grid-cards scroller" data-testid="featured">
            {featured.map((n) => <NumberCard key={n.id} n={n} />)}
          </div>
        </div>
      </section>

      {/* RECENT */}
      <section className="section">
        <div className="container">
          <div className="sec-head">
            <div>
              <h2 className="sec-title">{t.home.recentTitle}</h2>
              <p className="sec-lead">{t.home.recentLead}</p>
            </div>
            <Link to="/numbers?sort=newest" className="link-arrow">{t.common.viewAll}<Icon name="arrow" /></Link>
          </div>
          <div className="grid-cards scroller" data-testid="recent">
            {recent.map((n) => <NumberCard key={n.id} n={n} />)}
          </div>
        </div>
      </section>

      {/* STYLES */}
      <section className="section dark">
        <div className="container">
          <div className="sec-head">
            <div>
              <h2 className="sec-title">{t.home.stylesTitle}</h2>
              <p className="sec-lead">{t.home.stylesLead}</p>
            </div>
          </div>
          <div className="styles-grid">
            {CATEGORIES.map((c) => (
              <Link key={c} to={`/numbers?category=${c}`} className="style-card" data-testid="style-card">
                <span className="sample" aria-hidden="true">{SAMPLE[c]}</span>
                <h3>{t.categories[c]}</h3>
                <p>{t.categoryDesc[c]}</p>
                <div className="foot"><span>{countLabel(countBy((n) => n.category === c))}</span><Icon name="arrow" className="flip-rtl" /></div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* WANTED */}
      <section className="section white">
        <div className="container">
          <div className="sec-head">
            <div>
              <h2 className="sec-title">{t.home.wantedTitle}</h2>
              <p className="sec-lead">{t.home.wantedLead}</p>
            </div>
            <Link to="/wanted" className="link-arrow">{t.home.wantedCta}<Icon name="arrow" /></Link>
          </div>
          <p className="small muted sample-line"><Icon name="info" />{t.wanted.sampleNotice}</p>
          <div className="wanted-grid three" data-testid="home-wanted">
            {WANTED.slice(0, 3).map((w) => <WantedCard key={w.id} w={w} matches={listingsFor(w, NUMBERS).length} compact />)}
          </div>
          <div className="row-center">
            <Link to="/wanted/new" className="btn btn-dark">{t.home.ctaRequest}</Link>
          </div>
        </div>
      </section>

      {/* HOW */}
      <section className="section">
        <div className="container">
          <div className="sec-head">
            <div>
              <h2 className="sec-title">{t.home.howTitle}</h2>
              <p className="sec-lead">{t.home.howLead}</p>
            </div>
            <Link to="/how-it-works" className="link-arrow">{t.home.howMore}<Icon name="arrow" /></Link>
          </div>
          <ol className="steps" style={{ listStyle: 'none' }}>
            {t.how.steps.map((s, i) => (
              <li className="step" key={s.t}>
                <div className="ic"><Icon name={STEP_ICONS[i]} /></div>
                <div className="n">0{i + 1}</div>
                <h3>{s.t}</h3>
                <p>{s.d}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* PLATE STUDIO + MATCHING */}
      <section className="section white">
        <div className="container tools-grid">
          <div className="studio-promo" data-testid="home-studio">
            <div className="txt">
              <p className="eyebrow">{t.studio.eyebrow}</p>
              <h2 className="sec-title">{t.home.studioTitle}</h2>
              <p>{t.home.studioLead}</p>
              <Link to="/studio" className="btn btn-gold">{t.home.studioCta}<Icon name="arrow" className="flip-rtl" /></Link>
              <p className="small fine">{t.studio.disclaimer}</p>
            </div>
            <div className="plates" aria-hidden="true">
              <Plate code="A" number="2026" emirate="abu-dhabi" variant="midnight" />
              <Plate code="S" number="777" emirate="sharjah" variant="champagne" />
            </div>
          </div>
          <Link to="/matching" className="match-promo" data-testid="home-matching">
            <Icon name="layers" className="ic" />
            <h3>{t.home.matchingTitle}</h3>
            <p>{t.home.matchingLead}</p>
            <span className="link-arrow">{t.home.matchingCta}<Icon name="arrow" /></span>
          </Link>
        </div>
      </section>

      {/* WHY */}
      <section className="section dark">
        <div className="container">
          <div className="sec-head">
            <div>
              <h2 className="sec-title">{t.home.whyTitle}</h2>
            </div>
          </div>
          <div className="why-grid">
            {t.home.why.map((w, i) => (
              <div className="why" key={w.t}>
                <Icon name={WHY_ICONS[i]} className="ic" />
                <h3>{w.t}</h3>
                <p>{w.d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="section">
        <div className="container">
          <div className="cta-band">
            <div>
              <h2>{t.home.ctaTitle}</h2>
              <p>{t.home.ctaLead}</p>
            </div>
            <div className="ctas">
              <Link to="/list-your-number" className="btn btn-gold btn-lg">{t.common.listYours}</Link>
              <Link to="/wanted/new" className="btn btn-ghost-light btn-lg" data-testid="cta-request">{t.home.ctaRequest}</Link>
              <WhatsAppButton text={generalMessage()} label={t.home.ctaWhatsapp} className="btn btn-ghost-light btn-lg" />
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
