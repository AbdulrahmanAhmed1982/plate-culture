import { Link } from 'react-router-dom';
import type { PlateNumber } from '../data/types';
import { plateLabel, refOf } from '../data/catalog';
import { useI18n } from '../i18n';
import { formatPrice } from '../utils/format';
import { SITE } from '../config/site';
import Plate from './Plate';
import StatusBadge from './StatusBadge';
import Icon from './Icon';

export default function NumberCard({ n }: { n: PlateNumber }) {
  const { t, lang } = useI18n();
  const label = plateLabel(n);
  return (
    <article className={`card${n.status === 'sold' ? ' is-sold' : ''}`} data-testid="number-card" data-id={n.id}>
      <div className="stage">
        <div className="tags">
          {n.featured ? <span className="feat"><Icon name="star" />{lang === 'ar' ? 'مميز' : 'Featured'}</span> : <span />}
          <StatusBadge status={n.status} />
        </div>
        <Plate code={n.code} number={n.number} emirate={n.emirate} demo={SITE.demoMode} />
      </div>
      <div className="body">
        <div className="meta">
          <span><Icon name="pin" />{t.emirates[n.emirate]}</span>
          <span><Icon name="tag" />{t.categories[n.category]}</span>
        </div>
        <div className="row">
          <div className="price num">
            {formatPrice(n.price, lang)}
            <small>{n.negotiable ? t.common.negotiable : t.common.fixed}</small>
          </div>
          <span className="ref">{refOf(n)}</span>
        </div>
      </div>
      <Link to={`/numbers/${n.id}`} className="cover-link" aria-label={`${label} — ${t.emirates[n.emirate]} — ${t.common.viewDetails}`} />
    </article>
  );
}
