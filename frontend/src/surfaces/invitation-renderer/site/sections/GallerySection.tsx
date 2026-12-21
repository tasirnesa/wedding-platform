import { Camera, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { useEffect, useRef } from 'react';
import type { CeremonyPhoto } from '@wedora/shared';
import { SiteSection } from '../SiteSection';
import { useSitePreview } from '../site-context';
import { cx } from '../site-helpers';
import type { Dictionary } from '../../../../i18n/locale';

interface GallerySectionProps {
  photos: CeremonyPhoto[];
  t: Dictionary;
  /** Opens one of the photos full size. */
  onOpen: (index: number) => void;
}

/**
 * The couple's photos side by side. Some take more room than others, so the grid has a rhythm
 * instead of a row of equal squares.
 */
export function GallerySection({ photos, t, onOpen }: GallerySectionProps) {
  return (
    <SiteSection
      id="gallery"
      tone="plain"
      title={t.invitation.sections.gallery}
      intro={t.invitation.galleryIntro}
      wide
    >
      <ul className={cx('site-gallery', photos.length <= 3 && 'site-gallery--few')}>
        {photos.map((photo, index) => (
          <li
            key={photo.id}
            className={cx(
              'site-gallery__item',
              // Every seventh photo is a large one: a rhythm that works from four photos up.
              photos.length > 3 && index % 7 === 2 && 'site-gallery__item--large',
            )}
          >
            <button
              type="button"
              className="site-gallery__button"
              onClick={() => onOpen(index)}
              aria-label={`${t.invitation.photo} ${index + 1} ${t.invitation.of} ${photos.length}`}
            >
              <img src={photo.url} alt="" loading="lazy" decoding="async" />
            </button>
          </li>
        ))}
      </ul>
    </SiteSection>
  );
}

interface SiteLightboxProps {
  photos: CeremonyPhoto[];
  /** The photo that is shown; null when the viewer is closed. */
  index: number | null;
  onClose: () => void;
  onShow: (index: number) => void;
  t: Dictionary;
}

/**
 * One photo at a time, as large as the screen allows, with a way to move between them.
 * The arrow keys move, Escape closes, and the page behind waits until the viewer is closed.
 */
export function SiteLightbox({ photos, index, onClose, onShow, t }: SiteLightboxProps) {
  const closeButton = useRef<HTMLButtonElement>(null);
  // In the studio the viewer stays inside the preview, and the page around it keeps scrolling.
  const preview = useSitePreview();
  // The keys act on the photo that is open now, without rebinding the listener each time it changes.
  const latest = useRef({ index, onClose, onShow, count: photos.length });
  // After every render, the keys act on the photo that is open now.
  useEffect(() => {
    latest.current = { index, onClose, onShow, count: photos.length };
  });
  const photo = index !== null ? photos[index] : undefined;
  const open = photo !== undefined;

  useEffect(() => {
    if (!open) {
      return;
    }
    const { overflow } = document.body.style;
    if (!preview) {
      document.body.style.overflow = 'hidden';
    }
    closeButton.current?.focus();

    const onKey = (event: KeyboardEvent) => {
      const { index: shown, onClose: close, onShow: show, count } = latest.current;
      if (shown === null) {
        return;
      }
      if (event.key === 'Escape') {
        close();
      } else if (event.key === 'ArrowLeft' && count > 1) {
        show((shown + count - 1) % count);
      } else if (event.key === 'ArrowRight' && count > 1) {
        show((shown + 1) % count);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
    };
  }, [open, preview]);

  if (!open || index === null) {
    return null;
  }

  const step = (by: number) => onShow((index + by + photos.length) % photos.length);

  return (
    <div
      className="site-lightbox"
      role="dialog"
      aria-modal="true"
      aria-label={t.invitation.sections.gallery}
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <img className="site-lightbox__photo" src={photo.url} alt="" />
      <p className="site-lightbox__count">
        <Camera size={14} aria-hidden="true" />
        {t.invitation.photo} {index + 1} {t.invitation.of} {photos.length}
      </p>
      <button
        ref={closeButton}
        type="button"
        className="site-lightbox__button site-lightbox__button--close"
        onClick={onClose}
        aria-label={t.invitation.closeGallery}
      >
        <X size={24} aria-hidden="true" />
      </button>
      {photos.length > 1 && (
        <>
          <button
            type="button"
            className="site-lightbox__button site-lightbox__button--previous"
            onClick={() => step(-1)}
            aria-label={t.invitation.previousPhoto}
          >
            <ChevronLeft size={28} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="site-lightbox__button site-lightbox__button--next"
            onClick={() => step(1)}
            aria-label={t.invitation.nextPhoto}
          >
            <ChevronRight size={28} aria-hidden="true" />
          </button>
        </>
      )}
    </div>
  );
}
