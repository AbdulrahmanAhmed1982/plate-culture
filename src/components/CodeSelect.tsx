import { useEffect, useState, type SelectHTMLAttributes } from 'react';
import { useI18n, fmt } from '../i18n';
import { bikeCodesFor, codesFor } from '../data/plateCodes';
import type { EmirateId, VehicleType } from '../data/types';

interface Props extends Omit<SelectHTMLAttributes<HTMLSelectElement>, 'value' | 'onChange'> {
  /** Selected emirate(s). Empty / 'any' = every known code. */
  emirate: EmirateId | 'any' | '' | EmirateId[];
  value: string;
  onChange: (code: string) => void;
  /** Text of the empty option. */
  empty: string;
  vehicle?: VehicleType;
  /** Keep the field disabled until an emirate is chosen (listing forms). */
  needsEmirate?: boolean;
  'data-testid'?: string;
}

/** Plate code picker limited to the codes used by the chosen emirate. A code that no longer fits is cleared, with a note. */
export default function CodeSelect({ emirate, value, onChange, empty, vehicle = 'car', needsEmirate = false, className = '', ...rest }: Props) {
  const { p, u } = useI18n();
  const [dropped, setDropped] = useState('');
  const emirates = Array.isArray(emirate) ? emirate : emirate && emirate !== 'any' ? [emirate] : [];
  const waiting = needsEmirate && !emirates.length;
  const options = vehicle === 'bike' ? bikeCodesFor(...emirates) : codesFor(...emirates);
  // Motorcycle codes are confirmed for Dubai only: elsewhere the owner types what the plate shows.
  const free = vehicle === 'bike' && emirates.length > 0 && !options.length;
  const unknown = value !== '' && !free && !options.includes(value);

  useEffect(() => {
    if (!unknown) return;
    setDropped(value);
    onChange('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [unknown, value]);

  if (free) return (
    <>
      <input id={rest.id} className={`input ltr-input ${className}`.trim()} maxLength={3} autoCapitalize="characters" autoComplete="off" value={value} data-testid={rest['data-testid']}
        onChange={(e) => onChange(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))} />
      <p className="hint">{u.vehicle.codeHint}</p>
    </>
  );

  return (
    <>
      <select {...rest} className={`select code-select ${className}`.trim()} disabled={waiting || rest.disabled} value={unknown ? '' : value}
        onChange={(e) => { setDropped(''); onChange(e.target.value); }}>
        <option value="">{waiting ? p.codes.emirateFirst : empty}</option>
        {!waiting && options.map((c) => <option key={c} value={c}>{c}</option>)}
      </select>
      {dropped && !value && <p className="hint" role="status" data-testid="code-dropped">{fmt(p.codes.dropped, { code: dropped })}</p>}
    </>
  );
}
