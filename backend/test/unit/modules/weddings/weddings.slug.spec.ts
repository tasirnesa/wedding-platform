import { invitationSlug } from '../../../../src/modules/weddings/weddings.slug';

describe('invitationSlug', () => {
  it('starts with the couple’s names and ends with a short code', () => {
    expect(invitationSlug('Abebe Kebede', 'Aster Tesfaye')).toMatch(
      /^abebe-kebede-aster-tesfaye-[a-z0-9]{6}$/,
    );
  });

  it('drops accents, punctuation and repeated separators', () => {
    expect(invitationSlug('  José   María ', 'Ana-Lucía!')).toMatch(
      /^jose-maria-ana-lucia-[a-z0-9]{6}$/,
    );
  });

  it('falls back to "wedding" when the names contain no Latin letters', () => {
    expect(invitationSlug('አበበ', 'አስተር')).toMatch(/^wedding-[a-z0-9]{6}$/);
  });

  it('never uses characters that are easy to mix up when a link is read out', () => {
    const code = invitationSlug('A', 'B').split('-').pop();

    expect(code).toMatch(/^[a-hjkmnp-z2-9]{6}$/);
  });

  it('stays well inside the database column even for very long names', () => {
    const longName = 'Abcdefghijklmnopqrstuvwxyz'.repeat(10);

    expect(invitationSlug(longName, longName).length).toBeLessThan(120);
  });

  it('is different on every call', () => {
    const slugs = new Set(Array.from({ length: 50 }, () => invitationSlug('Abebe', 'Aster')));

    expect(slugs.size).toBe(50);
  });
});
