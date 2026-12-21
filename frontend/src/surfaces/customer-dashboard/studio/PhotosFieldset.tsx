import { useState, type ChangeEvent } from 'react';
import { COUPLE_PHOTO_LIMITS, type CeremonyPhoto } from '@wedora/shared';
import { Field } from '../../../components/ui/Field';
import { uploadCeremonyPhoto } from '../../../lib/api/ceremony-invitations';
import {
  GALLERY_LIMIT,
  removeAt,
  validatePhoto,
  type SiteFormValues,
} from '../create-invitation-form';
import { siteError, type SiteFieldsetProps } from './fieldsets';
import { StudioFieldset, StudioPhoto } from './StudioParts';

/** What the file pickers offer, written the way the `accept` attribute reads it. */
const PHOTO_ACCEPT = COUPLE_PHOTO_LIMITS.CONTENT_TYPES.join(',');

type PhotoField = 'gallery' | PortraitField;
type PortraitField = 'groomPhotoUrl' | 'bridePhotoUrl';

export interface PhotosFieldsetProps extends SiteFieldsetProps {
  gallery: CeremonyPhoto[];
  onGallery: (next: CeremonyPhoto[]) => void;
}

/**
 * The photos of the site: the gallery, and a portrait of each of the couple. Each photo is
 * saved as soon as it is chosen, so it can be shown at once; it becomes part of the invitation
 * when the couple saves.
 */
export function PhotosFieldset({
  site,
  onChange,
  gallery,
  onGallery,
  errors,
  t,
}: PhotosFieldsetProps) {
  const [uploading, setUploading] = useState(0);
  // What was wrong with the last photo chosen at a picker: too large, not an image, or not saved.
  const [photoError, setPhotoError] = useState<{ field: PhotoField; message: string } | null>(null);
  const set = (patch: Partial<SiteFormValues>) => onChange((current) => ({ ...current, ...patch }));
  const full = gallery.length >= GALLERY_LIMIT;
  const ownError = (field: PhotoField) =>
    photoError?.field === field ? photoError.message : undefined;

  /** Saves one photo and says where it was put, or null when it could not be saved. */
  async function save(file: File): Promise<string | null> {
    setUploading((count) => count + 1);
    try {
      return (await uploadCeremonyPhoto(file)).url;
    } catch {
      return null;
    } finally {
      setUploading((count) => count - 1);
    }
  }

  /** Checks the chosen file before anything is sent. Returns true when it cannot be used. */
  function refuse(file: File, field: PhotoField): boolean {
    const message = validatePhoto(file, t);
    setPhotoError(message ? { field, message } : null);
    return Boolean(message);
  }

  /** Saves the chosen photos one after another, and shows each in the gallery as soon as it is saved. */
  async function addGalleryPhotos(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []);
    // The picker is cleared, so the same file can be chosen again after it is taken out.
    event.target.value = '';
    const refused = files.find((file) => validatePhoto(file, t));
    if (refused) {
      refuse(refused, 'gallery');
      return;
    }
    setPhotoError(null);
    // The photos gathered so far, so that each one is added beside the ones before it.
    const added = [...gallery];
    for (const file of files) {
      if (added.length >= GALLERY_LIMIT) {
        break;
      }
      const url = await save(file);
      if (url) {
        added.push({ id: url, url });
        onGallery([...added]);
      } else {
        setPhotoError({ field: 'gallery', message: t.create.galleryUploadFailed });
      }
    }
  }

  /** Saves one portrait, and puts it on the invitation in place of the one there was. */
  async function addPortrait(event: ChangeEvent<HTMLInputElement>, field: PortraitField) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || refuse(file, field)) {
      return;
    }
    const url = await save(file);
    if (url) {
      set({ [field]: url });
    } else {
      setPhotoError({ field, message: t.create.galleryUploadFailed });
    }
  }

  return (
    <StudioFieldset id="studio-photos" title={t.create.siteSectionPhotos}>
      <Field
        id="gallery-photos"
        label={t.create.gallerySection}
        help={full ? t.create.galleryLimit : t.create.galleryHelp}
        error={errors.gallery ?? ownError('gallery')}
      >
        <input
          id="gallery-photos"
          type="file"
          accept={PHOTO_ACCEPT}
          multiple
          disabled={uploading > 0 || full}
          onChange={(event) => void addGalleryPhotos(event)}
        />
      </Field>
      {uploading > 0 && (
        <p className="create__group-help" role="status">
          {t.create.galleryUploading}
        </p>
      )}
      {gallery.length > 0 && (
        <ul className="studio-photos" aria-label={t.create.gallerySection}>
          {gallery.map((photo, index) => (
            <li key={photo.id}>
              <StudioPhoto
                src={photo.url}
                removeLabel={`${t.create.removeGalleryPhoto} ${index + 1}`}
                onRemove={() => onGallery(removeAt(gallery, index))}
              />
            </li>
          ))}
        </ul>
      )}

      <div className="studio-grid">
        <div>
          <Field
            id="groom-photo"
            label={t.create.groomPhoto}
            error={siteError(errors, 'groomPhotoUrl') ?? ownError('groomPhotoUrl')}
          >
            <input
              id="groom-photo"
              type="file"
              accept={PHOTO_ACCEPT}
              disabled={uploading > 0}
              onChange={(event) => void addPortrait(event, 'groomPhotoUrl')}
            />
          </Field>
          {site.groomPhotoUrl && (
            <StudioPhoto
              src={site.groomPhotoUrl}
              removeLabel={t.create.removeGroomPhoto}
              onRemove={() => set({ groomPhotoUrl: '' })}
            />
          )}
        </div>
        <div>
          <Field
            id="bride-photo"
            label={t.create.bridePhoto}
            error={siteError(errors, 'bridePhotoUrl') ?? ownError('bridePhotoUrl')}
          >
            <input
              id="bride-photo"
              type="file"
              accept={PHOTO_ACCEPT}
              disabled={uploading > 0}
              onChange={(event) => void addPortrait(event, 'bridePhotoUrl')}
            />
          </Field>
          {site.bridePhotoUrl && (
            <StudioPhoto
              src={site.bridePhotoUrl}
              removeLabel={t.create.removeBridePhoto}
              onRemove={() => set({ bridePhotoUrl: '' })}
            />
          )}
        </div>
      </div>
    </StudioFieldset>
  );
}
