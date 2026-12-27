/** Interface texts added with the 2.0 experience (filters, steps, enquiries, photos). Keep the same keys in ux-ar.ts. */
const uxEn = {
  tabs: { home: 'Home', explore: 'Explore', sell: 'Sell', enquiries: 'Enquiries', account: 'Account', label: 'Quick navigation' },
  vehicle: { label: 'Vehicle type', all: 'All plates', car: 'Cars', bike: 'Motorcycles', oneCar: 'Car', oneBike: 'Motorcycle', codeHint: 'Type the code as it appears on the motorcycle plate. Leave it empty if there is none.', bikesTitle: 'Special motorcycle plates', bikesLead: 'Your motorcycle deserves a number that suits you too. Browse motorcycle plates or list yours.', bikesCta: 'Browse motorcycle plates' },
  filters: {
    all: 'All emirates', emirate: 'Emirate', category: 'Category', code: 'Code', digits: 'Digits', pattern: 'Pattern', price: 'Price', availability: 'Availability', seller: 'Seller',
    codeType: 'Code type', letters: 'Letters', numbers: 'Numbers', anyType: 'Any type', anyCode: 'Any code',
    typeNote: { bike: 'Motorcycle plates in Dubai use number codes.', bikeNone: 'We have no confirmed list of motorcycle codes for this emirate.', letter: 'Plates in this emirate use letter codes.', number: 'Plates in this emirate use number codes.', both: 'Abu Dhabi and Sharjah use number codes. Dubai and the other emirates use letters.' },
    listed: 'Price shown', request: 'Price on request (POA)', anyPrice: 'Any price', range: 'Price range (AED)',
    rangeHint: 'A price range leaves out plates listed as price on request.', requestHint: 'A price range does not apply to price on request.',
    owner: 'Owner', dealer: 'Dealer', sellerNote: 'Seller type is known only for plates added by registered members. Sample plates carry no seller.',
    traits: 'Number style', shape: 'Shape or partial digits', position: 'Digits by position', featured: 'Featured only', from: 'From {n}', to: 'Up to {n}',
    apply: 'Show {n} plates', apply1: 'Show 1 plate', apply0: 'No plates match', done: 'Done', clear: 'Clear', clearAll: 'Clear all', active: 'Active filters', sortBy: 'Sort by', open: 'Filters', region: 'Filter plates',
  },
  card: { enquire: 'Enquire', poa: 'Price on request', owner: 'Owner', dealer: 'Dealer', digits: '{n} digits', digits1: '1 digit' },
  gallery: { label: 'Plate gallery', plate: 'Plate', car: 'On the car', photo: 'Photo {n}', prev: 'Previous picture', next: 'Next picture', carNote: 'Illustration, not a photo of the actual car.', sellerPhotos: 'Photos added by the seller.' },
  enquiry: {
    title: 'Enquire about {plate}', tabWa: 'WhatsApp', tabForm: 'Leave a message', ask: 'What would you like to know?',
    topics: { availability: 'Is it available?', price: 'Asking price', negotiable: 'Is it negotiable?', transfer: 'Transfer steps' },
    name: 'Your name', message: 'Message, ready to send', edit: 'You can edit it before sending.', send: 'Open WhatsApp and send',
    track: 'We keep a copy of this enquiry under {ref} so you can follow it up.', openedTitle: 'WhatsApp is open with your message', opened: 'Press send in WhatsApp to deliver it. Your enquiry is saved under this reference.',
    again: 'Open WhatsApp again', mine: 'My enquiries', ref: 'Enquiry reference', formSent: 'Your message is saved',
  },
  mine: {
    title: 'My enquiries', lead: 'Every plate you asked about and every request you sent from this device, with its reference.', plates: 'Plate enquiries', requests: 'Requests and forms',
    empty: 'No enquiries yet', emptyLead: 'Ask about any plate and it will appear here with a reference you can quote.', follow: 'Follow up on WhatsApp', local: 'This list is kept on this device only.',
    via: { whatsapp: 'WhatsApp', form: 'Message' }, followText: 'Hello, I am following up on enquiry {ref} about plate {plate}.', opened: 'Prepared in WhatsApp', details: 'View plate', concierge: 'Request a number', valuation: 'Valuation request',
  },
  steps: {
    progress: 'Step {a} of {b}', next: 'Continue', back: 'Back', review: 'Review your details', edit: 'Edit', fix: 'Please check the highlighted fields before you continue.', ok: 'Looks good', none: 'Not provided',
    sell: { plate: 'Plate', price: 'Price and photos', you: 'Your details', confirm: 'Review' },
    want: { number: 'Number', budget: 'Budget', you: 'Your details', confirm: 'Review' },
    find: { number: 'Number', budget: 'Budget', you: 'Contact' },
    auth: { role: 'Account type', details: 'Your details' },
  },
  photos: {
    label: 'Plate photos', hint: 'Up to {n} photos. We shrink them on your device and remove location data.', add: 'Add photos', drop: 'or drop them here', remove: 'Remove photo {n}', cover: 'Cover', makeCover: 'Use as cover', count: '{a} of {b}', busy: 'Preparing photos…',
    noDocs: 'Photos of the plate or car only. Please do not upload an ID, licence or ownership card.',
    errors: { type: '{name}: use a JPG, PNG or WebP photo.', size: '{name}: the file is larger than {n} MB.', read: '{name}: this photo could not be opened.', max: 'You can add up to {n} photos.', save: 'Your request was saved, but this browser could not store the photos.' },
    review: 'New photos on a published plate go back to review before they appear.',
  },
  auth: { show: 'Show password', hide: 'Hide password', strength: 'Password strength', levels: ['Too short', 'Weak', 'Fair', 'Good', 'Strong'], required: 'This field is required.' },
  images: { side1: 'Your number. Your identity.', side2: 'Save plates, follow prices and manage your enquiries in one place.' },
  motion: { pause: 'Stop moving backgrounds', play: 'Play moving backgrounds' },
  templates: { note: 'The layout follows how each emirate arranges its plates. It is an illustration, without official emblems.' },
} as const;

type Widen<T> = T extends string ? string : T extends readonly (infer U)[] ? readonly Widen<U>[] : { [K in keyof T]: Widen<T[K]> };
export type UxDict = Widen<typeof uxEn>;
export default uxEn;
