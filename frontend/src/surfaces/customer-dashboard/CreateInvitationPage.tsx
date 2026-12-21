import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  CEREMONY_MUSIC_PRESETS,
  COUPLE_PHOTO_LIMITS,
  findMusicPreset,
  googleMapsCoordinatesUrl,
  googleMapsEmbedUrl,
  presetLabel,
  googleMapsSearchUrl,
  isGoogleMapsUrl,
  PLATFORM_DEFAULTS,
  resolveInvitationPalette,
  type CeremonyInvitation,
  type SupportedLocale,
} from '@wedora/shared';
import { InvitationCard } from '../../components/InvitationCard';
import { SiteHeader } from '../../components/SiteHeader';
import { Field } from '../../components/ui/Field';
import { useLocale } from '../../i18n/locale';
import { ApiError } from '../../lib/api/client';
import {
  createInvitation,
  editInvitationPath,
  getInvitation,
  invitationPath,
  listInvitations,
  updateInvitation,
  uploadCeremonyAudio,
} from '../../lib/api/ceremony-invitations';
import { startPresetCeremonyMusic, type PresetPlayerHandle } from '../../lib/ceremony-audio';
import { formatCeremonyDate, formatCeremonyTime } from '../../lib/date-time';
import {
  emptyForm,
  errorsFromApi,
  formFromInvitation,
  type FormValues,
  type SiteFormValues,
  validate,
  validatePhoto,
} from './create-invitation-form';
import { InvitationColorPicker } from './InvitationColorPicker';
import { CommunityFieldset } from './studio/CommunityFieldset';
import { DetailsFieldset } from './studio/DetailsFieldset';
import { DesignFieldset } from './studio/DesignFieldset';
import { PhotosFieldset } from './studio/PhotosFieldset';
import { EventsFieldset, StoryFieldset } from './studio/StoryAndEventsFieldsets';
import { StudioJumpNav, StudioPreview, type StudioSectionLink } from './studio/StudioPreview';
import './CreateInvitationPage.css';

/** What the file picker offers, written the way the `accept` attribute reads it. */
const PHOTO_ACCEPT = COUPLE_PHOTO_LIMITS.CONTENT_TYPES.join(',');
const FALLBACK_PREVIEW_ISO = '2027-01-09T07:00:00.000Z';

function previewStartsAt(date: string, time: string): string {
  const candidate = new Date(`${date || '2027-01-09'}T${time || '10:00'}:00+03:00`);
  return Number.isNaN(candidate.getTime()) ? FALLBACK_PREVIEW_ISO : candidate.toISOString();
}

type ListState =
  | { status: 'loading' }
  | { status: 'loaded'; invitations: CeremonyInvitation[] }
  | { status: 'failed' };

type EditLoadState = 'ready' | 'loading' | 'not-found' | 'failed';

export function CreateInvitationPage() {
  const { organizationSlug, weddingSlug } = useParams();
  const editKey = organizationSlug && weddingSlug ? `${organizationSlug}/${weddingSlug}` : 'create';

  return (
    <InvitationStudio key={editKey} organizationSlug={organizationSlug} weddingSlug={weddingSlug} />
  );
}

interface StudioProps {
  organizationSlug?: string;
  weddingSlug?: string;
}

