import type { EmirateId } from '../data/types';
import en from '../i18n/en';
import ar from '../i18n/ar';

export type PlateStyle = 'classic' | 'midnight' | 'champagne';
export const PLATE_STYLES: PlateStyle[] = ['classic', 'midnight', 'champagne'];

interface Props { code: string; number: string; emirate: EmirateId; demo?: boolean; className?: string; label?: string; variant?: PlateStyle }

/**
 * Brand-styled plate visual. Deliberately NOT a reproduction of any official plate design.
 * Always rendered LTR so the code/number order is stable in Arabic pages.
 */
export default function Plate({ code, number, emirate, demo, className = '', label, variant = 'classic' }: Props) {
  const cls = ['plate', `len-${number.length}`, code.length > 1 ? 'code-long' : '', variant !== 'classic' ? `pv-${variant}` : '', className].filter(Boolean).join(' ');
  return (
    <div className={cls} role="img" aria-label={label ?? `${code} ${number} — ${en.emirates[emirate]}`}>
      <div className="side">
        <span className="em-ar">{ar.emirates[emirate]}</span>
        <span className="code">{code || '·'}</span>
        <span className="em-en">{en.emirates[emirate]}</span>
      </div>
      <div className="digits">{number}</div>
      {demo && <span className="demo-mark">DEMO</span>}
    </div>
  );
}
