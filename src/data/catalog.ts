import raw from './numbers.json';
import type { CategoryId, EmirateId, ListingStatus, PlateNumber } from './types';

/** Single source of truth for every place a number appears. */
export const NUMBERS: PlateNumber[] = (raw.numbers as PlateNumber[]).map((n) => ({ ...n }));

export const EMIRATES: EmirateId[] = [
  'dubai', 'abu-dhabi', 'sharjah', 'ajman', 'ras-al-khaimah', 'fujairah', 'umm-al-quwain',
];

export const CATEGORIES: CategoryId[] = [
  'repeated', 'short', 'pattern', 'classic', 'personal', 'smart-deal',
];

export const STATUSES: ListingStatus[] = ['available', 'under-review', 'reserved', 'sold'];

export function getNumberById(id: string | undefined): PlateNumber | undefined {
  if (!id) return undefined;
  return NUMBERS.find((n) => n.id === id.toLowerCase());
}

/** Reference shown to users, derived from the id: pc-001 → PC-001 */
export const refOf = (n: PlateNumber) => n.id.toUpperCase();

/** Human label used in messages: "A 7777" */
export const plateLabel = (n: PlateNumber) => `${n.code} ${n.number}`.trim();
