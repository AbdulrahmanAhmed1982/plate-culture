/** Auctions (English). Same keys as auc-ar.ts. */
const en = {
  title: 'Plate Auctions', eyebrow: 'Auctions', lead: 'Open, sealed and invitation-only auctions for distinctive UAE plates, with clear opening and closing times.',
  demo: 'Trial auctions: the plates and the numbered demo bidders are fictional. Bids and deposits are saved on this device only and no money is taken.',
  types: { open: 'Open auction', sealed: 'Sealed auction', invite: 'By invitation' },
  typeInfo: {
    open: 'Everyone sees the highest bid and can raise it until closing.',
    sealed: 'Each bidder makes one secret offer. All offers are opened together at closing.',
    invite: 'Only invited people see the bids and take part.',
  },
  phases: { draft: 'Draft', upcoming: 'Upcoming', live: 'Live now', ended: 'Closed', cancelled: 'Cancelled' },
  filter: { type: 'Auction type', all: 'All auctions', phase: 'Timing', any: 'Any time' },
  count: '{n} auctions', count1: '1 auction', none: 'No auctions match this choice.', clear: 'Show all auctions',
  card: { current: 'Highest bid', start: 'Starting price', sealed: 'Offers received', hidden: 'For invited bidders', final: 'Winning bid', unsold: 'Not sold', bids: '{n} bids', view: 'Enter auction', result: 'See result', soon: 'View details' },
  time: { ends: 'Closes in', starts: 'Opens in', d: 'd', h: 'h', m: 'm', s: 's', opensAt: 'Opens', closesAt: 'Closes', closedAt: 'Closed', uae: 'All times are UAE time.', extended: 'Extended {n} times by late bids.' },
  detail: {
    ref: 'Auction reference', back: 'All auctions', plate: 'See the plate page', increment: 'Minimum raise', reserve: 'Reserve price', met: 'Met', notMet: 'Not met yet', noReserve: 'No reserve', reserveSealed: 'Checked at closing',
    deposit: 'Deposit', depositOf: '{n}% of your limit', yours: 'Your rate: {n}% as a {tier} member', log: 'Bid history', logSealed: 'Offers', you: 'You', bidder: 'Bidder {n}', demoBidder: 'Demo bidder {n}', leading: 'Highest',
    noBids: 'No bids yet. The first one sets the pace.', sealedCount: '{n} sealed offers received. Amounts stay hidden from everyone until closing.', notes: 'Notes', late: 'A bid in the last {n} minutes moves closing to {n} minutes after it.', cancelled: 'This auction was cancelled.', runsIn: 'This plate is in an auction',
  },
  join: {
    title: 'Join the auction', lead: 'Choose the most you are willing to bid. Your deposit is a share of that limit.', limit: 'Your bidding limit (AED)', deposit: 'Deposit', terms: 'I accept the auction terms. If I win and do not complete the sale, the deposit is kept.',
    submit: 'Confirm deposit and join', noMoney: 'Trial deposit: nothing is charged.', done: 'You are registered', yourLimit: 'Your limit', held: 'Deposit held', raise: 'Raise my limit', leave: 'Leave and release my deposit', login: 'Log in to join', opens: 'You can bid as soon as the auction opens.',
  },
  bid: {
    title: 'Place a bid', sealedTitle: 'Your sealed offer', amount: 'Your bid (AED)', min: 'From {n}', submit: 'Review bid', confirmTitle: 'Confirm your bid', confirm: 'Bid {n}', confirmLead: 'A bid is binding and cannot be withdrawn.', sealedLead: 'You can replace your offer until closing. Nobody sees the amount before then.',
    ok: 'Your bid is in', leadingNow: 'You have the highest bid', current: 'Your current offer: {n}', replace: 'Replace offer',
  },
  invite: { title: 'Invitation required', lead: 'Enter the code from your invitation to see the bids and take part.', code: 'Invitation code', submit: 'Enter', bad: 'This code is not valid or has already been used.', demoCode: 'Trial code: {code}', gold: 'Gold members enter without a code.', ok: 'Welcome, you can now join.' },
  errors: {
    login: 'Log in first.', role: 'The administrator runs the auctions and cannot bid. Use a buyer account.', owner: 'You cannot bid on your own plate.', access: 'This auction is by invitation.', closed: 'This auction is not open for bids.',
    limit: 'The limit must cover at least the lowest accepted bid.', lower: 'Choose a limit higher than your current one.', join: 'Join the auction first.', amount: 'Enter a whole amount in AED.', min: 'The bid is below the lowest accepted amount.', over: 'This is above your bidding limit. Raise the limit first.', leading: 'You already have the highest bid.', terms: 'Accept the terms to continue.',
  },
  result: { won: 'Sold in the auction', youWon: 'You won this auction', youWonLead: 'Next: we confirm the sale, then ownership moves through the official licensing authority.', completed: 'Sale completed', defaulted: 'The winner did not complete the sale', unsold: 'Closed without a sale', unsoldLead: 'There was no bid, or the reserve price was not met.', winner: 'Winner' },
  how: { title: 'How our auctions work', items: [
    { t: 'Choose an auction', d: 'Check the plate, the type of auction and its closing time.' }, { t: 'Set your limit', d: 'Your deposit is a share of the most you want to bid.' },
    { t: 'Bid', d: 'Raise openly, or leave one secret offer.' }, { t: 'Closing', d: 'The highest valid bid wins. Everyone else has the deposit released.' },
  ] },
  rewards: {
    title: 'Auction rewards', lead: 'Points for serious bidders. Higher levels leave a smaller deposit.', points: '{n} points', next: '{n} points to {tier}', top: 'You are at the highest level.', tiers: { member: 'Member', silver: 'Silver', gold: 'Gold' },
    perks: { member: 'Standard deposit', silver: 'Deposit reduced by 5 points', gold: 'Deposit reduced by 10 points, and entry to selected invitation auctions' }, from: 'From {n} points',
    kinds: { bid: 'First bid in an auction', win: 'Won and completed the sale', default: 'Won and did not complete', adjust: 'Adjusted by the administrator' }, history: 'Points history', none: 'No points yet. Your first bid in any auction earns 50.', cash: 'Points have no cash value and are not a prize draw.', earn: 'How to earn', see: 'My rewards',
  },
  mine: { none: 'You have not joined an auction yet.', limit: 'Limit', deposit: 'Deposit', best: 'My bid', status: 'Status', leading: 'Leading', outbid: 'Outbid', offerIn: 'Offer sent', registered: 'Registered', won: 'Won', lost: 'Did not win', depositStatus: { held: 'Held', released: 'Released', applied: 'Used in the sale', forfeited: 'Kept' } },
  admin: {
    lead: 'Create auctions, set their dates, invite bidders and finish sales.', create: 'New auction', edit: 'Edit', invites: 'Invitations', bidders: 'Bidders', extend: 'Extend 24 h', close: 'Close now', cancel: 'Cancel', cancelAsk: 'Reason for cancelling (bidders will see it)', closeAsk: 'Close this auction now and pick the winner?', completed: 'Sale completed', defaulted: 'Winner withdrew', defaultedAsk: 'The winner will lose the deposit and 200 points. Continue?', relist: 'Auction again', reset: 'Restart sample auctions', resetAsk: 'All sample auctions go back to their first state. Continue?',
    kpi: { live: 'Live', upcoming: 'Upcoming', pending: 'Sales to finish', deposits: 'Deposits held' }, plate: 'Plate', type: 'Type', dates: 'Opens / closes', bids: 'Bids', result: 'Status',
    form: { new: 'New auction', edit: 'Edit auction', plate: 'Plate', pick: 'Choose a plate', type: 'Auction type', start: 'Starting price (AED)', inc: 'Minimum raise (AED)', reserve: 'Reserve price (AED)', reserveHint: 'Hidden. The plate is not sold below it.', deposit: 'Deposit (% of the bidder’s limit)', opens: 'Opens (UAE time)', closes: 'Closes (UAE time)', late: 'Late bids', lateOff: 'No extension', lateMin: 'Extend by {n} minutes', gold: 'Gold members enter without a code', notes: 'Notes for bidders', owner: 'The owner agreed in writing to sell this plate by auction', publish: 'Publish', draft: 'Save as draft', save: 'Save changes', locked: 'Bidders have already joined, so only a later closing time and the notes can change.' },
    formErrors: { plate: 'Choose a plate that is published, unsold and not in another auction.', startPrice: 'Enter a price from 100 to 100,000,000.', increment: 'Enter a whole raise from 50 AED.', reserve: 'The reserve must be at least the starting price.', deposit: 'Choose from 5% to 50%.', startAt: 'Choose an opening time.', endAt: 'Closing must be in the future, at least 10 minutes after opening, and not earlier than promised to bidders.', owner: 'The owner’s agreement is required.', locked: 'This auction can no longer be edited.' },
    invite: { who: 'Name or email of the guest', add: 'Create invitation', used: 'Used', unused: 'Not used yet', copy: 'Copy link', copied: 'Copied', revoke: 'Remove', shared: 'Trial code for everyone', none: 'No invitations yet.', hint: 'Each code works for one person. If you enter a member’s email, they are let in and notified on the site.' },
    limits: 'Limit', points: 'Points', adjust: 'Add points', adjustAsk: 'Points to add (use minus to remove)', sealedNote: 'Offers stay sealed until closing, for the administrator too.', hidden: 'Sealed',
  },
  legal: 'This is a trial. Trading plates in Dubai needs a permit from the RTA and a commercial licence, so real auctions start only after the approvals are in place.',
  home: { title: 'Plates under the hammer', lead: 'Follow the bids live, make a sealed offer, or enter with an invitation.', cta: 'All auctions' },
};
export type AucDict = typeof en;
export default en;
