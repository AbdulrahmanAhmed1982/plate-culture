import { Link } from 'react-router-dom';
import type { WantedRequest } from '../data/types';
import { wantedRef } from '../data/catalog';
import { useI18n, fmt } from '../i18n';
import { formatDate } from '../utils/format';
import { budgetText, lookingForText } from '../utils/wanted';
import { whatsappLink } from '../utils/whatsapp';
import Icon from './Icon';

interface Props { w: WantedRequest & { contactShown?: string }; matches: number; onOffer?: () => void; compact?: boolean }

export default function WantedCard({ w, matches, onOffer, compact }: Props) {
  const { t, lang } = useI18n();
  const ref = wantedRef(w);
  const matchText = matches === 0 ? t.wanted.noMatches : matches === 1 ? t.wanted.match1 : fmt(t.wanted.matches, { n: matches });
  return (
    <article className={`wanted-card${w.local ? ' is-local' : ''}`} data-testid="wanted-card" data-id={w.id}>
      <div className="wc-top">
        <span className={`tag ${w.local ? 'local' : 'sample'}`}>{w.local ? t.wanted.local : t.wanted.sample}</span>
        <span className="ref ltr">{ref}</span>
      </div>
      <div className="wc-look">
        <span className="small muted">{t.wanted.lookingFor}</span>
        <b className="pattern ltr" data-testid="wanted-pattern">{lookingForText(w, t)}</b>
      </div>
      <dl className="wc-meta">
        <div><dt>{t.wanted.emirate}</dt><dd>{w.emirate === 'any' ? t.wanted.anyEmirate : t.emirates[w.emirate]}</dd></div>
        <div><dt>{t.wanted.budgetLabel}</dt><dd className="num">{budgetText(w, t, lang)}</dd></div>
      </dl>
      {!compact && w.description[lang] && <p className="wc-desc">{w.description[lang]}</p>}
      <p className="small muted wc-by">{w.displayName[lang]} · <time dateTime={w.createdAt}>{fmt(t.wanted.posted, { date: formatDate(w.createdAt, lang) })}</time></p>
      {w.local && w.contactShown && <p className="small"><b>{t.wanted.shownContact}:</b> <span className="ltr">{w.contactShown}</span></p>}
      {compact ? (
        <span className={`wc-matches${matches ? '' : ' none'}`}><Icon name="layers" />{matchText}</span>
      ) : (
        <Link to={`/matching?request=${w.id}`} className={`wc-matches${matches ? '' : ' none'}`} data-testid="wanted-matches" data-count={matches}>
          <Icon name="layers" />{matchText}
          {matches > 0 && <Icon name="arrow" className="flip-rtl" />}
        </Link>
      )}
      {!compact && (
        <div className="wc-actions">
          {!w.local && (
            <a className="btn btn-outline btn-sm" href={whatsappLink(fmt(t.wanted.contactMsg, { ref }))} target="_blank" rel="noopener noreferrer" data-testid="wanted-contact">
              <Icon name="whatsapp" />{t.wanted.contact}
            </a>
          )}
          {onOffer && <button type="button" className="btn btn-dark btn-sm" onClick={onOffer} data-testid="wanted-offer"><Icon name="key" />{t.wanted.offer}</button>}
        </div>
      )}
    </article>
  );
}
