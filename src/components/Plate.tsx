import type { CSSProperties } from 'react';
import type { EmirateId, VehicleType } from '../data/types';
import { PLATE_TEMPLATES } from '../data/plateTemplates';
import en from '../i18n/en';
import ar from '../i18n/ar';

export type PlateStyle = 'classic' | 'midnight' | 'champagne';
export const PLATE_STYLES: PlateStyle[] = ['classic', 'midnight', 'champagne'];

interface Props { code: string; number: string; emirate: EmirateId; demo?: boolean; className?: string; label?: string; variant?: PlateStyle; vehicle?: VehicleType }

/**
 * Plate illustration laid out the way each emirate arranges its plates (data/plateTemplates.ts).
 * Motorcycle plates are shown in two rows. It carries no government logo or emblem and is never presented as an official plate.
 * Always rendered LTR so the code/number order is stable in Arabic pages.
 */
export default function Plate({ code, number, emirate, demo, className = '', label, variant = 'classic', vehicle = 'car' }: Props) {
  const aria = label ?? `${code} ${number} — ${en.emirates[emirate]}`;
  if (vehicle === 'bike') return (
    <div className={['plate', 'is-bike', `len-${number.length}`, variant !== 'classic' ? `pv-${variant}` : '', className].filter(Boolean).join(' ')} role="img" aria-label={aria}>
      {code && <span className="code">{code}</span>}
      <span className="em"><span className="em-ar">{ar.emirates[emirate]}</span><span className="em-en">{en.emirates[emirate]}</span></span>
      <span className="digits">{number}</span>
      {demo && <span className="demo-mark">DEMO</span>}
    </div>
  );
  const tpl = PLATE_TEMPLATES[emirate];
  const { rail, code: codeW, name: nameW } = tpl.cols;
  const columns = [rail && `${rail}%`, `${codeW}%`, tpl.name === 'mid' && `${nameW}%`, 'minmax(0, 1fr)', tpl.name === 'end' && `${nameW}%`].filter(Boolean).join(' ');
  const cls = ['plate', `len-${number.length}`, `name-${tpl.name}`, tpl.block ? 'has-block' : '', code.length > 1 ? 'code-long' : '', variant !== 'classic' ? `pv-${variant}` : '', className].filter(Boolean).join(' ');
  const name = (
    <span className="em">
      <span className="em-ar">{ar.emirates[emirate]}</span>
      <span className="em-en">{en.emirates[emirate]}</span>
    </span>
  );
  return (
    <div className={cls} style={{ '--cols': columns } as CSSProperties} role="img" aria-label={aria}>
      {tpl.rail && <span className="rail">UAE</span>}
      <span className="code">{code || '·'}</span>
      {tpl.name !== 'end' && name}
      <span className="digits">{number}</span>
      {tpl.name === 'end' && name}
      {demo && <span className="demo-mark">DEMO</span>}
    </div>
  );
}