function InvitationStudio({ organizationSlug, weddingSlug }: StudioProps) {
  const isEdit = Boolean(organizationSlug && weddingSlug);
  const { locale, t } = useLocale();
  const [editState, setEditState] = useState<EditLoadState>(isEdit ? 'loading' : 'ready');
  const [form, setForm] = useState<FormValues>(() => emptyForm(locale));
  const [debouncedVenue, setDebouncedVenue] = useState({ name: '', address: '' });
  const [existingPhotoUrl, setExistingPhotoUrl] = useState<string | null>(null);
  const [removePhoto, setRemovePhoto] = useState(false);
  const [existingHasMusic, setExistingHasMusic] = useState(false);
  const [editTimeZone, setEditTimeZone] = useState<string>(PLATFORM_DEFAULTS.TIMEZONE);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitFailed, setSubmitFailed] = useState(false);
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);
  const [saved, setSaved] = useState<CeremonyInvitation | null>(null);
  const [copied, setCopied] = useState(false);
  const [list, setList] = useState<ListState>({ status: 'loading' });
  const [photo, setPhoto] = useState<File>();
  const [photoPreviewUrl, setPhotoPreviewUrl] = useState<string | null>(null);
  const [uploadingMusic, setUploadingMusic] = useState(false);
  const [musicUploadError, setMusicUploadError] = useState<string | null>(null);
  const [musicUploadOk, setMusicUploadOk] = useState(false);
  const [previewingPreset, setPreviewingPreset] = useState(false);
  const musicPreviewRef = useRef<PresetPlayerHandle | null>(null);
  const photoPreviewRef = useRef<string | null>(null);
  const resultHeading = useRef<HTMLHeadingElement>(null);
  const photoInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    return () => {
      if (photoPreviewRef.current && typeof URL.revokeObjectURL === 'function') {
        URL.revokeObjectURL(photoPreviewRef.current);
      }
      musicPreviewRef.current?.stop();
    };
  }, []);

  // Wait briefly after the couple stops typing the venue before reloading the Google Map iframe.
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedVenue({
        name: form.venueName.trim(),
        address: (form.venueAddress ?? '').trim(),
      });
    }, 350);
    return () => clearTimeout(timer);
  }, [form.venueName, form.venueAddress]);

  useEffect(() => {
    if (!organizationSlug || !weddingSlug) {
      return;
    }
    let cancelled = false;
    getInvitation(organizationSlug, weddingSlug).then(
      (invitation) => {
        if (cancelled) {
          return;
        }
        setForm(formFromInvitation(invitation));
        setDebouncedVenue({
          name: invitation.ceremony.venueName,
          address: invitation.ceremony.venueAddress ?? '',
        });
        setExistingPhotoUrl(invitation.photoUrl);
        setRemovePhoto(false);
        setExistingHasMusic(Boolean(invitation.music));
        setEditTimeZone(invitation.timeZone);
        setEditState('ready');
      },
      (error: unknown) => {
        if (cancelled) {
          return;
        }
        setEditState(error instanceof ApiError && error.status === 404 ? 'not-found' : 'failed');
      },
    );
    return () => {
      cancelled = true;
    };
  }, [organizationSlug, weddingSlug]);

  useEffect(() => {
    let cancelled = false;
    listInvitations().then(
      (invitations) => {
        if (!cancelled) {
          setList({ status: 'loaded', invitations });
        }
      },
      () => {
        if (!cancelled) {
          setList({ status: 'failed' });
        }
      },
    );
    return () => {
      cancelled = true;
    };
  }, []);

  // Move the reader's attention to the created invitation as soon as it is saved.
  useEffect(() => {
    if (saved) {
      resultHeading.current?.focus();
    }
  }, [saved]);

  /**
   * Forgets the message under a field, because the reader has changed it. A group of fields can
   * be named as well, such as `events` or `site.contacts`, and every message under it goes.
   */
  function clearError(name: string) {
    const prefix = `${name}.`;
    setFieldErrors((current) => {
      if (!current[name] && !Object.keys(current).some((key) => key.startsWith(prefix))) {
        return current;
      }
      const next: Record<string, string> = {};
      for (const [key, message] of Object.entries(current)) {
        if (key !== name && !key.startsWith(prefix)) {
          next[key] = message;
        }
      }
      return next;
    });
  }

  /** Changes the rest of the invitation site, and forgets the messages under the parts that changed. */
  function updateSite(change: (site: SiteFormValues) => SiteFormValues) {
    const changed = change(form.site);
    for (const key of Object.keys(changed) as (keyof SiteFormValues)[]) {
      if (form.site[key] !== changed[key]) {
        clearError(`site.${key}`);
      }
    }
    setForm((current) => ({ ...current, site: change(current.site) }));
  }

  function update<K extends keyof FormValues>(name: K, value: FormValues[K]) {
    setForm((current) => ({ ...current, [name]: value }));
    clearError(name);
    if (name === 'venueMapsUrl') {
      setLocationError(null);
    }
  }

  function useCurrentLocation() {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setLocationError(t.create.locationUnavailable);
      return;
    }
    setLocating(true);
    setLocationError(null);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLocating(false);
        update(
          'venueMapsUrl',
          googleMapsCoordinatesUrl(position.coords.latitude, position.coords.longitude),
        );
      },
      () => {
        setLocating(false);
        setLocationError(t.create.locationUnavailable);
      },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  }

  function updatePhotoPreview(file: File | undefined) {
    if (photoPreviewRef.current && typeof URL.revokeObjectURL === 'function') {
      URL.revokeObjectURL(photoPreviewRef.current);
      photoPreviewRef.current = null;
    }
    if (file && typeof URL.createObjectURL === 'function') {
      const url = URL.createObjectURL(file);
      photoPreviewRef.current = url;
      setPhotoPreviewUrl(url);
    } else {
      setPhotoPreviewUrl(null);
    }
  }

  function choosePhoto(file: File | undefined) {
    setPhoto(file);
    if (file) {
      setRemovePhoto(false);
    }
    updatePhotoPreview(file);
    clearError('photo');
  }

  function stopPresetPreview() {
    musicPreviewRef.current?.stop();
    musicPreviewRef.current = null;
    setPreviewingPreset(false);
  }

  function togglePresetPreview() {
    if (previewingPreset) {
      stopPresetPreview();
      return;
    }
    if (form.musicPreset && form.musicPreset !== 'none' && form.musicPreset !== 'custom') {
      musicPreviewRef.current?.stop();
      musicPreviewRef.current = startPresetCeremonyMusic(form.musicPreset);
      setPreviewingPreset(true);
    }
  }

  async function chooseMusicFile(file: File | undefined) {
    if (!file) return;
    setUploadingMusic(true);
    setMusicUploadError(null);
    setMusicUploadOk(false);
    try {
      const uploaded = await uploadCeremonyAudio(file);
      setForm((current) => ({
        ...current,
        musicPreset: 'custom',
        musicUrl: uploaded.url,
        musicTitle: current.musicTitle?.trim() ? current.musicTitle : uploaded.title,
      }));
      setMusicUploadOk(true);
      clearError('musicUrl');
    } catch {
      setMusicUploadError(t.create.musicUploadFailed);
    } finally {
      setUploadingMusic(false);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const photoMessage = validatePhoto(photo, t);
    const validation = validate(form, t);
    if (!validation.ok || photoMessage) {
      setFieldErrors({
        ...(validation.ok ? {} : validation.errors),
        ...(photoMessage && { photo: photoMessage }),
      });
      return;
    }

    setSubmitting(true);
    setSubmitFailed(false);
    try {
      const wantsNoMusic = form.musicPreset === 'none' || (!form.musicPreset && !form.musicUrl);
      const payload = isEdit
        ? {
            ...validation.values,
            timeZone: editTimeZone,
            removePhoto: removePhoto && !photo ? true : undefined,
            ...(existingHasMusic && wantsNoMusic ? { musicPreset: 'none', removeMusic: true } : {}),
          }
        : validation.values;

      const invitation =
        isEdit && organizationSlug && weddingSlug
          ? await updateInvitation(organizationSlug, weddingSlug, payload, photo)
          : await createInvitation(validation.values, photo);

      setSaved(invitation);
      setCopied(false);
      setFieldErrors({});
      setPhoto(undefined);
      updatePhotoPreview(undefined);
      setMusicUploadOk(false);
      setMusicUploadError(null);
      if (photoInput.current) {
        photoInput.current.value = '';
      }

      if (isEdit) {
        setForm(formFromInvitation(invitation));
        setExistingPhotoUrl(invitation.photoUrl);
        setRemovePhoto(false);
        setExistingHasMusic(Boolean(invitation.music));
        setList((current) =>
          current.status === 'loaded'
            ? {
                status: 'loaded',
                invitations: current.invitations.map((item) =>
                  item.id === invitation.id ? invitation : item,
                ),
              }
            : current,
        );
      } else {
        setForm(emptyForm(form.language));
        setDebouncedVenue({ name: '', address: '' });
        setList((current) =>
          current.status === 'loaded'
            ? { status: 'loaded', invitations: [invitation, ...current.invitations] }
            : current,
        );
      }
    } catch (error) {
      setFieldErrors(errorsFromApi(error, t));
      setSubmitFailed(true);
    } finally {
      setSubmitting(false);
    }
  }

  async function copyLink() {
    if (!saved) {
      return;
    }
    try {
      await navigator.clipboard.writeText(`${window.location.origin}${invitationPath(saved)}`);
      setCopied(true);
    } catch {
      // Clipboard access can be refused. The link stays on screen so it can be copied by hand.
    }
  }

  const activePhotoUrl = photoPreviewUrl ?? (removePhoto ? null : existingPhotoUrl);
  const activeTimeZone = isEdit ? editTimeZone : PLATFORM_DEFAULTS.TIMEZONE;
  const trimmedMapsUrl = (form.venueMapsUrl ?? '').trim();
  const validMapsUrl = trimmedMapsUrl && isGoogleMapsUrl(trimmedMapsUrl) ? trimmedMapsUrl : null;
  const shouldEmbedPreviewMap = Boolean(debouncedVenue.name || validMapsUrl);
  const mapPreviewUrl = shouldEmbedPreviewMap
    ? googleMapsEmbedUrl({
        mapsUrl: validMapsUrl,
        venueName: debouncedVenue.name,
        venueAddress: debouncedVenue.address,
      })
    : null;
  // The groups below the ceremony's own details, for the list that leads to them.
  const sections: StudioSectionLink[] = [
    { id: 'studio-family', title: t.create.siteSectionFamily },
    { id: 'studio-events', title: t.create.siteSectionEvents },
    { id: 'studio-photos', title: t.create.siteSectionPhotos },
    { id: 'studio-details', title: t.create.siteSectionDetails },
    { id: 'studio-community', title: t.create.siteSectionMore },
    { id: 'studio-design', title: t.create.designSection },
  ];

  return (
    <div className="page page--studio">
      <SiteHeader />
      <main className="create">
        {editState !== 'ready' ? (
          <section
            className="card create__status"
            role={editState === 'loading' ? 'status' : undefined}
          >
            {editState === 'loading' && <p>{t.create.loadingEdit}</p>}
            {editState === 'not-found' && (
              <>
                <p>{t.create.editNotFound}</p>
                <Link to="/create" className="button">
                  {t.create.cancelEdit}
                </Link>
              </>
            )}
            {editState === 'failed' && (
              <>
                <p>{t.invitation.loadFailed}</p>
                <Link to="/create" className="button">
                  {t.create.cancelEdit}
                </Link>
              </>
            )}
          </section>
        ) : (
          <div className="create__studio">
            <form
              className="create__form"
              // Named so that it is told apart from the invitation's own forms in the preview.
              aria-label={isEdit ? t.create.editTitle : t.create.title}
              noValidate
              onSubmit={handleSubmit}
            >
              <div className="card create__form-card">
                <div className="create__header">
                  <h1 className="create__title">{isEdit ? t.create.editTitle : t.create.title}</h1>
                  <p className="create__subtitle">
                    {isEdit ? t.create.editSubtitle : t.create.subtitle}
                  </p>
                </div>

                <Field id="language" label={t.create.language}>
                  <select
                    id="language"
                    name="language"
                    value={form.language}
                    onChange={(event) => update('language', event.target.value as SupportedLocale)}
                  >
                    <option value="en">{t.create.languageEnglish}</option>
                    <option value="am" lang="am">
                      {t.create.languageAmharic}
                    </option>
                    <option value="om" lang="om">
                      {t.create.languageAfaanOromoo}
                    </option>
                  </select>
                </Field>
                <Field id="groomName" label={t.create.groomName} error={fieldErrors.groomName}>
                  <input
                    id="groomName"
                    name="groomName"
                    value={form.groomName}
                    maxLength={150}
                    autoComplete="off"
                    onChange={(event) => update('groomName', event.target.value)}
                  />
                </Field>
                <Field id="brideName" label={t.create.brideName} error={fieldErrors.brideName}>
                  <input
                    id="brideName"
                    name="brideName"
                    value={form.brideName}
                    maxLength={150}
                    autoComplete="off"
                    onChange={(event) => update('brideName', event.target.value)}
                  />
                </Field>
                <div className="create__row">
                  <Field
                    id="ceremonyDate"
                    label={t.create.ceremonyDate}
                    error={fieldErrors.ceremonyDate}
                  >
                    <input
                      id="ceremonyDate"
                      name="ceremonyDate"
                      type="date"
                      value={form.ceremonyDate}
                      onChange={(event) => update('ceremonyDate', event.target.value)}
                    />
                  </Field>
                  <Field
                    id="ceremonyTime"
                    label={t.create.ceremonyTime}
                    error={fieldErrors.ceremonyTime}
                  >
                    <input
                      id="ceremonyTime"
                      name="ceremonyTime"
                      type="time"
                      value={form.ceremonyTime}
                      onChange={(event) => update('ceremonyTime', event.target.value)}
                    />
                  </Field>
                </div>
                <Field id="venueName" label={t.create.venueName} error={fieldErrors.venueName}>
                  <input
                    id="venueName"
                    name="venueName"
                    value={form.venueName}
                    maxLength={200}
                    onChange={(event) => update('venueName', event.target.value)}
                  />
                </Field>
                <Field
                  id="venueAddress"
                  label={t.create.venueAddress}
                  help={t.create.venueAutoMap}
                  error={fieldErrors.venueAddress}
                >
                  <input
                    id="venueAddress"
                    name="venueAddress"
                    value={form.venueAddress}
                    maxLength={500}
                    onChange={(event) => update('venueAddress', event.target.value)}
                  />
                </Field>

                {mapPreviewUrl && (
                  <div className="create__map-auto">
                    <iframe
                      className="create__map-preview"
                      title={t.create.mapPreview}
                      src={mapPreviewUrl}
                      loading="lazy"
                      referrerPolicy="no-referrer-when-downgrade"
                    />
                  </div>
                )}

                <details
                  className="create__map-optional"
                  open={Boolean(fieldErrors.venueMapsUrl || trimmedMapsUrl)}
                >
                  <summary className="create__map-summary">{t.create.adjustMapPin}</summary>
                  <div className="create__map-optional-body">
                    <Field
                      id="venueMapsUrl"
                      label={t.create.venueMapsUrl}
                      help={t.create.venueMapsUrlHelp}
                      error={fieldErrors.venueMapsUrl}
                    >
                      <input
                        id="venueMapsUrl"
                        name="venueMapsUrl"
                        type="url"
                        placeholder="https://maps.google.com/..."
                        value={form.venueMapsUrl}
                        maxLength={1000}
                        onChange={(event) => update('venueMapsUrl', event.target.value)}
                      />
                    </Field>
                    <div className="create__map-actions">
                      <a
                        className="link-button"
                        href={googleMapsSearchUrl(form.venueName, form.venueAddress ?? '')}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        {t.create.findOnMaps}
                      </a>
                      <button
                        type="button"
                        className="link-button"
                        onClick={useCurrentLocation}
                        disabled={locating}
                      >
                        {locating ? t.create.locating : t.create.useCurrentLocation}
                      </button>
                    </div>
                    {locationError && (
                      <p className="create__map-error" role="status">
                        {locationError}
                      </p>
                    )}
                  </div>
                </details>

                <Field id="message" label={t.create.message} error={fieldErrors.message}>
                  <textarea
                    id="message"
                    name="message"
                    rows={3}
                    value={form.message}
                    maxLength={1000}
                    onChange={(event) => update('message', event.target.value)}
                  />
                </Field>
                <Field
                  id="photo"
                  label={t.create.photo}
                  help={existingPhotoUrl && !photo ? t.create.photoKept : t.create.photoHelp}
                  error={fieldErrors.photo}
                >
                  <input
                    ref={photoInput}
                    id="photo"
                    name="photo"
                    type="file"
                    accept={PHOTO_ACCEPT}
                    onChange={(event) => choosePhoto(event.target.files?.[0])}
                  />
                </Field>
                {isEdit && existingPhotoUrl && !photo && (
                  <label className="create__remove-photo">
                    <input
                      type="checkbox"
                      checked={removePhoto}
                      onChange={(event) => setRemovePhoto(event.target.checked)}
                    />
                    <span>{t.create.removePhoto}</span>
                  </label>
                )}

                <div className="create__music-box">
                  <p className="create__music-heading">{t.create.musicSection}</p>
                  <p className="create__music-help">{t.create.musicHelp}</p>

                  <Field id="musicPreset" label={t.create.musicPreset}>
                    <select
                      id="musicPreset"
                      name="musicPreset"
                      value={form.musicPreset ?? 'none'}
                      onChange={(event) => {
                        stopPresetPreview();
                        const chosen = event.target.value;
                        const matched = findMusicPreset(chosen);
                        setForm((current) => ({
                          ...current,
                          musicPreset: chosen,
                          musicTitle:
                            chosen === 'none'
                              ? ''
                              : chosen === 'custom'
                                ? current.musicTitle
                                : matched
                                  ? presetLabel(matched, locale)
                                  : '',
                          musicUrl: chosen === 'custom' ? current.musicUrl : '',
                        }));
                        setMusicUploadOk(false);
                        setMusicUploadError(null);
                      }}
                    >
                      <option value="none">{t.create.musicNone}</option>
                      {CEREMONY_MUSIC_PRESETS.map((preset) => (
                        <option key={preset.id} value={preset.id}>
                          {presetLabel(preset, locale)}
                        </option>
                      ))}
                      <option value="custom">{t.create.musicCustom}</option>
                    </select>
                  </Field>

                  {(form.musicPreset ?? 'none') !== 'none' ? (
                    <>
                      <Field id="musicTitle" label={t.create.musicTitle}>
                        <input
                          id="musicTitle"
                          name="musicTitle"
                          type="text"
                          maxLength={150}
                          value={form.musicTitle ?? ''}
                          onChange={(event) => update('musicTitle', event.target.value)}
                        />
                      </Field>

                      {form.musicPreset === 'custom' ? (
                        <>
                          <Field
                            id="musicFile"
                            label={t.create.musicUpload}
                            error={musicUploadError ?? undefined}
                          >
                            <input
                              id="musicFile"
                              name="musicFile"
                              type="file"
                              accept="audio/*"
                              disabled={uploadingMusic}
                              onChange={(event) => void chooseMusicFile(event.target.files?.[0])}
                            />
                          </Field>
                          {uploadingMusic ? (
                            <p className="create__music-help">{t.create.musicUploading}</p>
                          ) : null}
                          {musicUploadOk ? (
                            <p className="create__music-help">{t.create.musicUploadedOk}</p>
                          ) : null}
                          <Field
                            id="musicUrl"
                            label={t.create.musicUrl}
                            error={fieldErrors.musicUrl}
                          >
                            <input
                              id="musicUrl"
                              name="musicUrl"
                              type="text"
                              maxLength={1000}
                              value={form.musicUrl ?? ''}
                              onChange={(event) => update('musicUrl', event.target.value)}
                              placeholder="https://example.com/wedding-song.mp3"
                            />
                          </Field>
                          {form.musicUrl ? (
                            <audio className="create__music-audio" controls src={form.musicUrl} />
                          ) : null}
                        </>
                      ) : (
                        <button type="button" className="link-button" onClick={togglePresetPreview}>
                          {previewingPreset ? t.invitation.musicPause : t.create.musicPreview}
                        </button>
                      )}
                    </>
                  ) : null}
                </div>

                <StudioJumpNav sections={sections} label={t.create.jumpTo} />

                <StoryFieldset site={form.site} onChange={updateSite} errors={fieldErrors} t={t} />
                <EventsFieldset
                  events={form.events}
                  onChange={(events) => update('events', events)}
                  language={form.language}
                  ceremonyDate={form.ceremonyDate}
                  errors={fieldErrors}
                  t={t}
                />
                <PhotosFieldset
                  site={form.site}
                  onChange={updateSite}
                  gallery={form.gallery}
                  onGallery={(gallery) => update('gallery', gallery)}
                  errors={fieldErrors}
                  t={t}
                />
                <DetailsFieldset
                  site={form.site}
                  onChange={updateSite}
                  errors={fieldErrors}
                  t={t}
                />
                <CommunityFieldset
                  site={form.site}
                  onChange={updateSite}
                  errors={fieldErrors}
                  t={t}
                />
                <DesignFieldset site={form.site} onChange={updateSite} errors={fieldErrors} t={t} />
                <InvitationColorPicker
                  value={form.colors}
                  error={fieldErrors.colors}
                  onChange={(nextColors) => update('colors', nextColors)}
                />

                {submitFailed && (
                  <p className="create__failure" role="alert">
                    {isEdit ? t.create.updateFailed : t.create.createFailed}
                  </p>
                )}
                <div className="create__actions">
                  <button type="submit" className="button" disabled={submitting}>
                    {isEdit ? t.create.saveChanges : t.create.submit}
                  </button>
                  {isEdit && (
                    <Link to="/create" className="link-button">
                      {t.create.cancelEdit}
                    </Link>
                  )}
                </div>
              </div>
            </form>

            {/* Beside the form, not inside it: the invitation has forms of its own. */}
            <aside className="create__studio-panel">
              <div className="card create__preview-card">
                <p className="create__preview-label">{t.create.preview}</p>
                <StudioPreview
                  form={form}
                  photoUrl={activePhotoUrl}
                  startsAt={previewStartsAt(form.ceremonyDate, form.ceremonyTime)}
                  timeZone={activeTimeZone}
                  t={t}
                />
              </div>
            </aside>
          </div>
        )}

        {saved && (
          <section className="card card--success">
            <div className="create__created-layout">
              <div className="create__created-info">
                <h2 ref={resultHeading} className="create__result-title" tabIndex={-1}>
                  {isEdit ? t.create.updated : t.create.created}
                </h2>
                <p className="create__result-help">{t.create.createdHelp}</p>
                <div className="create__link">
                  <input
                    className="create__link-text"
                    readOnly
                    aria-label={t.create.copyLink}
                    value={`${window.location.origin}${invitationPath(saved)}`}
                    onFocus={(event) => event.currentTarget.select()}
                  />
                  <button type="button" className="button" onClick={copyLink}>
                    {copied ? t.create.copied : t.create.copyLink}
                  </button>
                </div>
                <div className="create__result-links">
                  <Link className="link-button" to={invitationPath(saved)}>
                    {t.create.openInvitation}
                  </Link>
                  <Link
                    className="link-button"
                    to={`/guests/${encodeURIComponent(saved.organizationSlug)}/${encodeURIComponent(saved.slug)}`}
                  >
                    Manage guests &amp; QR codes
                  </Link>
                  {!isEdit && (
                    <Link className="link-button" to={editInvitationPath(saved)}>
                      {t.create.editInvitation}
                    </Link>
                  )}
                  <Link className="link-button" to="/dashboard">
                    {t.create.openDashboard}
                  </Link>
                </div>
              </div>
              <div
                className="create__created-preview"
                style={{ background: resolveInvitationPalette(saved.colors).pageBackground }}
              >
                <InvitationCard
                  title={saved.title}
                  groomName={saved.groomName}
                  brideName={saved.brideName}
                  photoUrl={saved.photoUrl}
                  message={saved.message}
                  language={saved.language}
                  timeZone={saved.timeZone}
                  startsAt={saved.ceremony.startsAt}
                  venueName={saved.ceremony.venueName}
                  venueAddress={saved.ceremony.venueAddress}
                  mapsUrl={saved.ceremony.mapsUrl}
                  latitude={saved.ceremony.latitude}
                  longitude={saved.ceremony.longitude}
                  colors={saved.colors}
                  headingLevel={2}
                />
              </div>
            </div>
          </section>
        )}

        <section className="create__list" aria-labelledby="create-invitations-title">
          <div className="create__list-head">
            <h2 id="create-invitations-title" className="create__list-title">
              {t.create.yourInvitations}
            </h2>
            <Link className="link-button" to="/dashboard">
              {t.create.openDashboard}
            </Link>
          </div>
          {list.status === 'failed' && (
            <p className="create__list-note" role="alert">
              {t.create.listFailed}
            </p>
          )}
          {list.status === 'loaded' && list.invitations.length === 0 && (
            <p className="create__list-note">{t.create.yourInvitationsEmpty}</p>
          )}
          {list.status === 'loaded' && list.invitations.length > 0 && (
            <ul className="create__items">
              {list.invitations.map((invitation) => (
                <li key={invitation.id} className="create__item">
                  <div className="create__item-title-group">
                    <span
                      className="create__item-swatch"
                      aria-hidden="true"
                      style={{
                        backgroundColor: invitation.colors.cardColor,
                        borderColor: invitation.colors.accentColor,
                      }}
                    />
                    <Link to={invitationPath(invitation)}>{invitation.title}</Link>
                  </div>
                  <div className="create__item-meta">
                    <span className="create__item-when">
                      {formatCeremonyDate(
                        invitation.ceremony.startsAt,
                        invitation.timeZone,
                        locale,
                      )}
                      {' · '}
                      {formatCeremonyTime(
                        invitation.ceremony.startsAt,
                        invitation.timeZone,
                        locale,
                      )}
                    </span>
                    <Link className="link-button" to={editInvitationPath(invitation)}>
                      {t.create.edit}
                    </Link>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
    </div>
  );
}
