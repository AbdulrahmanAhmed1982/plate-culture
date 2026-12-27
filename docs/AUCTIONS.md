# Auctions

A demo auction section on top of the free local mode. **No money moves**: deposits are simulated, sample plates and
numbered bidders are made up, and everything is stored in the visitor's own browser.

## Types

| Type | Who sees the bids | Who can bid |
| --- | --- | --- |
| Open | Everyone, live | Any signed-in customer who placed a deposit |
| Closed (sealed) | Nobody until closing, the admin included; bidders see their own offer | Any registered bidder, one offer each |
| Invitation | Invited customers, the admin | People with an invitation code; Gold members where the admin allows it |

## Rules (`src/services/auctions.ts`)

- **Deposit**: a percentage of the bidder's own maximum (20% by default). Bids above that maximum are refused.
- **Dates**: opening and closing times are entered and shown in UAE time.
- **Last minutes**: a bid just before closing moves the closing time by the set number of minutes (2 by default).
- **Closing**: the highest amount wins, the earlier one on a tie. Below the reserve price the plate is not sold.
- **After closing**: the admin marks the sale completed, or marks the winner as defaulted (deposit forfeited).
- **Admins cannot bid.** Use a separate customer account to try bidding.
- **Rewards**: first bid in an auction +50 points, completed win +200, default -200. Silver starts at 200 points
  (deposit 5 points lower), Gold at 500 (10 points lower, plus selected invitation auctions). Points have no cash value
  and there is no prize draw.

Trial invitation code for the sample invitation auction: `PC-DEMO`.

## Before real auctions

1. **Server**: in local mode each device has its own copy, so two people on two devices never see each other's bids, and
   the clock is the device's own. The rules above must run on a server, with server time.
2. **Payments**: a payment provider that can hold and release deposits.
3. **Permits**: secondary sources say trading plates in Dubai needs an RTA permit and a trade licence, and that auctions
   have their own rules (Executive Council Resolution 31/2011, Administrative Resolution 916/2021). The official texts
   were not checked. Ask a lawyer before the first real auction.
4. **Terms**: a lawyer should also review the deposit, forfeiting and rewards terms.
