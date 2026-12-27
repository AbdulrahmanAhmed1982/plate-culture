import { useEffect, useRef, useState } from 'react';
import { m } from 'framer-motion';
import { useI18n, fmt } from '../i18n';
import type { PlateNumber } from '../data/types';
import { loadPhotos } from '../services/photos';
import { SITE } from '../config/site';
import CarArt from './CarArt';
import Plate from './Plate';
import Icon from './Icon';

/** Plate, plate on a car (illustration) and the seller's photos. Swipe on a phone, arrows and tabs elsewhere. */
export default function PlateGallery({ n, label }: { n: PlateNumber; label: string }) {
  const { t, p, u, dir } = useI18n();
  const G = u.gallery;
  const [photos, setPhotos] = useState<string[]>([]);
  const [at, setAt] = useState(0);
  const track = useRef<HTMLDivElement>(null);
  useEffect(() => { let on = true; if (n.source === 'member') void loadPhotos(n.id).then((x) => { if (on) setPhotos(x); }); return () => { on = false; }; }, [n.id, n.source, n.updatedAt]);
  const bike = n.vehicle === 'bike';
  const first = bike ? 1 : 2; // the drawn car is only for car plates
  const names = [G.plate, ...(bike ? [] : [G.car]), ...photos.map((_, i) => fmt(G.photo, { n: i + 1 }))];
  const go = (i: number) => {
    const el = track.current; if (!el) return;
    const k = Math.max(0, Math.min(i, names.length - 1));
    el.scrollTo({ left: k * el.clientWidth * (dir === 'rtl' ? -1 : 1), behavior: 'smooth' });
  };
  const demo = SITE.demoMode && n.source !== 'member';
  return (
    <div className="gallery" role="group" aria-roledescription="carousel" aria-label={G.label} data-testid="gallery">
      <div className="g-track" ref={track} tabIndex={0} aria-label={names[at]} onScroll={(e) => { const el = e.currentTarget; setAt(Math.round(Math.abs(el.scrollLeft) / Math.max(1, el.clientWidth))); }}>
        <div className="g-slide" role="group" aria-label={G.plate}>
          <m.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }} className="detail-plate">
            <Plate code={n.code} number={n.number} emirate={n.emirate} vehicle={n.vehicle} demo={demo} label={`${label} — ${t.emirates[n.emirate]}`} />
          </m.div>
          <div className="floor" aria-hidden="true" />
        </div>
        {!bike && <div className="g-slide" role="group" aria-label={G.car} aria-hidden={at !== 1}>
          <div className="car-stage"><CarArt title={p.hero.art} /><div className="plate-on" aria-hidden="true"><Plate code={n.code} number={n.number} emirate={n.emirate} /></div></div>
          <p className="g-note">{G.carNote}</p>
        </div>}
        {photos.map((src, i) => (
          <div className="g-slide" role="group" key={i} aria-label={names[i + first]}><img className="g-photo" src={src} alt={`${label} — ${names[i + first]}`} loading="lazy" /><p className="g-note">{G.sellerPhotos}</p></div>
        ))}
      </div>
      {names.length > 1 && <div className="g-nav">
        <button type="button" className="icon-btn" onClick={() => go(at - 1)} disabled={at === 0} aria-label={G.prev} data-testid="g-prev"><Icon name="chevron" className="prev" /></button>
        <div className="g-tabs">
          {names.map((x, i) => <button key={x} type="button" aria-current={at === i || undefined} onClick={() => go(i)} data-testid={`g-tab-${i}`}>{x}</button>)}
        </div>
        <button type="button" className="icon-btn" onClick={() => go(at + 1)} disabled={at === names.length - 1} aria-label={G.next} data-testid="g-next"><Icon name="chevron" className="next" /></button>
      </div>}
    </div>
  );
}
