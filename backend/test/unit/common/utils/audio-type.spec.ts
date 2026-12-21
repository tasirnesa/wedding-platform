import { detectAudio } from '../../../../src/common/utils/audio-type';

describe('detectAudio', () => {
  it('recognizes MP3 ID3 and MPEG frame sync headers', () => {
    expect(detectAudio(Buffer.from([0x49, 0x44, 0x33, 0x03]))).toEqual({
      contentType: 'audio/mpeg',
      extension: 'mp3',
    });
    expect(detectAudio(Buffer.from([0xff, 0xfb, 0x90, 0x64]))).toEqual({
      contentType: 'audio/mpeg',
      extension: 'mp3',
    });
  });

  it('recognizes WAV, OGG, M4A, and WebM headers', () => {
    expect(detectAudio(Buffer.from('RIFF\x00\x00\x00\x00WAVE'))).toEqual({
      contentType: 'audio/wav',
      extension: 'wav',
    });
    expect(detectAudio(Buffer.from('OggS\x00\x02'))).toEqual({
      contentType: 'audio/ogg',
      extension: 'ogg',
    });
    expect(detectAudio(Buffer.from('\x00\x00\x00\x18ftypM4A '))).toEqual({
      contentType: 'audio/mp4',
      extension: 'm4a',
    });
    expect(detectAudio(Buffer.from([0x1a, 0x45, 0xdf, 0xa3, 0x01]))).toEqual({
      contentType: 'audio/webm',
      extension: 'webm',
    });
  });

  it('returns null for unsupported bytes or empty buffers', () => {
    expect(detectAudio(Buffer.from('not-audio-bytes'))).toBeNull();
    expect(detectAudio(Buffer.from([0x49, 0x44]))).toBeNull();
  });
});
