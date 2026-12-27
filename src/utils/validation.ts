import { isRegisteredCode } from '../data/plateCodes';
import type { EmirateId, VehicleType } from '../data/types';

/** UAE mobile: 05XXXXXXXX, 5XXXXXXXX, +9715XXXXXXXX or 009715XXXXXXXX (spaces/dashes allowed). */
export function isUaeMobile(v: string): boolean {
  const d = v.replace(/[\s\-()]/g, '').replace(/[\u0660-\u0669]/g, (c) => String(c.charCodeAt(0) - 0x0660));
  return /^(?:\+971|00971|971|0)?5[0-9]{8}$/.test(d);
}

/** Plate digits: 1 to 5 digits. */
export const isPlateNumber = (v: string) => /^[0-9]{1,5}$/.test(v.trim().replace(/[\u0660-\u0669]/g, (c) => String(c.charCodeAt(0) - 0x0660)));

/** Optional plate code: empty, or a code used in the given emirate (any emirate when none is chosen). */
export const isPlateCode = (v: string, emirate: EmirateId | 'any' | '' = '', vehicle: VehicleType = 'car') => v.trim() === '' || isRegisteredCode(v, emirate, vehicle);

export const isEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim());

export const PRICE_MIN = 100;
export const PRICE_MAX = 100_000_000;
export const isPriceInRange = (n: number) => Number.isFinite(n) && n >= PRICE_MIN && n <= PRICE_MAX;
export const isPositivePrice = (v: string) => v.trim() !== '' && isPriceInRange(Number(v.replace(/,/g, '')));
