import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useI18n, fmt } from '../i18n';
import { SITE } from '../config/site';
import { subscribeNewsletter } from '../services/market';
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

function Newsletter() {
  const { p } = useI18n();
  const [email, setEmail] = useState('');
  const [state, setState] = useState<'' | 'ok' | 'bad'>('');
  function onSubmit(e: FormEvent) {
    e.preventDefault();
    const ok = subscribeNewsletter(email);
    setState(ok ? 'ok' : 'bad');
    if (ok) setEmail('');
  }
  return (
    <div className="newsletter">
      <div>
        <h2>{p.newsletter.title}</h2>
        <p>{p.newsletter.lead}</p>
      </div>
      <form onSubmit={onSubmit} noValidate data-testid="newsletter-form">
        <label htmlFor="nl-email" className="visually-hidden">{p.newsletter.ph}</label>
        <input id="nl-email" type="email" className="input ltr-input" placeholder={p.newsletter.ph} value={email} onChange={(e) => { setEmail(e.target.value); setState(''); }} autoComplete="email" aria-invalid={state === 'bad' || undefined} />
        <button type="submit" className="btn btn-gold">{p.newsletter.cta}</button>
      </form>
      <p className="small nl-msg" role="status" data-testid="newsletter-msg">{state === 'ok' ? p.newsletter.ok : state === 'bad' ? p.newsletter.bad : p.newsletter.local}</p>
    </div>
  );
}

export default function Footer() {
  const { t, p } = useI18n();
  return (
    <footer className="site-footer">
      <div className="container"><Newsletter /></div>
      <div className="container top">
        <div className="brand">
          <Logo />
          <p>{t.footer.about}</p>
          <SocialRow />
          <ul className="contact-mini">
            <li><Icon name="mail" /><a href={`mailto:${SITE.email}`} className="ltr">{SITE.email}</a></li>
            <li><Icon name="chat" /><Link to="/contact">{p.nav.contact}</Link></li>
          </ul>
        </div>
        <div>
          <h3>{p.footer.marketplace}</h3>
          <ul>
            <li><Link to="/numbers">{p.nav.explore}</Link></li>
            <li><Link to="/auctions">{p.nav.auctions}</Link></li>
            <li><Link to="/list-your-number">{p.nav.sell}</Link></li>
            <li><Link to="/find-my-number">{p.nav.find}</Link></li>
            <li><Link to="/valuation">{p.nav.valuation}</Link></li>
            <li><Link to="/studio">{p.nav.draw}</Link></li>
            <li><Link to="/sold">{p.nav.sold}</Link></li>
            <li><Link to="/compare">{p.nav.compare}</Link></li>
          </ul>
        </div>
        <div>
          <h3>{t.footer.company}</h3>
          <ul>
            <li><Link to="/about">{p.nav.about}</Link></li>
            <li><Link to="/how-it-works">{p.nav.how}</Link></li>
            <li><Link to="/insights">{p.nav.insights}</Link></li>
            <li><Link to="/wanted">{p.nav.wanted}</Link></li>
            <li><Link to="/matching">{p.nav.matching}</Link></li>
          </ul>
        </div>
        <div>
          <h3>{p.footer.support}</h3>
          <ul>
            <li><Link to="/faq">{p.footer.faq}</Link></li>
            <li><Link to="/seller-guidelines">{p.footer.guidelines}</Link></li>
            <li><Link to="/contact">{p.nav.contact}</Link></li>
            <li><Link to="/account">{p.footer.account}</Link></li>
          </ul>
        </div>
        <div>
          <h3>{t.footer.legalHead}</h3>
          <ul>
            <li><Link to="/terms">{t.footer.terms}</Link></li>
            <li><Link to="/privacy">{t.footer.privacy}</Link></li>
            <li><Link to="/legal">{p.footer.disclaimer}</Link></li>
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
