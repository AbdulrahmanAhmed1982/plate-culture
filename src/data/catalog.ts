import raw from './numbers.json';
import type { CategoryId, EmirateId, ListingStatus, PlateNumber } from './types';

import wantedRaw from './wanted.json';
import type { WantedRequest } from './types';

/** Every record in the data file (including ones still pending review). */
export const ALL_NUMBERS: PlateNumber[] = (raw.numbers as PlateNumber[]).map((n) => ({ ...n }));

/** Single source of truth for every public place a number appears. Pending-review listings are never published. */
export const NUMBERS: PlateNumber[] = ALL_NUMBERS.filter((n) => n.status !== 'pending-review' && n.ownerConsent);

/** Published buyer requests (sample data until a backend exists). */
export const WANTED: WantedRequest[] = (wantedRaw.requests as WantedRequest[])
  .filter((w) => w.status !== 'pending-review')
  .map((w) => ({ ...w, sample: true }));

export const getWantedById = (id?: string) => WANTED.find((w) => w.id === id?.toLowerCase());
export const wantedRef = (w: WantedRequest) => w.id.toUpperCase();

export const EMIRATES: EmirateId[] = [
  'dubai', 'abu-dhabi', 'sharjah', 'ajman', 'ras-al-khaimah', 'fujairah', 'umm-al-quwain',
];

export const CATEGORIES: CategoryId[] = [
  'repeated', 'short', 'pattern', 'classic', 'personal', 'smart-deal',
];

/** Statuses that can appear publicly. */
export const STATUSES: ListingStatus[] = ['available', 'under-negotiation', 'sold'];

export function getNumberById(id: string | undefined): PlateNumber | undefined {
  if (!id) return undefined;
  return NUMBERS.find((n) => n.id === id.toLowerCase());
}

/** Reference shown to users, derived from the id: pc-001 → PC-001 */
export const refOf = (n: PlateNumber) => n.id.toUpperCase();

/** Human label used in messages: "A 7777" */
export const plateLabel = (n: PlateNumber) => `${n.code} ${n.number}`.trim();
