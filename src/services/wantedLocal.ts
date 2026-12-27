import type { EmirateId, VehicleType, WantedRequest } from '../data/types';

/**
 * Wanted requests created in THIS browser. They are never published: they carry
 * status "pending-review" and are only shown back to the person who created them.
 * When a backend exists, approved requests would come from the server instead.
 */
const KEY = 'pc.wanted.v1';

export interface LocalWanted extends WantedRequest { contactShown?: string }

export function listLocalWanted(): LocalWanted[] {
  try {
    const arr = JSON.parse(localStorage.getItem(KEY) || '[]');
    return Array.isArray(arr) ? arr : [];
  } catch { return []; }
}

export function addLocalWanted(input: {
  ref: string; displayName: string; emirate: EmirateId | 'any'; vehicle: VehicleType; code: string; pattern: string;
  budgetMin: number | null; budgetMax: number | null; description: string;
  preferredContact: WantedRequest['preferredContact']; contactShown?: string;
}): LocalWanted {
  const item: LocalWanted = {
    id: input.ref.toLowerCase(),
    displayName: { en: input.displayName, ar: input.displayName },
    emirate: input.emirate,
    vehicle: input.vehicle,
    code: input.code,
    pattern: input.pattern,
    budgetMin: input.budgetMin,
    budgetMax: input.budgetMax,
    description: { en: input.description, ar: input.description },
    preferredContact: input.preferredContact,
    createdAt: new Date().toISOString().slice(0, 10),
    status: 'pending-review',
    local: true,
    ...(input.contactShown ? { contactShown: input.contactShown } : {}),
  };
  const all = listLocalWanted();
  all.unshift(item);
  localStorage.setItem(KEY, JSON.stringify(all.slice(0, 50)));
  return item;
}

export function clearLocalWanted() { localStorage.removeItem(KEY); }
