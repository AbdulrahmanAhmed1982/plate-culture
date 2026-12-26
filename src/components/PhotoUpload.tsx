import { useRef, useState, type DragEvent } from 'react';
import { useI18n, fmt } from '../i18n';
import { MAX_FILE_MB, MAX_PHOTOS, preparePhoto } from '../services/photos';
import Icon from './Icon';

/** Photo picker with preview. On a phone the button also offers the camera. */
export default function PhotoUpload({ id, value, onChange }: { id: string; value: string[]; onChange: (photos: string[]) => void }) {
  const { u, t } = useI18n();
  const P = u.photos;
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [over, setOver] = useState(false);
  const [errs, setErrs] = useState<string[]>([]);

  async function add(files: FileList | null) {
    if (!files?.length || busy) return;
    setBusy(true);
    const next = [...value]; const bad: string[] = [];
    for (const f of Array.from(files)) {
      if (next.length >= MAX_PHOTOS) { bad.push(fmt(P.errors.max, { n: MAX_PHOTOS })); break; }
      const r = await preparePhoto(f);
      if ('data' in r) next.push(r.data); else bad.push(fmt(P.errors[r.error], { name: f.name, n: MAX_FILE_MB }));
    }
    setErrs(bad); setBusy(false);
    if (next.length !== value.length) onChange(next);
    if (input.current) input.current.value = '';
  }
  const drop = (e: DragEvent) => { e.preventDefault(); setOver(false); void add(e.dataTransfer.files); };

  return (
    <div className="field photo-field" role="group" aria-labelledby={`${id}-l`}>
      <span className="label" id={`${id}-l`}>{P.label}<span className="opt">{t.common.optional} · <span className="num">{fmt(P.count, { a: value.length, b: MAX_PHOTOS })}</span></span></span>
      <div className={`photo-grid${over ? ' over' : ''}`} onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={drop}>
        {value.map((src, i) => (
          <figure key={src.slice(-40) + i} data-testid="photo-preview">
            <img src={src} alt={fmt(u.gallery.photo, { n: i + 1 })} />
            <button type="button" className="ph-x" aria-label={fmt(P.remove, { n: i + 1 })} onClick={() => { setErrs([]); onChange(value.filter((_, j) => j !== i)); }}><Icon name="close" /></button>
            {i === 0 ? <figcaption>{P.cover}</figcaption>
              : <button type="button" className="ph-cover" onClick={() => onChange([src, ...value.filter((_, j) => j !== i)])}>{P.makeCover}</button>}
          </figure>
        ))}
        {value.length < MAX_PHOTOS && (
          <button type="button" className="ph-add" onClick={() => input.current?.click()} disabled={busy} data-testid="photo-add">
            <Icon name="camera" /><b>{busy ? P.busy : P.add}</b><small>{P.drop}</small>
          </button>
        )}
      </div>
      <input ref={input} id={id} type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif" multiple hidden onChange={(e) => add(e.target.files)} data-testid="photo-input" />
      {errs.map((x) => <p key={x} className="error" role="alert"><Icon name="alert" />{x}</p>)}
      <p className="hint">{fmt(P.hint, { n: MAX_PHOTOS })} {P.noDocs}</p>
    </div>
  );
}
