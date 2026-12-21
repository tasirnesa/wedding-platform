export interface AudioType {
  contentType: string;
  extension: string;
}

/**
 * Inspects file header bytes to verify supported ceremony audio formats
 * (MP3, WAV, OGG, M4A/MP4, WebM).
 */
export function detectAudio(buffer: Buffer): AudioType | null {
  if (buffer.length < 4) {
    return null;
  }

  // ID3 tag header (MP3) or raw MPEG frame sync (0xFF followed by 0xE0..0xFF)
  if (
    (buffer[0] === 0x49 && buffer[1] === 0x44 && buffer[2] === 0x33) ||
    (buffer[0] === 0xff && (buffer[1]! & 0xe0) === 0xe0)
  ) {
    return { contentType: 'audio/mpeg', extension: 'mp3' };
  }

  // RIFF....WAVE
  if (
    buffer.length >= 12 &&
    buffer[0] === 0x52 &&
    buffer[1] === 0x49 &&
    buffer[2] === 0x46 &&
    buffer[3] === 0x46 &&
    buffer[8] === 0x57 &&
    buffer[9] === 0x41 &&
    buffer[10] === 0x56 &&
    buffer[11] === 0x45
  ) {
    return { contentType: 'audio/wav', extension: 'wav' };
  }

  // OggS
  if (buffer[0] === 0x4f && buffer[1] === 0x67 && buffer[2] === 0x67 && buffer[3] === 0x53) {
    return { contentType: 'audio/ogg', extension: 'ogg' };
  }

  // MP4 / M4A container: ....ftyp
  if (
    buffer.length >= 8 &&
    buffer[4] === 0x66 &&
    buffer[5] === 0x74 &&
    buffer[6] === 0x79 &&
    buffer[7] === 0x70
  ) {
    return { contentType: 'audio/mp4', extension: 'm4a' };
  }

  // WebM / EBML
  if (buffer[0] === 0x1a && buffer[1] === 0x45 && buffer[2] === 0xdf && buffer[3] === 0xa3) {
    return { contentType: 'audio/webm', extension: 'webm' };
  }

  return null;
}
