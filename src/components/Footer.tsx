import { Link } from 'react-router-dom';
import { useI18n, fmt } from '../i18n';
import { SITE } from '../config/site';
import { EMIRATES } from '../data/catalog';
import Logo from './Logo';
import Icon from './Icon';

export function SocialRow() {
  const { t } = useI18n();
  return (
    <div className="social-row">
      {SITE.social.map((s) =>
        s.url ? (
          <a key={s.id} className="soc" href={s.url} target="_blank" rel="noopener noreferrer" aria-label={s.label}><Icon name={s.id} /></a>
        ) : (
          <span key={s.id} className="soc soon" title={`${s.label} — ${t.contact.socialSoon}`} aria-label={`${s.label} — ${t.contact.socialSoon}`} role="img"><Icon name={s.id} /></span>
        ),
      )}
    </div>
  );
}

export default function Footer() {
  const { t } = useI18n();
  return (
    <footer className="site-footer">
      <div className="container top">
        <div className="brand">
          <Logo />
          <p>{t.footer.about}</p>
          <SocialRow />
        </div>
        <div>
          <h3>{t.footer.explore}</h3>
          <ul>
            <li><Link to="/numbers">{t.nav.numbers}</Link></li>
            <li><Link to="/numbers?featured=1">{t.home.featuredTitle}</Link></li>
            <li><Link to="/numbers?sort=newest">{t.home.recentTitle}</Link></li>
            {EMIRATES.slice(0, 3).map((e) => <li key={e}><Link to={`/numbers?emirate=${e}`}>{t.emirates[e]}</Link></li>)}
          </ul>
        </div>
        <div>
          <h3>{t.footer.tools}</h3>
          <ul>
            <li><Link to="/wanted">{t.nav.wanted}</Link></li>
            <li><Link to="/wanted/new">{t.nav.wantedNew}</Link></li>
            <li><Link to="/matching">{t.nav.matching}</Link></li>
            <li><Link to="/studio">{t.nav.studio}</Link></li>
            <li><Link to="/list-your-number">{t.nav.list}</Link></li>
          </ul>
        </div>
        <div>
          <h3>{t.footer.company}</h3>
          <ul>
            <li><Link to="/about">{t.nav.about}</Link></li>
            <li><Link to="/how-it-works">{t.nav.how}</Link></li>
            <li><Link to="/contact">{t.nav.contact}</Link></li>
            <li><a href={`mailto:${SITE.email}`} className="ltr">{SITE.email}</a></li>
          </ul>
        </div>
        <div>
          <h3>{t.footer.legalHead}</h3>
          <ul>
            <li><Link to="/privacy">{t.footer.privacy}</Link></li>
            <li><Link to="/terms">{t.footer.terms}</Link></li>
            <li><Link to="/legal">{t.footer.legal}</Link></li>
          </ul>
        </div>
      </div>
      <div className="container legal">
        <p>{t.footer.disclaimer}</p>
        <p>{fmt(t.footer.rights, { y: new Date().getFullYear() })}</p>
      </div>
    </footer>
  );
}
