/** UAE mobile: 05XXXXXXXX, 5XXXXXXXX, +9715XXXXXXXX or 009715XXXXXXXX (spaces/dashes allowed). */
export function isUaeMobile(v: string): boolean {
  const d = v.replace(/[\s\-()]/g, '').replace(/[\u0660-\u0669]/g, (c) => String(c.charCodeAt(0) - 0x0660));
  return /^(?:\+971|00971|971|0)?5[0-9]{8}$/.test(d);
}

/** Plate digits: 1 to 5 digits. */
export const isPlateNumber = (v: string) => /^[0-9]{1,5}$/.test(v.trim().replace(/[\u0660-\u0669]/g, (c) => String(c.charCodeAt(0) - 0x0660)));

/** Optional plate code: up to 3 Latin letters or up to 2 digits (codes vary by emirate). */
export const isPlateCode = (v: string) => v.trim() === '' || /^([A-Za-z]{1,3}|[0-9]{1,2})$/.test(v.trim());

export const isEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim());

export const isPositivePrice = (v: string) => {
  const n = Number(v.replace(/,/g, ''));
  return Number.isFinite(n) && n >= 100 && n <= 100_000_000;
};
