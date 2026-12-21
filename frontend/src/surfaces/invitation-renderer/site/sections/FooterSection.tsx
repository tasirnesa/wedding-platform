import { Copy, Heart, Check, Share2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import type { CeremonyInvitation } from '@wedora/shared';
import { BrandIcon, SiteOrnament } from '../Ornaments';
import { useSitePreview } from '../site-context';
import { cx, siteOf } from '../site-helpers';
import {
  currentPageUrl,
  copyText,
  shareNatively,
  shareTargets,
  type ShareTarget,
} from '../../../../lib/share';
import type { Dictionary } from '../../../../i18n/locale';

interface FooterSectionProps {
  invitation: CeremonyInvitation;
  t: Dictionary;
}

const COPIED_FOR_MS = 2000;

const SHARE_LABELS = {
  whatsapp: 'shareWhatsapp',
  telegram: 'shareTelegram',
  facebook: 'shareFacebook',
  x: 'shareX',
} as const satisfies Record<ShareTarget['id'], keyof Dictionary['invitation']>;

/**
 * The last word: the couple's thanks, the hashtag of their day, and — outside the studio —
 * a way to pass the invitation on.
 */
export function FooterSection({ invitation, t }: FooterSectionProps) {
  const { features, hashtag } = siteOf(invitation);
  const preview = useSitePreview();
  const [copied, setCopied] = useState(false);

  // The "copied" note goes away by itself, so the button can go back to saying what it does.
  useEffect(() => {
    if (!copied) {
      return;
    }
    const timer = window.setTimeout(() => setCopied(false), COPIED_FOR_MS);
    return () => window.clearTimeout(timer);
  }, [copied]);

  const shares = shareTargets(invitation, currentPageUrl());
  // On a phone the system's own share sheet reaches every app the guest has, not only four.
  const canShareNatively =
    typeof navigator !== 'undefined' &&
    typeof (navigator as Navigator & { share?: unknown }).share === 'function';

  async function copyLink() {
    if (await copyText(currentPageUrl())) {
      setCopied(true);
    }
  }

  return (
    <footer className="site-footer" data-reveal>
      <div className="site-section__inner site-section__inner--wide">
        <p className="site-kicker">{t.invitation.withLove}</p>
        <p className="site-footer__names">
          {invitation.groomName} &amp; {invitation.brideName}
        </p>
        {hashtag && <p className="site-footer__hashtag">#{hashtag}</p>}
        <SiteOrnament />
        <p className="site-footer__thanks">{t.invitation.thankYou}</p>

        {features.share && !preview && (
          <div className="site-footer__share">
            <p className="site-footer__share-title">{t.invitation.share}</p>
            <ul className="site-footer__targets">
              <li>
                <button type="button" className="site-chip site-chip--link" onClick={copyLink}>
                  {copied ? (
                    <Check size={15} aria-hidden="true" />
                  ) : (
                    <Copy size={15} aria-hidden="true" />
                  )}
                  {copied ? t.invitation.linkCopied : t.invitation.copyLink}
                </button>
              </li>
              {canShareNatively && (
                <li>
                  <button
                    type="button"
                    className="site-chip site-chip--link"
                    onClick={() => void shareNatively(invitation.title, currentPageUrl())}
                  >
                    <Share2 size={15} aria-hidden="true" />
                    {t.invitation.shareNative}
                  </button>
                </li>
              )}
              {shares.map((target) => (
                <li key={target.id}>
                  <a
                    className={cx('site-chip', 'site-chip--link')}
                    href={target.url}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <BrandIcon id={target.id} />
                    {t.invitation[SHARE_LABELS[target.id]]}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        )}

        <Link className="site-footer__brand" to="/">
          <Heart size={13} aria-hidden="true" />
          {t.invitation.madeBy} {t.brand}
        </Link>
      </div>
    </footer>
  );
}
