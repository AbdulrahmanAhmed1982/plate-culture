import PageHero from '../components/PageHero';
import { useI18n } from '../i18n';
import { useSeo } from '../hooks/useSeo';

export default function Legal() {
  const { t } = useI18n();
  useSeo(t.meta.legal.title, t.meta.legal.desc);
  return (
    <>
      <PageHero photo="silhouette"><h1>{t.legal.title}</h1></PageHero>
      <section className="section tight">
        <div className="container legal-list">
          {t.legal.sections.map((s) => (
            <section className="panel" key={s.t}><h2>{s.t}</h2><p>{s.d}</p></section>
          ))}
        </div>
      </section>
    </>
  );
}
