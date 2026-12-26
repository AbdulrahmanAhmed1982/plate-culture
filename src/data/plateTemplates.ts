import type { EmirateId } from './types';

/**
 * How each emirate arranges its plate: where the code, the emirate name and the digits sit.
 * Used by the on-screen <Plate/> and by the downloadable images, so both always agree.
 * These are illustrations of the arrangement only: no government logo or emblem is reproduced.
 */
export interface PlateTemplate {
  /** mid: between code and digits · end: after the digits · top: a strip above the digits */
  name: 'mid' | 'end' | 'top';
  /** Abu Dhabi shows its code inside a red block. */
  block: boolean;
  /** Sharjah carries a narrow vertical "UAE" rail. */
  rail: boolean;
  /** Column widths in % of the plate: rail, code, name (0 = no column). Digits take the rest. */
  cols: { rail: number; code: number; name: number };
}

export const PLATE_TEMPLATES: Record<EmirateId, PlateTemplate> = {
  dubai: { name: 'mid', block: false, rail: false, cols: { rail: 0, code: 17, name: 15 } },
  'abu-dhabi': { name: 'mid', block: true, rail: false, cols: { rail: 0, code: 16, name: 17 } },
  sharjah: { name: 'mid', block: false, rail: true, cols: { rail: 5, code: 12, name: 17 } },
  ajman: { name: 'end', block: false, rail: false, cols: { rail: 0, code: 17, name: 16 } },
  'umm-al-quwain': { name: 'end', block: false, rail: false, cols: { rail: 0, code: 17, name: 19 } },
  'ras-al-khaimah': { name: 'top', block: false, rail: false, cols: { rail: 0, code: 19, name: 0 } },
  fujairah: { name: 'top', block: false, rail: false, cols: { rail: 0, code: 19, name: 0 } },
};
