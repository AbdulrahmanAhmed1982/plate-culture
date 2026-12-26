import PageHero from '../components/PageHero';
import { Link } from 'react-router-dom';
import { useI18n, fmt } from '../i18n';
import { useSeo } from '../hooks/useSeo';
import { formatDate } from '../utils/format';
import Icon from '../components/Icon';

const UPDATED = '2026-12-18';

/** Privacy policy and Terms & conditions share one layout. */
export default function Policy({ kind }: { kind: 'privacy' | 'terms' }) {
  const { t, lang } = useI18n();
  const doc = t[kind];
  useSeo(t.meta[kind].title, t.meta[kind].desc);
  return (
    <>
      <PageHero photo={kind === 'privacy' ? 'marina' : 'about'}>
        <h1>{doc.title}</h1>
        <p>{doc.lead}</p>
      </PageHero>
      <section className="section tight">
        <div className="container legal-list" data-testid={`policy-${kind}`}>
          <p className="small muted">{fmt(doc.updated, { date: formatDate(UPDATED, lang) })}</p>
          <div className="notice"><Icon name="info" /><span>{doc.reviewNote}</span></div>
          {doc.sections.map((s) => (
            <section className="panel" key={s.t}><h2>{s.t}</h2><p>{s.d}</p></section>
          ))}
          <p className="small muted">
            <Link to={kind === 'privacy' ? '/terms' : '/privacy'} className="link-arrow">{kind === 'privacy' ? t.footer.terms : t.footer.privacy}<Icon name="arrow" /></Link>
            {'  ·  '}
            <Link to="/legal" className="link-arrow">{t.footer.legal}<Icon name="arrow" /></Link>
          </p>
        </div>
      </section>
    </>
  );
}
