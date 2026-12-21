import { Injectable, InternalServerErrorException, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'node:crypto';
import { promises as fs } from 'node:fs';
import { join, resolve } from 'node:path';
import type { AppEnv } from '../../config/env.config';

/** The address photos are served from. The web app's dev server forwards it to the API. */
export const PHOTO_URL_PREFIX = '/media';

/** Where a saved photo can be found again. */
export interface StoredPhoto {
  /** The name on disk. The server generates it; nothing from the upload is used. */
  fileName: string;
  /** The public address of the photo, relative to the API. */
  url: string;
}

/**
 * Keeps photos on the server's own disk, in the folder named by UPLOAD_DIR.
 *
 * This is the simple choice: it needs no account or keys and works on one machine. A hosting
 * service may erase the folder when the app is redeployed, so photos should move to cloud
 * storage before launch. Keeping that change small is the point of this class: only it knows
 * where the bytes end up.
 */
@Injectable()
export class PhotoStorage {
  private readonly directory: string;
  private readonly logger = new Logger(PhotoStorage.name);

  constructor(config: ConfigService<AppEnv, true>) {
    this.directory = resolve(config.get('UPLOAD_DIR'));
  }

  /** Writes the photo under a name no one can predict or choose. */
  async save(image: { data: Buffer; extension: string }): Promise<StoredPhoto> {
    const fileName = `${randomUUID()}.${image.extension}`;
    try {
      await fs.mkdir(this.directory, { recursive: true });
      // "wx" writes only a new file, so an upload can never replace one that exists.
      await fs.writeFile(join(this.directory, fileName), image.data, { flag: 'wx' });
    } catch (error) {
      this.logger.error(
        `Could not save a photo in ${this.directory}`,
        error instanceof Error ? error.stack : undefined,
      );
      throw new InternalServerErrorException('The photo could not be saved');
    }
    return { fileName, url: `${PHOTO_URL_PREFIX}/${fileName}` };
  }

  /** Removes a photo that is not used after all, for example because its wedding was not created. */
  async discard(photo: StoredPhoto): Promise<void> {
    try {
      await fs.rm(join(this.directory, photo.fileName), { force: true });
    } catch (error) {
      // The failure that got us here matters more than a leftover file, so it is only logged.
      this.logger.warn(
        `Could not remove the unused photo ${photo.fileName}`,
        error instanceof Error ? error.stack : undefined,
      );
    }
  }

  /**
   * The size in bytes of a photo that was saved, or null when no saved photo has that address.
   * It lets the API tell a photo it really saved from an address someone made up, before the
   * address is recorded with a wedding.
   */
  async sizeOf(url: string): Promise<number | null> {
    const fileName = savedPhotoName(url);
    if (!fileName) {
      return null;
    }
    try {
      return (await fs.stat(join(this.directory, fileName))).size;
    } catch {
      return null;
    }
  }
}

/** The name the server gave a photo, read from its address; null for any other kind of address. */
function savedPhotoName(url: string): string | null {
  const match = /^\/media\/([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}\.[a-z0-9]{1,5})$/.exec(
    url,
  );
  return match ? match[1]! : null;
}
