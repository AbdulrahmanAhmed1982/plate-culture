import raw from './plate-codes.json';
import type { EmirateId, VehicleType } from './types';

/** Registry of plate codes per emirate. Edit src/data/plate-codes.json, never this file. */
export const PLATE_CODES = raw.codes as Record<EmirateId, string[]>;

const LETTER = /^[A-Z]/;
const compare = (a: string, b: string) =>
  Number(LETTER.test(b)) - Number(LETTER.test(a)) ||       // letters before numbers
  (LETTER.test(a) ? a.length - b.length || a.localeCompare(b) : Number(a) - Number(b));

const ALL_CODES = [...new Set(Object.values(PLATE_CODES).flat())].sort(compare);

/** Motorcycle codes. An emirate that is missing here has no confirmed list: its code is typed freely. */
const BIKE_CODES = raw.bikeCodes as Partial<Record<EmirateId, string[]>>;
const FREE_CODE = /^[A-Z0-9]{0,3}$/;

export const bikeCodesFor = (...emirates: EmirateId[]): string[] =>
  [...new Set((emirates.length ? emirates : (Object.keys(BIKE_CODES) as EmirateId[])).flatMap((e) => BIKE_CODES[e] ?? []))].sort(compare);

/** Codes used by the given emirates. No emirate selected = every known code. */
export function codesFor(...emirates: EmirateId[]): string[] {
  if (!emirates.length) return ALL_CODES;
  if (emirates.length === 1) return PLATE_CODES[emirates[0]];
  return [...new Set(emirates.flatMap((e) => PLATE_CODES[e]))].sort(compare);
}

/** Is this code used in this emirate ("" / "any" = used in at least one emirate)? */
export function isRegisteredCode(code: string, emirate: EmirateId | 'any' | '', vehicle: VehicleType = 'car'): boolean {
  if (vehicle === 'bike') {
    const c = code.trim().toUpperCase();
    const known = emirate && emirate !== 'any' ? BIKE_CODES[emirate] : undefined;
    return known ? known.includes(c) : FREE_CODE.test(c);
  }
  const list = emirate && emirate !== 'any' ? PLATE_CODES[emirate] : ALL_CODES;
  return !!list?.includes(code.trim().toUpperCase());
}

/** Abu Dhabi and Sharjah use numbers; Dubai and the other emirates use letters. Read from the registry, not hard-coded. */
export type CodeType = 'letter' | 'number';
export const codeTypeOf = (code: string): CodeType => (LETTER.test(code.toUpperCase()) ? 'letter' : 'number');
export const codeTypesFor = (...emirates: EmirateId[]): CodeType[] =>
  (['letter', 'number'] as const).filter((x) => codesFor(...emirates).some((c) => codeTypeOf(c) === x));
