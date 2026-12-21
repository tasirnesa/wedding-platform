import { afterEach, describe, expect, it, vi } from 'vitest';
import { invitation } from '../../test/invitation';
import { copyText, currentPageUrl, shareNatively, shareTargets } from './share';

afterEach(() => {
  vi.restoreAllMocks();
  // What a test put on the browser should not be there for the next one.
  delete (navigator as { share?: unknown }).share;
  delete (navigator as { clipboard?: unknown }).clipboard;
});

describe('shareTargets', () => {
  const link = 'https://wedora.example/i/demo/abebe-aster-abc234';

  it('writes the invitation into the message each app shares', () => {
    const targets = shareTargets(invitation, link);

    expect(targets.map((target) => target.id)).toEqual(['whatsapp', 'telegram', 'facebook', 'x']);
    expect(targets[0]?.url).toBe(
      `https://wa.me/?text=${encodeURIComponent(`You are invited to the wedding of Abebe & Aster: ${link}`)}`,
    );
    expect(targets[1]?.url).toBe(
      `https://t.me/share/url?url=${encodeURIComponent(link)}&text=${encodeURIComponent('Abebe & Aster')}`,
    );
    expect(targets[2]?.url).toBe(
      `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(link)}`,
    );
    expect(targets[3]?.url).toBe(
      `https://x.com/intent/tweet?text=${encodeURIComponent(`You are invited to the wedding of Abebe & Aster: ${link}`)}`,
    );
  });

  it('writes the message in Amharic for an invitation in Amharic', () => {
    const targets = shareTargets({ ...invitation, language: 'am' }, link);

    expect(targets[0]?.url).toContain(encodeURIComponent('የሰርግ ጥሪን ይመልከቱ'));
  });
});

describe('currentPageUrl', () => {
  it('is the address without the section a link may point at', () => {
    window.history.replaceState(null, '', '/i/demo/abebe-aster-abc234#rsvp');

    expect(currentPageUrl()).toBe('http://localhost:3000/i/demo/abebe-aster-abc234');
  });
});

describe('copyText', () => {
  it('says the text was copied when the clipboard took it', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });

    await expect(copyText('hello')).resolves.toBe(true);
    expect(writeText).toHaveBeenCalledWith('hello');
  });

  it('says the text was not copied when the clipboard was refused', async () => {
    const writeText = vi.fn().mockRejectedValue(new Error('refused'));
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });

    await expect(copyText('hello')).resolves.toBe(false);
  });
});

describe('shareNatively', () => {
  it('has no sheet to offer where the system has none', async () => {
    await expect(shareNatively('Abebe & Aster', 'https://wedora.example')).resolves.toBe(false);
  });

  it('offers the system’s own sheet where there is one', async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'share', { configurable: true, value: share });

    await expect(shareNatively('Abebe & Aster', 'https://wedora.example')).resolves.toBe(true);
    expect(share).toHaveBeenCalledWith({ title: 'Abebe & Aster', url: 'https://wedora.example' });
  });

  it('counts a sheet the guest closed as offered, since there is nothing to report', async () => {
    const share = vi.fn().mockRejectedValue(new AbortError());
    Object.defineProperty(navigator, 'share', { configurable: true, value: share });

    await expect(shareNatively('Abebe & Aster', 'https://wedora.example')).resolves.toBe(true);
  });
});

class AbortError extends Error {
  constructor() {
    super('The user aborted the request');
    this.name = 'AbortError';
  }
}
