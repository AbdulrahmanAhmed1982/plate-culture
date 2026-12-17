import { Link } from 'react-router-dom';
import { useI18n } from '../i18n';
import { useSeo } from '../hooks/useSeo';
import Icon from '../components/Icon';

export default function About() {
  const { t } = useI18n();
  useSeo(t.meta.about.title, t.meta.about.desc);
  return (
    <>
      <section className="page-hero">
        <div className="container">
          <p className="eyebrow">{t.about.eyebrow}</p>
          <h1>{t.about.title}</h1>
          <p>{t.about.lead}</p>
        </div>
      </section>
      <section className="section tight">
        <div className="container vm-grid">
          <div className="vm"><h2>{t.about.visionTitle}</h2><p>{t.about.vision}</p></div>
          <div className="vm" style={{ background: 'var(--slate)' }}><h2>{t.about.missionTitle}</h2><p>{t.about.mission}</p></div>
        </div>
      </section>
      <section className="section tight white">
        <div className="container">
          <div className="sec-head"><h2 className="sec-title">{t.about.valuesTitle}</h2></div>
          <div className="values">
            {t.about.values.map((v) => <div className="value" key={v.t}><h3>{v.t}</h3><p>{v.d}</p></div>)}
          </div>
        </div>
      </section>
      <section className="section tight">
        <div className="container">
          <div className="notice neutral" style={{ maxWidth: 860 }}>
            <Icon name="info" />
            <div><strong>{t.about.stageTitle}. </strong>{t.about.stage}</div>
          </div>
          <div style={{ display: 'flex', gap: '.75rem', marginTop: '2rem', flexWrap: 'wrap' }}>
            <Link to="/numbers" className="btn btn-dark">{t.common.explore}</Link>
            <Link to="/contact" className="btn btn-outline">{t.nav.contact}</Link>
          </div>
        </div>
      </section>
    </>
  );
}
