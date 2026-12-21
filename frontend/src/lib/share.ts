import type { CeremonyInvitation } from '@wedora/shared';

export interface ShareTarget {
  id: 'whatsapp' | 'telegram' | 'facebook' | 'x';
  url: string;
}

/** Where this invitation can be shared to, each with a link that opens the share. */
export function shareTargets(
  invitation: Pick<CeremonyInvitation, 'title' | 'language'>,
  link: string,
): ShareTarget[] {
  const message =
    invitation.language === 'am'
      ? `${invitation.title} የሰርግ ጥሪን ይመልከቱ፦ ${link}`
      : `You are invited to the wedding of ${invitation.title}: ${link}`;

  return [
    { id: 'whatsapp', url: `https://wa.me/?text=${encodeURIComponent(message)}` },
    {
      id: 'telegram',
      url: `https://t.me/share/url?url=${encodeURIComponent(link)}&text=${encodeURIComponent(invitation.title)}`,
    },
    {
      id: 'facebook',
      url: `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(link)}`,
    },
    { id: 'x', url: `https://x.com/intent/tweet?text=${encodeURIComponent(message)}` },
  ];
}

/** The address a guest has this invitation open at, without anything after the "#". */
export function currentPageUrl(): string {
  return window.location.href.split('#')[0] ?? window.location.href;
}

/** Offers the system's own share sheet. Says whether there was one to use. */
export async function shareNatively(title: string, url: string): Promise<boolean> {
  const nav = navigator as Navigator & { share?: (data: ShareData) => Promise<void> };
  if (typeof nav.share !== 'function') {
    return false;
  }
  try {
    await nav.share({ title, url });
  } catch {
    // The guest closed the sheet or their system refused; there is nothing to report.
  }
  return true;
}

/** Puts text on the clipboard. Says whether it could, since a browser may refuse. */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}
