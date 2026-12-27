import { useEffect, useState } from 'react';
import { useI18n, fmt } from '../i18n';
import type { PlateNumber } from '../data/types';
import { plateLabel, refOf } from '../data/catalog';
import { formatPrice } from '../utils/format';
import { whatsappShareLink } from '../utils/whatsapp';
import { copyText } from '../utils/clipboard';
import { canvasToBlob, downloadBlob, renderShareCard } from '../utils/plateCanvas';
import { SITE } from '../config/site';
import Icon from './Icon';
import Toast from './Toast';

/** Shareable plate card: image preview + WhatsApp share, copy link and PNG download. */
export default function ShareCard({ n, url }: { n: PlateNumber; url: string }) {
  const { t, lang } = useI18n();
  const [src, setSrc] = useState('');
  const [toast, setToast] = useState('');
  const [busy, setBusy] = useState(false);
  const label = plateLabel(n);
  const price = formatPrice(n.price, lang);
  const status = t.status[n.status];
  const text = fmt(t.share.text, { plate: label, emirate: t.emirates[n.emirate], price, status, url });

  const spec = () => ({
    code: n.code, number: n.number, emirate: n.emirate, vehicle: n.vehicle, lang,
    priceText: price, statusText: `${status} · ${refOf(n)}`,
    footer: url.replace(/^https?:\/\//, ''),
    badge: SITE.demoMode ? t.share.cardDemo : undefined,
    note: t.trust.pendingVerification,
  });

  useEffect(() => {
    let alive = true;
    renderShareCard(spec()).then((cv) => { if (alive) setSrc(cv.toDataURL('image/png')); }).catch(() => {});
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [n.id, lang]);

  async function download() {
    setBusy(true);
    try {
      const blob = await canvasToBlob(await renderShareCard(spec()));
      downloadBlob(blob, `plate-culture-${n.id}.png`);
      setToast(t.share.downloaded);
    } catch { setToast(t.share.failed); }
    setBusy(false);
  }

  return (
    <section className="panel share-card" aria-labelledby="share-h" data-testid="share-card">
      <h2 id="share-h">{t.share.title}</h2>
      <p className="small muted">{t.share.lead}</p>
      <div className="share-preview">
        {src ? <img src={src} alt={fmt(t.share.imageAlt, { plate: label })} width={1080} height={1350} data-testid="share-img" /> : <div className="ph" aria-hidden="true" />}
      </div>
      <div className="share-actions">
        <a className="btn btn-wa" href={whatsappShareLink(text)} target="_blank" rel="noopener noreferrer" data-testid="share-wa"><Icon name="whatsapp" />{t.share.whatsapp}</a>
        <button type="button" className="btn btn-outline" data-testid="share-copy" onClick={async () => { await copyText(url); setToast(t.common.copied); }}><Icon name="link" />{t.share.copy}</button>
        <button type="button" className="btn btn-outline" data-testid="share-download" onClick={download} disabled={busy}><Icon name="download" />{busy ? t.share.preparing : t.share.download}</button>
      </div>
      {toast && <Toast text={toast} onDone={() => setToast('')} />}
    </section>
  );
}
