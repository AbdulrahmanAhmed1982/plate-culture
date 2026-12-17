import { useEffect } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useI18n, fmt } from '../i18n';
import { useSeo, absoluteUrl } from '../hooks/useSeo';
import { getNumberById, NUMBERS, plateLabel, refOf } from '../data/catalog';
import { similarTo } from '../utils/filters';
import { formatDate, formatPrice } from '../utils/format';
import { enquiryMessage, whatsappConfigured } from '../utils/whatsapp';
import { SITE } from '../config/site';
import Plate from '../components/Plate';
import StatusBadge from '../components/StatusBadge';
import NumberCard from '../components/NumberCard';
import WhatsAppButton from '../components/WhatsAppButton';
import ShareButton from '../components/ShareButton';
import Icon from '../components/Icon';
import NotFound from './NotFound';

export default function NumberDetail() {
  const { id } = useParams();
  const n = getNumberById(id);
  return n ? <Detail id={n.id} /> : <NotFound variant="number" />;
}

function Detail({ id }: { id: string }) {
  const { t, lang } = useI18n();
  const n = getNumberById(id)!;
  const label = plateLabel(n);
  const price = formatPrice(n.price, lang);
  useSeo(
    fmt(t.meta.number.title, { plate: label, emirate: t.emirates[n.emirate] }),
    fmt(t.meta.number.desc, { plate: label, emirate: t.emirates[n.emirate], category: t.categories[n.category], price }),
  );
  useEffect(() => {
    document.body.classList.add('has-mobile-bar');
    return () => document.body.classList.remove('has-mobile-bar');
  }, []);

  const similar = similarTo(n, NUMBERS, 4);
  const url = absoluteUrl(`/numbers/${n.id}`);
  const sold = n.status === 'sold';
  const msg = enquiryMessage(label);

  return (
    <>
      <section className="detail-hero">
        <div className="container">
          <nav aria-label={t.detail.breadcrumbs} className="crumbs">
            <Link to="/">{t.nav.home}</Link><Icon name="chevron" className="flip-rtl" />
            <Link to="/numbers">{t.nav.numbers}</Link><Icon name="chevron" className="flip-rtl" />
            <span aria-current="page" className="ltr">{refOf(n)}</span>
          </nav>
          <div className="detail-stage">
            <span className="ref-line">{refOf(n)} · {t.emirates[n.emirate].toUpperCase()}</span>
            <h1 className="visually-hidden">{label} — {t.emirates[n.emirate]}</h1>
            <Plate code={n.code} number={n.number} emirate={n.emirate} demo={SITE.demoMode} label={`${label} — ${t.emirates[n.emirate]}`} />
            <div className="floor" aria-hidden="true" />
          </div>
        </div>
      </section>

      <div className="container detail-body">
        <div className="detail-main">
          {SITE.demoMode && (
            <div className="notice" role="note"><Icon name="info" /><span>{t.demo.listingNote}</span></div>
          )}
          {sold && <div className="notice neutral" role="note"><Icon name="info" /><span>{t.detail.soldNote}</span></div>}

          <section className="panel">
            <h2>{t.detail.about}</h2>
            <p className="desc">{n.description[lang]}</p>
          </section>

          <section className="panel">
            <dl className="specs" data-testid="specs">
              <div><dt>{t.detail.emirate}</dt><dd>{t.emirates[n.emirate]}</dd></div>
              <div><dt>{t.detail.category}</dt><dd><Link to={`/numbers?category=${n.category}`} className="link-arrow" style={{ color: 'inherit' }}>{t.categories[n.category]}</Link></dd></div>
              <div><dt>{t.detail.status}</dt><dd><StatusBadge status={n.status} /></dd></div>
              <div><dt>{t.detail.digits}</dt><dd className="num">{n.number.length}</dd></div>
              <div><dt>{t.detail.ref}</dt><dd><span className="ltr">{refOf(n)}</span></dd></div>
              <div><dt>{t.detail.updated}</dt><dd><time dateTime={n.updatedAt}>{formatDate(n.updatedAt, lang)}</time></dd></div>
            </dl>
          </section>

          <section className="notice neutral" aria-labelledby="before">
            <Icon name="shield" />
            <div><strong id="before">{t.detail.noteTitle}. </strong>{t.detail.note}</div>
          </section>
        </div>

        <aside className="buy-box panel" aria-label={t.common.askingPrice}>
          <div className="top">
            <div>
              <div className="label">{t.common.askingPrice}</div>
              <div className="price num" data-testid="price">{price}</div>
              <div className="label">{n.negotiable ? t.common.negotiable : t.common.fixed}</div>
            </div>
            <StatusBadge status={n.status} />
          </div>
          <div className="actions">
            {!sold && <WhatsAppButton text={msg} label={t.common.enquire} className="btn btn-wa btn-lg btn-block" />}
            <div className="row2">
              <ShareButton title={fmt(t.detail.shareTitle, { plate: label })} url={url} className="btn btn-outline" />
              <Link to="/numbers" className="btn btn-outline">{t.nav.numbers}</Link>
            </div>
          </div>
          {!whatsappConfigured() && <p className="small">{t.common.whatsappNotConfigured}</p>}
        </aside>
      </div>

      {similar.length > 0 && (
        <section className="section white tight">
          <div className="container">
            <div className="sec-head"><h2 className="sec-title">{t.detail.similar}</h2>
              <Link to={`/numbers?category=${n.category}`} className="link-arrow">{t.common.viewAll}<Icon name="arrow" /></Link></div>
            <div className="grid-cards scroller" data-testid="similar">
              {similar.map((s) => <NumberCard key={s.id} n={s} />)}
            </div>
          </div>
        </section>
      )}

      <div className="mobile-bar">
        <div className="p"><b className="num">{price}</b><span>{label} · {t.emirates[n.emirate]}</span></div>
        {!sold ? <WhatsAppButton text={msg} label={t.common.enquire} className="btn btn-wa" /> : <StatusBadge status={n.status} />}
      </div>
    </>
  );
}
