export type ImageKind = 'jpeg' | 'png' | 'webp';

export interface ImageType {
  kind: ImageKind;
  contentType: string;
  extension: string;
}

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

const TYPES: Record<ImageKind, Omit<ImageType, 'kind'>> = {
  jpeg: { contentType: 'image/jpeg', extension: 'jpg' },
  png: { contentType: 'image/png', extension: 'png' },
  webp: { contentType: 'image/webp', extension: 'webp' },
};

/**
 * Tells which kind of image a file is from its first bytes, or null when it is none of them.
 * The type a sender claims for a file is never trusted: it can be wrong, or chosen to smuggle
 * something else past a check. SVG is left out on purpose, because it can contain scripts.
 */
export function detectImage(data: Buffer): ImageType | null {
  const isJpeg = data.length >= 3 && data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff;
  if (isJpeg) {
    return { kind: 'jpeg', ...TYPES.jpeg };
  }
  if (data.subarray(0, 8).equals(PNG_SIGNATURE)) {
    return { kind: 'png', ...TYPES.png };
  }
  const isWebp =
    data.length >= 12 &&
    data.toString('ascii', 0, 4) === 'RIFF' &&
    data.toString('ascii', 8, 12) === 'WEBP';
  if (isWebp) {
    return { kind: 'webp', ...TYPES.webp };
  }
  return null;
}
