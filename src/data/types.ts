export type EmirateId =
  | 'dubai' | 'abu-dhabi' | 'sharjah' | 'ajman'
  | 'ras-al-khaimah' | 'fujairah' | 'umm-al-quwain';

/** What the plate is made for. Listings without it are car plates. */
export type VehicleType = 'car' | 'bike';
export const VEHICLES: VehicleType[] = ['car', 'bike'];
export const vehicleOf = (x: { vehicle?: VehicleType }): VehicleType => x.vehicle ?? 'car';

export type CategoryId =
  | 'repeated' | 'short' | 'pattern' | 'classic' | 'personal' | 'smart-deal';

/**
 * available          – owner consent recorded, listing published
 * under-negotiation  – an enquiry/offer is in progress
 * sold               – no longer available (kept for reference)
 * pending-review     – submitted but NOT yet approved → never shown publicly
 */
export type ListingStatus = 'available' | 'under-negotiation' | 'sold' | 'pending-review';

export interface PlateNumber {
  id: string;            // url slug, e.g. "pc-001"
  code: string;          // plate code as listed in plate-codes.json, e.g. "A", "AA", "11"
  number: string;        // digits kept as string so leading characters are preserved
  emirate: EmirateId;
  vehicle?: VehicleType; // missing = car
  category: CategoryId;
  price: number | null;  // asking price in AED, null = price on request
  negotiable: boolean;
  status: ListingStatus;
  featured: boolean;
  verified: boolean;     // true ONLY after a real ownership/authorisation check
  ownerConsent: boolean; // owner agreed to publication
  addedAt: string;       // ISO date
  updatedAt: string;     // ISO date
  description: { en: string; ar: string };
  /** 'sample' = demo record from numbers.json · 'member' = created by a registered seller/dealer. */
  source?: 'sample' | 'member';
  ownerId?: string | null;
  sellerName?: string;
  sellerRole?: 'seller' | 'dealer';
  sellerVerified?: boolean;
  soldPrice?: number | null;
  soldPriceDisclosed?: boolean;
  suspended?: boolean;
}

/** Buyer request ("Wanted Number"). Contact details are never stored in public data. */
export interface WantedRequest {
  id: string;                       // "wr-001"
  displayName: { en: string; ar: string };
  emirate: EmirateId | 'any';
  vehicle?: VehicleType;            // missing = car
  code: string;                     // "" = any code
  pattern: string;                  // digits, ? = any digit, letters = shape (e.g. AABB). "" = any
  budgetMin: number | null;
  budgetMax: number | null;
  description: { en: string; ar: string };
  preferredContact: 'whatsapp' | 'call' | 'email';
  createdAt: string;
  status: 'open' | 'fulfilled' | 'pending-review';
  sample?: boolean;                 // demo record
  local?: boolean;                  // created in this browser (not published)
}
