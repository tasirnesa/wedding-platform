import { randomInt } from 'node:crypto';

const CODE_LENGTH = 6;
const MAX_NAME_PART_LENGTH = 60;
// Letters and digits that are hard to tell apart are left out, so a link can be read out loud.
const CODE_ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789';

/**
 * Builds the public part of an invitation's link, such as "abebe-aster-k7m2x9".
 * Names written in other scripts (Amharic, for example) fall back to "wedding".
 * The random ending keeps the link unguessable and unique within its organization.
 */
export function invitationSlug(groomName: string, brideName: string): string {
  const names = slugify(`${groomName} ${brideName}`).slice(0, MAX_NAME_PART_LENGTH);
  return `${names || 'wedding'}-${randomCode()}`;
}

function slugify(text: string): string {
  return text
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function randomCode(): string {
  return Array.from(
    { length: CODE_LENGTH },
    () => CODE_ALPHABET[randomInt(CODE_ALPHABET.length)],
  ).join('');
}
