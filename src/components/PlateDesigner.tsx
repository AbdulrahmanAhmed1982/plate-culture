import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, m } from 'framer-motion';
import { useI18n } from '../i18n';
import { EMIRATES } from '../data/catalog';
import type { EmirateId } from '../data/types';
import { PLATE_STYLES, type PlateStyle } from './Plate';
import Plate from './Plate';
import Icon from './Icon';
import { toLatinDigits } from '../utils/patterns';

/** "Draw Your Plate" — live, illustrative preview. Never presented as an official or available plate. */
export default function PlateDesigner({ compact = false }: { compact?: boolean }) {
  const { t, p } = useI18n();
  const [emirate, setEmirate] = useState<EmirateId>('dubai');
  const [code, setCode] = useState('A');
  const [number, setNumber] = useState('2026');
  const [style, setStyle] = useState<PlateStyle>('classic');
  const valid = /^[A-Z0-9]{0,3}$/.test(code) && /^\d{1,5}$/.test(number);
  const q = new URLSearchParams({ emirate, ...(code ? { code } : {}), ...(number ? { q: number } : {}) });

  return (
    <div className={`designer${compact ? ' compact' : ''}`} data-testid="designer">
      <div className="designer-stage">
        <div className="ds-glow" aria-hidden="true" />
        <AnimatePresence mode="wait" initial={false}>
          <m.div key={`${emirate}-${style}`} className="ds-plate" initial={{ opacity: 0, rotateX: -18, y: 10 }} animate={{ opacity: 1, rotateX: 0, y: 0 }} exit={{ opacity: 0, rotateX: 18, y: -10 }} transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}>
            <Plate code={code} number={number || '0'} emirate={emirate} variant={style} label={`${code} ${number} — ${t.emirates[emirate]} (preview)`} />
          </m.div>
        </AnimatePresence>
        <p className="ds-disclaimer" data-testid="designer-disclaimer"><Icon name="info" />{p.designer.disclaimer}</p>
      </div>
      <form className="designer-form" onSubmit={(e) => e.preventDefault()}>
        <div className="field">
          <label htmlFor="ds-em">{p.designer.emirate}</label>
          <select id="ds-em" className="select" value={emirate} onChange={(e) => setEmirate(e.target.value as EmirateId)} data-testid="ds-emirate">
            {EMIRATES.map((e) => <option key={e} value={e}>{t.emirates[e]}</option>)}
          </select>
        </div>
        <div className="grid-2">
          <div className="field">
            <label htmlFor="ds-code">{p.designer.code}</label>
            <input id="ds-code" className="input ltr-input" maxLength={3} value={code} autoCapitalize="characters" onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 3))} data-testid="ds-code" />
          </div>
          <div className="field">
            <label htmlFor="ds-num">{p.designer.number}</label>
            <input id="ds-num" className="input ltr-input num" inputMode="numeric" maxLength={5} value={number} onChange={(e) => setNumber(toLatinDigits(e.target.value).replace(/\D/g, '').slice(0, 5))} data-testid="ds-number" />
          </div>
        </div>
        <fieldset className="field">
          <legend className="label">{p.designer.style}</legend>
          <div className="seg-pills">
            {PLATE_STYLES.map((s) => (
              <button key={s} type="button" aria-pressed={style === s} onClick={() => setStyle(s)} className={`pill sw-${s}`}>{p.designer.styles[s]}</button>
            ))}
          </div>
        </fieldset>
        {!valid && <p className="error"><Icon name="alert" />{p.designer.invalid}</p>}
        <div className="ds-actions">
          <Link to={`/numbers?${q.toString()}`} className="btn btn-gold">{p.designer.find}<Icon name="arrow" className="flip-rtl" /></Link>
          {compact && <Link to="/studio" className="btn btn-ghost-light">{p.designer.open}</Link>}
        </div>
      </form>
    </div>
  );
}
