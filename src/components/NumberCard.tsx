import { Link } from 'react-router-dom';
import type { PlateNumber } from '../data/types';
import { plateLabel, refOf } from '../data/catalog';
import { useI18n, fmt } from '../i18n';
import { formatDate, formatPrice } from '../utils/format';
import { sellerTypeOf } from '../utils/filters';
import { SITE } from '../config/site';
import Plate from './Plate';
import StatusBadge from './StatusBadge';
import Icon from './Icon';
import FavButton from './FavButton';
import { CompareToggle } from './CompareBar';
import { useEnquiry } from './Enquiry';

/** Who listed it. Samples say so; "verified" appears only after a real check by the admin. */
export function SellerTag({ n }: { n: PlateNumber }) {
  const { p } = useI18n();
  if (n.source !== 'member') return <span className="seller-tag sample" title={p.detail.sampleSellerNote}>{p.card.sample}</span>;
  return n.sellerVerified
    ? <span className="seller-tag ok" data-testid="verified-seller"><Icon name="shield" />{p.card.verifiedSeller}</span>
    : <span className="seller-tag">{p.card.pendingVerif}</span>;
}

export default function NumberCard({ n, view = 'grid' }: { n: PlateNumber; view?: 'grid' | 'list' }) {
  const { t, p, u, lang } = useI18n();
  const enquiry = useEnquiry();
  const label = plateLabel(n);
  const sold = n.status === 'sold';
  const seller = sellerTypeOf(n);
  const len = n.number.length;
  return (
    <article className={`card${sold ? ' is-sold' : ''}${view === 'list' ? ' is-list' : ''}`} data-testid="number-card" data-id={n.id}>
      <div className="stage">
        <div className="tags">
          <StatusBadge status={n.status} />
          <FavButton id={n.id} />
        </div>
        <Plate code={n.code} number={n.number} emirate={n.emirate} vehicle={n.vehicle} demo={SITE.demoMode && n.source !== 'member'} />
      </div>
      <div className="body">
        <div className="price-line">
          <div className={`price num${n.price == null && !sold ? ' poa' : ''}`}>
            {sold ? (n.soldPriceDisclosed && n.soldPrice ? formatPrice(n.soldPrice, lang) : p.sold.priceHidden) : formatPrice(n.price, lang)}
            {n.price != null && !sold && <small>{n.negotiable ? t.common.negotiable : t.common.fixed}</small>}
          </div>
        </div>
        <div className="meta">
          <span>{t.emirates[n.emirate]}</span>
          {n.vehicle === 'bike' && <span className="m-bike"><Icon name="bike" />{u.vehicle.oneBike}</span>}
          <span>{t.categories[n.category]}</span>
          <span className="m-extra">{len === 1 ? u.card.digits1 : fmt(u.card.digits, { n: len })}</span>
        </div>
        <div className="who">
          {seller && <span className="seller-type"><Icon name={seller === 'dealer' ? 'building' : 'user'} />{u.card[seller]}</span>}
          <SellerTag n={n} />
          {n.featured && <span className="feat"><Icon name="star" />{lang === 'ar' ? 'مميز' : 'Featured'}</span>}
          {view === 'list' && <span className="small muted">{refOf(n)} · <time dateTime={n.addedAt}>{formatDate(n.addedAt, lang)}</time></span>}
        </div>
        <div className="card-actions">
          {!sold && <button type="button" className="btn btn-wa btn-sm" onClick={() => enquiry.open(n)} aria-label={`${u.card.enquire}: ${label}`} data-testid="card-enquire"><Icon name="whatsapp" />{u.card.enquire}</button>}
          <Link to={`/numbers/${n.id}`} className="btn btn-outline btn-sm">{p.card.details}</Link>
          <CompareToggle id={n.id} className="cmp-btn icon-only" />
        </div>
      </div>
      <Link to={`/numbers/${n.id}`} className="cover-link" aria-label={`${label} — ${t.emirates[n.emirate]} — ${t.common.viewDetails}`} tabIndex={-1} />
    </article>
  );
}
