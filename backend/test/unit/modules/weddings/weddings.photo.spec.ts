import { checkCouplePhoto } from '../../../../src/modules/weddings/weddings.photo';

const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46]);
const NOT_AN_IMAGE = 'The photo must be a JPEG, PNG or WebP image';

/** The accepted photo, or a failure that names the reason it was refused. */
function accept(originalname: string | undefined) {
  const check = checkCouplePhoto({ buffer: JPEG, originalname });
  if (!check.accepted) {
    throw new Error(`A JPEG was refused: ${check.reason}`);
  }
  return check.photo;
}

describe('checkCouplePhoto', () => {
  it('accepts a photo and keeps the name it arrived with', () => {
    expect(checkCouplePhoto({ buffer: JPEG, originalname: 'wedding.jpg' })).toEqual({
      accepted: true,
      photo: {
        kind: 'jpeg',
        contentType: 'image/jpeg',
        extension: 'jpg',
        data: JPEG,
        fileName: 'wedding.jpg',
      },
    });
  });

  it('refuses a file that is not a JPEG, PNG or WebP, with a reason the form can show', () => {
    const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"/>');
    expect(checkCouplePhoto({ buffer: svg, originalname: 'photo.svg' })).toEqual({
      accepted: false,
      reason: NOT_AN_IMAGE,
    });
  });

  it('goes by what the file contains, not by what the file is called', () => {
    // A photo someone renamed, and something else wearing a photo's name.
    expect(accept('scan.txt')).toMatchObject({ extension: 'jpg', fileName: 'scan.txt' });
    expect(checkCouplePhoto({ buffer: Buffer.from('<html>'), originalname: 'photo.jpg' })).toEqual({
      accepted: false,
      reason: NOT_AN_IMAGE,
    });
  });

  it('refuses an empty file', () => {
    expect(checkCouplePhoto({ buffer: Buffer.alloc(0), originalname: 'empty.jpg' })).toEqual({
      accepted: false,
      reason: NOT_AN_IMAGE,
    });
  });

  it('keeps only the last part of a name that arrived with a path', () => {
    expect(accept('C:\\Users\\someone\\us.png').fileName).toBe('us.png');
    expect(accept('../../etc/us.png').fileName).toBe('us.png');
  });

  it('drops control characters and cuts a name that is too long for the database', () => {
    expect(accept('our\u0000day.jpg').fileName).toBe('ourday.jpg');
    expect(accept(`${'a'.repeat(300)}.jpg`).fileName).toHaveLength(255);
  });

  it('gives a name to a file that arrived without a usable one', () => {
    for (const originalname of [undefined, '', '   ', 'folder/']) {
      expect(accept(originalname).fileName).toBe('photo');
    }
  });
});
