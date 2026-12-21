import { InternalServerErrorException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { promises as fs } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { AppEnv } from '../../../../src/config/env.config';
import { PhotoStorage } from '../../../../src/modules/media/photo-storage.service';

const BYTES = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);

function storageIn(directory: string): PhotoStorage {
  return new PhotoStorage({ get: () => directory } as unknown as ConfigService<AppEnv, true>);
}

describe('PhotoStorage', () => {
  let directory: string;
  let storage: PhotoStorage;

  beforeEach(async () => {
    directory = await fs.mkdtemp(join(tmpdir(), 'wedora-photos-'));
    storage = storageIn(directory);
  });

  afterEach(async () => {
    await fs.rm(directory, { recursive: true, force: true });
  });

  it('saves a photo under a name nobody could have sent, and says where it is served', async () => {
    const stored = await storage.save({ data: BYTES, extension: 'jpg' });

    expect(stored.url).toMatch(/^\/media\/[0-9a-f]{8}-[0-9a-f-]{27}\.jpg$/);
    expect(stored.fileName).toBe(stored.url.slice('/media/'.length));
    expect(await fs.readdir(directory)).toEqual([stored.fileName]);
    expect(await fs.readFile(join(directory, stored.fileName))).toEqual(BYTES);
  });

  it('keeps the file name that belongs to the kind of image', async () => {
    const stored = await storage.save({ data: BYTES, extension: 'webp' });

    expect(stored.fileName).toMatch(/\.webp$/);
  });

  it('never gives two photos the same name', async () => {
    const first = await storage.save({ data: BYTES, extension: 'jpg' });
    const second = await storage.save({ data: BYTES, extension: 'jpg' });

    expect(first.fileName).not.toBe(second.fileName);
    expect(await fs.readdir(directory)).toHaveLength(2);
  });

  it('creates the folder when it does not exist yet', async () => {
    const nested = join(directory, 'not', 'there', 'yet');
    const stored = await storageIn(nested).save({ data: BYTES, extension: 'jpg' });

    expect(await fs.readFile(join(nested, stored.fileName))).toEqual(BYTES);
  });

  it('removes a photo that is not used after all', async () => {
    const stored = await storage.save({ data: BYTES, extension: 'jpg' });

    await storage.discard(stored);

    expect(await fs.readdir(directory)).toEqual([]);
  });

  it('keeps going when a photo to remove is already gone', async () => {
    await expect(
      storage.discard({ fileName: 'gone.jpg', url: '/media/gone.jpg' }),
    ).resolves.toBeUndefined();
  });

  it('says how large a saved photo is', async () => {
    const stored = await storage.save({ data: BYTES, extension: 'jpg' });
    const other = '00000000-0000-4000-8000-000000000000.png';
    await fs.writeFile(join(directory, other), Buffer.alloc(300));

    await expect(storage.sizeOf(stored.url)).resolves.toBe(BYTES.length);
    await expect(storage.sizeOf(`/media/${other}`)).resolves.toBe(300);
  });

  it('says there is no photo at an address it never saved', async () => {
    await storage.save({ data: BYTES, extension: 'jpg' });

    await expect(storage.sizeOf('/media/00000000-0000-0000-0000-000000000000.jpg')).resolves.toBe(
      null,
    );
    // An address someone made up, with the name of a real photo in it.
    await expect(storage.sizeOf('https://example.com/photo.jpg')).resolves.toBeNull();
    await expect(storage.sizeOf('/media/../../etc/passwd')).resolves.toBeNull();
    await expect(storage.sizeOf('/uploads/photo.jpg')).resolves.toBeNull();
    // A file in the folder that was not saved by the API, so it has no name the API gives.
    await fs.writeFile(join(directory, 'notes.txt'), 'x');
    await expect(storage.sizeOf('/media/notes.txt')).resolves.toBeNull();
  });

  it('refuses to say a photo was saved when it could not be written', async () => {
    // A file where the folder should be: nothing can be saved inside it.
    const blocker = join(directory, 'blocked');
    await fs.writeFile(blocker, 'this is a file, not a folder');

    await expect(storageIn(blocker).save({ data: BYTES, extension: 'jpg' })).rejects.toBeInstanceOf(
      InternalServerErrorException,
    );
  });
});
