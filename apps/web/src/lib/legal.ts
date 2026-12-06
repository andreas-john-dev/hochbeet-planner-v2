/**
 * Facts for the privacy policy and the imprint (T-83). The operator's data matches the imprint
 * of andi-john-dev.de. When the app starts to store or share data differently, update the texts
 * in `src/locales/{de,en}/legal.ts` in the same change.
 */
export const OPERATOR = {
  name: 'Andreas John',
  street: 'Johann-Strauß-Straße 13',
  postalCode: '84494',
  city: 'Neumarkt-Sankt Veit',
  email: 'andi-john-dev@gmx.net',
} as const;

/** Values the legal texts may interpolate (`{{email}}`, `{{name}}`). */
export const LEGAL_VALUES = { email: OPERATOR.email, name: OPERATOR.name };

/** Data protection authority for the operator's address (Bavaria, private sector). */
export const SUPERVISORY_AUTHORITY_URL = 'https://www.lda.bayern.de';

export const REPOSITORY_URL = 'https://github.com/andreas-john-dev/hochbeet-planner-v2';

/** Date of the privacy policy's current version (ISO). */
export const PRIVACY_UPDATED = '2026-12-06';

/** Tags the legal texts may use: links and emphasis. */
export const LEGAL_TAGS = ['github', 'mail', 'authority', 'strong'] as const;
export type LegalTag = (typeof LEGAL_TAGS)[number];

export type TextPart = string | { tag: LegalTag; text: string };

const TAG = new RegExp(`<(${LEGAL_TAGS.join('|')})>([^<]*)</\\1>`, 'g');

/**
 * Splits a legal text into plain text and tagged parts (`<github>GitHub</github>`). Only our own
 * texts pass through here, and the parts become React elements, never HTML.
 */
export function splitTags(text: string): TextPart[] {
  const parts: TextPart[] = [];
  let at = 0;
  for (const match of text.matchAll(TAG)) {
    if (match.index > at) parts.push(text.slice(at, match.index));
    parts.push({ tag: match[1] as LegalTag, text: match[2] ?? '' });
    at = match.index + match[0].length;
  }
  if (at < text.length) parts.push(text.slice(at));
  return parts;
}
