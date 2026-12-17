import { Link } from 'react-router-dom';
import { useI18n } from '../i18n';
import { useSeo } from '../hooks/useSeo';

export default function NotFound({ variant }: { variant?: 'number' }) {
  const { t } = useI18n();
  const title = variant === 'number' ? t.detail.notFoundTitle : t.notFound.title;
  const lead = variant === 'number' ? t.detail.notFoundLead : t.notFound.lead;
  useSeo(t.meta.notFound.title, t.meta.notFound.desc, { noindex: true });
  return (
    <section className="page-hero" style={{ minHeight: '55vh', display: 'grid', alignItems: 'center' }} data-testid="not-found">
      <div className="container">
        <p className="eyebrow">404</p>
        <h1>{title}</h1>
        <p>{lead}</p>
        <div style={{ display: 'flex', gap: '.75rem', marginTop: '2rem', flexWrap: 'wrap' }}>
          <Link to="/numbers" className="btn btn-gold">{t.common.explore}</Link>
          <Link to="/" className="btn btn-ghost-light">{t.notFound.home}</Link>
        </div>
      </div>
    </section>
  );
}
