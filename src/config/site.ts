/**
 * SITE SETTINGS — edit this file to change contact details, links and brand text.
 * Nothing here is real yet. Empty values are intentionally left blank so that no
 * placeholder is ever presented as the project's real contact.
 */
export const SITE = {
  name: 'PLATE CULTURE',
  tagline: 'YOUR NUMBER. YOUR IDENTITY.',
  subline: 'A Smarter Way to Discover Exclusive Numbers.',

  /** Public URL of the deployed site, used for canonical links, sitemap and share links. */
  url: (import.meta.env.VITE_SITE_URL || 'https://example.com').toLowerCase(),

  /**
   * Official WhatsApp number in international format, digits only (e.g. "9715XXXXXXXX").
   * Leave EMPTY until the real business number is confirmed. While empty, WhatsApp buttons
   * open WhatsApp with the enquiry text pre-filled so the visitor can choose a recipient,
   * and the site shows a "number not configured yet" note.
   */
  whatsappNumber: (import.meta.env.VITE_WHATSAPP_NUMBER as string | undefined) || '',

  /** Contact email. ".example" is a reserved, non-deliverable domain — replace before launch. */
  email: 'hello@plateculture.example',
  emailIsPlaceholder: true,

  /** Social profiles. Empty url = shown as "coming soon" (not linked). */
  social: [
    { id: 'instagram', label: 'Instagram', url: '' },
    { id: 'x', label: 'X', url: '' },
    { id: 'tiktok', label: 'TikTok', url: '' },
    { id: 'snapchat', label: 'Snapchat', url: '' },
  ] as { id: 'instagram' | 'x' | 'tiktok' | 'snapchat'; label: string; url: string }[],

  /** Show the DEMO ribbon and demo labels. Set to false only when data is real & verified. */
  demoMode: true,

  /** Currency label used in prices. */
  currency: 'AED',
} as const;

/**
 * FORM SUBMISSIONS
 * - "local": saved in the visitor's browser (localStorage) for testing. Nothing is sent anywhere.
 * - "endpoint": POSTs JSON to VITE_SUBMISSIONS_ENDPOINT (your own API, a serverless function,
 *   a form service, a CRM webhook…). See docs/BACKEND-INTEGRATION.md.
 */
export const SUBMISSIONS = {
  mode: (import.meta.env.VITE_SUBMISSIONS_ENDPOINT ? 'endpoint' : 'local') as 'local' | 'endpoint',
  endpoint: (import.meta.env.VITE_SUBMISSIONS_ENDPOINT as string | undefined) || '',
};
