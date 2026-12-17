import { Link } from 'react-router-dom';
import { useI18n } from '../i18n';
import { useSeo } from '../hooks/useSeo';
import Icon, { type IconName } from '../components/Icon';

const ICONS: IconName[] = ['compass', 'search', 'chat', 'shield', 'key'];

export default function HowItWorks() {
  const { t, lang } = useI18n();
  useSeo(t.meta.how.title, t.meta.how.desc);
  return (
    <>
      <section className="page-hero">
        <div className="container">
          <p className="eyebrow">{t.how.eyebrow}</p>
          <h1>{t.how.title}</h1>
          <p>{t.how.lead}</p>
        </div>
      </section>
      <section className="section">
        <div className="container">
          <ol className="timeline" style={{ listStyle: 'none' }}>
            {t.how.steps.map((s, i) => (
              <li className="tl-item" key={s.t}>
                <div className="dot"><Icon name={ICONS[i]} /></div>
                <div>
                  <div className="k">{lang === 'ar' ? `الخطوة ${i + 1}` : `STEP 0${i + 1}`}</div>
                  <h2>{s.t}</h2>
                  <p>{s.d}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>
      <section className="section white tight">
        <div className="container two-col">
          <div className="panel">
            <h2>{t.how.ownersTitle}</h2>
            <ul className="check-list">
              {t.how.owners.map((o) => <li key={o}><Icon name="check" />{o}</li>)}
            </ul>
            <Link to="/list-your-number" className="btn btn-dark" style={{ marginTop: '1.4rem' }}>{t.common.listYours}</Link>
          </div>
          <div className="panel" style={{ background: 'var(--navy)', color: '#fff', borderColor: 'var(--navy)' }}>
            <h2 style={{ color: 'var(--gold-2)' }}>{t.how.officialTitle}</h2>
            <p style={{ color: 'rgba(255,255,255,.75)' }}>{t.how.official}</p>
            <Link to="/numbers" className="btn btn-gold" style={{ marginTop: '1.4rem' }}>{t.common.explore}</Link>
          </div>
        </div>
      </section>
    </>
  );
}
