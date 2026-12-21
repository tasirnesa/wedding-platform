import { detectImage } from '../../../../src/common/utils/image-type';

const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46]);
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d]);
const WEBP = Buffer.concat([
  Buffer.from('RIFF'),
  Buffer.from([0x10, 0x00, 0x00, 0x00]),
  Buffer.from('WEBP'),
  Buffer.from('VP8 '),
]);

function riff(kind: string): Buffer {
  return Buffer.concat([
    Buffer.from('RIFF'),
    Buffer.from([0x10, 0x00, 0x00, 0x00]),
    Buffer.from(kind),
  ]);
}

describe('detectImage', () => {
  it('recognises a JPEG, a PNG and a WebP by their first bytes', () => {
    expect(detectImage(JPEG)?.kind).toBe('jpeg');
    expect(detectImage(PNG)?.kind).toBe('png');
    expect(detectImage(WEBP)?.kind).toBe('webp');
  });

  it('gives each kind the type and file name it is saved and served with', () => {
    expect(detectImage(JPEG)).toEqual({
      kind: 'jpeg',
      contentType: 'image/jpeg',
      extension: 'jpg',
    });
    expect(detectImage(PNG)).toEqual({
      kind: 'png',
      contentType: 'image/png',
      extension: 'png',
    });
    expect(detectImage(WEBP)).toEqual({
      kind: 'webp',
      contentType: 'image/webp',
      extension: 'webp',
    });
  });

  it('returns null for anything that is not one of the three', () => {
    const gif = Buffer.from('GIF89a');
    const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg">');
    expect(detectImage(gif)).toBeNull();
    expect(detectImage(svg)).toBeNull();
    expect(detectImage(Buffer.from('plain text'))).toBeNull();
    expect(detectImage(Buffer.alloc(0))).toBeNull();
  });

  it('is not satisfied by a signature that is cut short or in the wrong place', () => {
    expect(detectImage(PNG.subarray(0, 7))).toBeNull();
    expect(detectImage(JPEG.subarray(1))).toBeNull();
    expect(detectImage(Buffer.concat([Buffer.from(' '), JPEG]))).toBeNull();
  });

  it('tells a WebP from other files that also start with RIFF', () => {
    expect(detectImage(riff('WEBP'))?.kind).toBe('webp');
    expect(detectImage(riff('WAVE'))).toBeNull();
    expect(detectImage(riff('AVI '))).toBeNull();
  });
});
