import type { AuctionType } from '../services/db';

/**
 * SAMPLE AUCTIONS (demo only). Times are hours from the moment the round is created on the visitor's device,
 * so there is always something to try. A finished round that nobody on the device joined is replaced by a new one.
 * Bidders called "demo-…" are fictional and are labelled as demo bidders on the site.
 */
export interface SampleAuction {
  id: string; plateId: string; type: AuctionType;
  startIn: number; endIn: number;
  startPrice: number; increment: number; reserve: number | null;
  bids: [bidder: number, amount: number, hoursAgo: number][];
  invite?: string;
  finished?: boolean;
}

export const SAMPLE_AUCTIONS: SampleAuction[] = [
  { id: 'au-001', plateId: 'pc-009', type: 'open', startIn: -20, endIn: 27, startPrice: 40000, increment: 1000, reserve: 60000, bids: [[1, 40000, 18], [2, 43000, 15], [1, 46000, 9], [3, 52000, 2]] },
  { id: 'au-002', plateId: 'pc-003', type: 'open', startIn: -44, endIn: 3, startPrice: 20000, increment: 500, reserve: null, bids: [[4, 20000, 40], [2, 22500, 21], [4, 24000, 5]] },
  { id: 'au-003', plateId: 'pc-010', type: 'sealed', startIn: -10, endIn: 50, startPrice: 18000, increment: 500, reserve: 25000, bids: [[1, 21000, 8], [5, 26500, 3]] },
  { id: 'au-004', plateId: 'pc-006', type: 'invite', startIn: -6, endIn: 40, startPrice: 45000, increment: 1000, reserve: 65000, bids: [[3, 45000, 5], [5, 48000, 1]], invite: 'PC-DEMO' },
  { id: 'au-005', plateId: 'pc-016', type: 'open', startIn: 26, endIn: 98, startPrice: 60000, increment: 2000, reserve: null, bids: [] },
  { id: 'au-006', plateId: 'pc-027', type: 'open', startIn: -12, endIn: 33, startPrice: 8000, increment: 250, reserve: null, bids: [[2, 8000, 11], [4, 9250, 4]] },
  { id: 'au-007', plateId: 'pc-012', type: 'sealed', startIn: -80, endIn: -6, startPrice: 12000, increment: 500, reserve: 15000, bids: [[1, 14500, 60], [3, 19000, 30], [2, 17250, 12]], finished: true },
];
