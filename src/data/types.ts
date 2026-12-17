export type EmirateId =
  | 'dubai' | 'abu-dhabi' | 'sharjah' | 'ajman'
  | 'ras-al-khaimah' | 'fujairah' | 'umm-al-quwain';

export type CategoryId =
  | 'repeated' | 'short' | 'pattern' | 'classic' | 'personal' | 'smart-deal';

/**
 * available     – owner consent recorded & listing details reviewed (demo)
 * under-review  – listing is being verified; enquiries welcome but not confirmed
 * reserved      – an enquiry is in progress
 * sold          – no longer available (kept for reference)
 */
export type ListingStatus = 'available' | 'under-review' | 'reserved' | 'sold';

export interface PlateNumber {
  id: string;            // url slug, e.g. "pc-001"
  code: string;          // plate code / letters, e.g. "A", "AA"
  number: string;        // digits kept as string so leading characters are preserved
  emirate: EmirateId;
  category: CategoryId;
  price: number;         // asking price in AED
  negotiable: boolean;
  status: ListingStatus;
  featured: boolean;
  addedAt: string;       // ISO date
  updatedAt: string;     // ISO date
  description: { en: string; ar: string };
}
