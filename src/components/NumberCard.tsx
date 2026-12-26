import { Link } from 'react-router-dom';
import type { PlateNumber } from '../data/types';
import { plateLabel, refOf } from '../data/catalog';
import { useI18n } from '../i18n';
import { formatDate, formatPrice } from '../utils/format';
import { SITE } from '../config/site';
import Plate from './Plate';
import StatusBadge from './StatusBadge';
import Icon from './Icon';
import FavButton from './FavButton';
import { CompareToggle } from './CompareBar';

export function SellerTag({ n }: { n: PlateNumber }) {
  const { p } = useI18n();
  if (n.source !== 'member') return <span className="seller-tag sample" title={p.detail.sampleSellerNote}>{p.card.sample}</span>;
  return n.sellerVerified
    ? <span className="seller-tag ok" data-testid="verified-seller"><Icon name="shield" />{p.card.verifiedSeller}</span>
    : <span className="seller-tag">{p.card.pendingVerif}</span>;
}

export default function NumberCard({ n, view = 'grid' }: { n: PlateNumber; view?: 'grid' | 'list' }) {
  const { t, p, lang } = useI18n();
  const label = plateLabel(n);
  const sold = n.status === 'sold';
  return (
    <article className={`card${sold ? ' is-sold' : ''}${view === 'list' ? ' is-list' : ''}`} data-testid="number-card" data-id={n.id}>
      <div className="stage">
        <div className="tags">
          {n.featured ? <span className="feat"><Icon name="star" />{lang === 'ar' ? 'مميز' : 'Featured'}</span> : <span />}
          <StatusBadge status={n.status} />
        </div>
        <Plate code={n.code} number={n.number} emirate={n.emirate} demo={SITE.demoMode && n.source !== 'member'} />
        <FavButton id={n.id} />
      </div>
      <div className="body">
        <div className="meta">
          <span><Icon name="pin" />{t.emirates[n.emirate]}</span>
          <span className="ltr">{t.catalogue.code} {n.code}</span>
          <span><Icon name="tag" />{t.categories[n.category]}</span>
        </div>
        <div className="row">
          <div className="price num">
            {sold ? (n.soldPriceDisclosed && n.soldPrice ? formatPrice(n.soldPrice, lang) : p.sold.priceHidden) : formatPrice(n.price, lang)}
            <small>{sold ? t.status.sold : n.price == null ? '' : n.negotiable ? t.common.negotiable : t.common.fixed}</small>
          </div>
          <SellerTag n={n} />
        </div>
        {view === 'list' && <p className="small muted">{refOf(n)} · <time dateTime={n.addedAt}>{formatDate(n.addedAt, lang)}</time></p>}
        <div className="card-actions">
          <Link to={`/numbers/${n.id}`} className="btn btn-outline btn-sm">{p.card.details}</Link>
          {!sold && <Link to={`/numbers/${n.id}#contact`} className="btn btn-dark btn-sm">{p.card.contact}</Link>}
          <CompareToggle id={n.id} />
        </div>
      </div>
      <Link to={`/numbers/${n.id}`} className="cover-link" aria-label={`${label} — ${t.emirates[n.emirate]} — ${t.common.viewDetails}`} tabIndex={-1} />
    </article>
  );
}
