import { detectAudio, type AudioType } from '../../common/utils/audio-type';
import { detectImage, type ImageType } from '../../common/utils/image-type';

/** The parts of an uploaded file this module relies on. */
export interface UploadedFile {
  buffer: Buffer;
  /** The name the file had on the couple's device. It is shown, never used for storage. */
  originalname?: string;
}

/** An uploaded photo that passed the checks, ready to be stored. */
export interface AcceptedPhoto extends ImageType {
  data: Buffer;
  /** The name the file had on the couple's device, cleaned up for display. */
  fileName: string;
}

/** An uploaded audio track that passed the checks, ready to be stored. */
export interface AcceptedAudio extends AudioType {
  data: Buffer;
  fileName: string;
}

export type PhotoCheck =
  { accepted: true; photo: AcceptedPhoto } | { accepted: false; reason: string };

export type AudioCheck =
  { accepted: true; audio: AcceptedAudio } | { accepted: false; reason: string };

/** The longest name the design_assets.file_name column holds. */
const MAX_FILE_NAME_LENGTH = 255;

/** The name given to a file that arrived without a usable one. */
const FALLBACK_FILE_NAME = 'photo';

/**
 * Decides whether an uploaded file may be the couple's photo, by what the file contains.
 * Its size is limited before it gets here, while it is being received.
 */
export function checkCouplePhoto(file: UploadedFile): PhotoCheck {
  const type = detectImage(file.buffer);
  if (!type) {
    return { accepted: false, reason: 'The photo must be a JPEG, PNG or WebP image' };
  }
  return {
    accepted: true,
    photo: { ...type, data: file.buffer, fileName: displayName(file.originalname) },
  };
}

/** Decides whether an uploaded file is a supported ceremony audio track (MP3, WAV, OGG, M4A, WebM). */
export function checkCeremonyAudio(file: UploadedFile): AudioCheck {
  const type = detectAudio(file.buffer);
  if (!type) {
    return {
      accepted: false,
      reason: 'The music file must be an MP3, WAV, OGG, M4A, or WebM audio track',
    };
  }
  return {
    accepted: true,
    audio: {
      ...type,
      data: file.buffer,
      fileName: displayName(file.originalname, 'ceremony-music'),
    },
  };
}

/**
 * Keeps only what is safe to show of the name the file arrived with. Browsers send a plain name,
 * but a crafted request can send a path or control characters.
 */
function displayName(
  originalName: string | undefined,
  fallback: string = FALLBACK_FILE_NAME,
): string {
  const lastPart = (originalName ?? '').split(/[\\/]/).pop() ?? '';
  const cleaned = lastPart
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .trim()
    .slice(0, MAX_FILE_NAME_LENGTH);
  return cleaned || fallback;
}
