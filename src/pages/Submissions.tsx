import { useEffect, useState } from 'react';
import { useI18n } from '../i18n';
import { useSeo } from '../hooks/useSeo';
import { clearAll, list, toCsv, type StoredSubmission } from '../services/submissions';
import { clearLocalWanted } from '../services/wantedLocal';
import { clearPhotos, loadPhotos } from '../services/photos';
import PageHero from '../components/PageHero';
import Icon from '../components/Icon';

/** Test-only viewer for locally saved submissions. Not linked in navigation; noindex. */
export default function Submissions() {
  const { t } = useI18n();
  useSeo(t.meta.submissions.title, t.meta.submissions.desc, { noindex: true });
  const [items, setItems] = useState<StoredSubmission[]>(() => list());

  const download = (name: string, content: string, type: string) => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([content], { type }));
    a.download = name; a.click(); URL.revokeObjectURL(a.href);
  };

  return (
    <>
      <PageHero photo="showroom"><h1>{t.submissions.title}</h1><p>{t.submissions.lead}</p></PageHero>
      <section className="section tight">
        <div className="container" style={{ display: 'grid', gap: '1rem' }}>
          <div style={{ display: 'flex', gap: '.6rem', flexWrap: 'wrap' }}>
            <button className="btn btn-dark btn-sm" disabled={!items.length} onClick={() => download('plate-culture-submissions.json', JSON.stringify(items, null, 2), 'application/json')}><Icon name="download" />{t.submissions.exportJson}</button>
            <button className="btn btn-outline btn-sm" disabled={!items.length} onClick={() => download('plate-culture-submissions.csv', '\uFEFF' + toCsv(items), 'text/csv')}><Icon name="download" />{t.submissions.exportCsv}</button>
            <button className="btn btn-outline btn-sm" disabled={!items.length} onClick={() => { if (window.confirm(t.submissions.confirmClear)) { clearAll(); clearLocalWanted(); void clearPhotos((id) => !id.startsWith('m-')); setItems([]); } }}><Icon name="trash" />{t.submissions.clear}</button>
          </div>
          {!items.length && <p className="hint" data-testid="subs-empty">{t.submissions.empty}</p>}
          {items.map((s) => (
            <article className="sub-item" key={s.id} data-testid="sub-item">
              <header>
                <strong>{t.submissions[s.kind]} · <span className="ltr">{s.id}</span></strong>
                <span className="hint ltr">{new Date(s.createdAt).toLocaleString('en-GB')} · {s.delivery}</span>
              </header>
              <dl>
                {Object.entries(s.data).map(([k, v]) => (
                  <div key={k}><dt>{k}</dt><dd>{String(v) || '—'}</dd></div>
                ))}
              </dl>
              {Number(s.data.photos) > 0 && <Thumbs id={s.id} />}
            </article>
          ))}
        </div>
      </section>
    </>
  );
}

function Thumbs({ id }: { id: string }) {
  const { u } = useI18n();
  const [photos, setPhotos] = useState<string[]>([]);
  useEffect(() => { void loadPhotos(id).then(setPhotos); }, [id]);
  return <div className="thumbs" data-testid="sub-photos">{photos.map((x, i) => <img key={i} src={x} alt={u.photos.label} />)}</div>;
}
