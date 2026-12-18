import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useI18n, fmt } from '../i18n';
import { useSeo, absoluteUrl } from '../hooks/useSeo';
import { EMIRATES } from '../data/catalog';
import type { EmirateId } from '../data/types';
import { isPlateCode, isPlateNumber } from '../utils/validation';
import { toLatinDigits } from '../utils/patterns';
import { whatsappShareLink } from '../utils/whatsapp';
import { copyText } from '../utils/clipboard';
import { canvasToBlob, downloadBlob, renderStudioImage } from '../utils/plateCanvas';
import Plate, { PLATE_STYLES, type PlateStyle } from '../components/Plate';
import IdentityPanel from '../components/IdentityPanel';
import { analyze, SEARCH_TRAITS } from '../utils/identity';
import Toast from '../components/Toast';
import Icon from '../components/Icon';

const DEFAULTS = { e: 'dubai' as EmirateId, c: 'A', n: '7777', s: 'classic' as PlateStyle };

export default function Studio() {
  const { t, lang } = useI18n();
  useSeo(t.meta.studio.title, t.meta.studio.desc);
  const [params, setParams] = useSearchParams();
  const pe = params.get('e'), ps = params.get('s');
  const [emirate, setEmirate] = useState<EmirateId>((EMIRATES as string[]).includes(pe ?? '') ? (pe as EmirateId) : DEFAULTS.e);
  const [code, setCode] = useState((params.get('c') ?? DEFAULTS.c).toUpperCase().slice(0, 3));
  const [num, setNum] = useState(toLatinDigits(params.get('n') ?? DEFAULTS.n).replace(/\D/g, '').slice(0, 5));
  const [style, setStyle] = useState<PlateStyle>((PLATE_STYLES as string[]).includes(ps ?? '') ? (ps as PlateStyle) : DEFAULTS.s);
  const [toast, setToast] = useState('');
  const [busy, setBusy] = useState(false);

  const codeOk = isPlateCode(code);
  const numOk = isPlateNumber(num);
  const shownCode = codeOk ? code.trim().toUpperCase() : '';
  const shownNum = numOk ? num : (num || '7777').slice(0, 5) || '7777';

  // keep the URL in sync so a design can be shared as a link
  useEffect(() => {
    const p = new URLSearchParams();
    if (params.get('lang')) p.set('lang', params.get('lang')!);
    p.set('e', emirate); if (shownCode) p.set('c', shownCode); if (numOk) p.set('n', num); p.set('s', style);
    setParams(p, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [emirate, shownCode, num, numOk, style]);

  const shareUrl = absoluteUrl(`/studio?e=${emirate}${shownCode ? `&c=${shownCode}` : ''}&n=${shownNum}&s=${style}`);
  const label = `${shownCode} ${shownNum}`.trim();
  const mainTrait = analyze(shownNum).find((x) => SEARCH_TRAITS.includes(x) && x !== 'short');
  const similarHref = mainTrait ? `/numbers?trait=${mainTrait}` : `/numbers?digits=${Math.min(shownNum.length, 5)}`;

  async function download() {
    if (!numOk || !codeOk) return;
    setBusy(true);
    try {
      const cv = await renderStudioImage({ code: shownCode, number: num, emirate, style, note: t.studio.disclaimer, rtl: lang === 'ar' });
      downloadBlob(await canvasToBlob(cv), `plate-studio-${emirate}-${shownCode || 'x'}${num}.png`);
      setToast(t.share.downloaded);
    } catch { setToast(t.share.failed); }
    setBusy(false);
  }

  const reset = () => { setEmirate(DEFAULTS.e); setCode(DEFAULTS.c); setNum(DEFAULTS.n); setStyle(DEFAULTS.s); };

  return (
    <>
      <section className="page-hero">
        <div className="container">
          <p className="eyebrow">{t.studio.eyebrow}</p>
          <h1>{t.studio.title}</h1>
          <p>{t.studio.lead}</p>
        </div>
      </section>

      <div className="container studio">
        <div className="studio-stage" aria-live="polite">
          <span className="cap">{t.studio.preview}</span>
          <Plate code={shownCode} number={shownNum} emirate={emirate} variant={style} label={`${label} — ${t.emirates[emirate]}`} className="studio-plate" />
          <p className="disclaimer" data-testid="studio-disclaimer"><Icon name="info" />{t.studio.disclaimer}</p>
        </div>

        <div className="studio-controls panel" data-testid="studio-controls">
          <div className="field">
            <label htmlFor="st-em">{t.studio.emirate}</label>
            <select id="st-em" className="select" value={emirate} onChange={(e) => setEmirate(e.target.value as EmirateId)} data-testid="studio-emirate">
              {EMIRATES.map((e) => <option key={e} value={e}>{t.emirates[e]}</option>)}
            </select>
          </div>
          <div className="grid-plate">
            <div className="field">
              <label htmlFor="st-code">{t.studio.code}</label>
              <input id="st-code" className="input ltr-input" maxLength={3} value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} aria-invalid={!codeOk || undefined} aria-describedby={!codeOk ? 'st-code-err' : undefined} data-testid="studio-code" />
              {!codeOk && <p className="error" id="st-code-err"><Icon name="alert" />{t.studio.codeError}</p>}
            </div>
            <div className="field">
              <label htmlFor="st-num">{t.studio.number}</label>
              <input id="st-num" className="input ltr-input num" inputMode="numeric" maxLength={5} value={num} onChange={(e) => setNum(toLatinDigits(e.target.value).replace(/\D/g, ''))} aria-invalid={!numOk || undefined} aria-describedby={!numOk ? 'st-num-err' : undefined} data-testid="studio-number" />
              {!numOk && <p className="error" id="st-num-err"><Icon name="alert" />{t.studio.numberError}</p>}
            </div>
          </div>
          <div className="field">
            <span className="label" id="st-style">{t.studio.style}</span>
            <div className="style-pick" role="radiogroup" aria-labelledby="st-style">
              {PLATE_STYLES.map((s) => (
                <label key={s} className={`sw sw-${s}`}>
                  <input type="radio" name="st-style" value={s} checked={style === s} onChange={() => setStyle(s)} data-testid={`studio-style-${s}`} />
                  <span><i aria-hidden="true" />{t.studio.styles[s]}</span>
                </label>
              ))}
            </div>
          </div>
          <div className="studio-actions">
            <button type="button" className="btn btn-gold" onClick={download} disabled={busy || !numOk || !codeOk} data-testid="studio-download"><Icon name="download" />{busy ? t.share.preparing : t.studio.download}</button>
            <a className="btn btn-wa" href={whatsappShareLink(fmt(t.studio.shareText, { url: shareUrl }))} target="_blank" rel="noopener noreferrer" data-testid="studio-wa"><Icon name="whatsapp" />{t.studio.whatsapp}</a>
            <button type="button" className="btn btn-outline" onClick={async () => { await copyText(shareUrl); setToast(t.common.copied); }} data-testid="studio-copy"><Icon name="link" />{t.studio.copy}</button>
            <button type="button" className="btn btn-outline" onClick={reset}>{t.studio.reset}</button>
          </div>
          <div className="studio-links">
            <Link className="link-arrow" to={similarHref} data-testid="studio-similar">{t.studio.findSimilar}<Icon name="arrow" /></Link>
            <Link className="link-arrow" to={`/wanted/new?emirate=${emirate}${shownCode ? `&code=${shownCode}` : ''}&pattern=${shownNum}`} data-testid="studio-request">{t.studio.request}<Icon name="arrow" /></Link>
          </div>
        </div>

        <div className="studio-identity">
          <IdentityPanel number={shownNum} label={label} />
        </div>
      </div>
      {toast && <Toast text={toast} onDone={() => setToast('')} />}
    </>
  );
}
