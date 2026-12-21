import { PLATFORM_DEFAULTS } from '@wedora/shared';
import { validateEnv } from '../../../src/config/env.config';

const databaseUrl = 'postgresql://user:pass@localhost:5432/wedding_platform';

describe('validateEnv', () => {
  it('applies the platform defaults when optional variables are missing', () => {
    expect(validateEnv({ DATABASE_URL: databaseUrl })).toEqual({
      NODE_ENV: 'development',
      PORT: 3000,
      DATABASE_URL: databaseUrl,
      APP_TIMEZONE: PLATFORM_DEFAULTS.TIMEZONE,
      DEFAULT_CURRENCY: PLATFORM_DEFAULTS.CURRENCY,
      UPLOAD_DIR: 'uploads',
      AUTH_SECRET: 'wedora-local-dev-secret-key',
      PUBLIC_APP_URL: 'http://localhost:5173',
    });
  });

  it('saves photos in the folder it is given', () => {
    expect(validateEnv({ DATABASE_URL: databaseUrl, UPLOAD_DIR: 'D:/photos' }).UPLOAD_DIR).toBe(
      'D:/photos',
    );
    expect(() => validateEnv({ DATABASE_URL: databaseUrl, UPLOAD_DIR: '' })).toThrow(/UPLOAD_DIR/);
  });

  it('converts PORT from a string to a number', () => {
    expect(validateEnv({ DATABASE_URL: databaseUrl, PORT: '4000' }).PORT).toBe(4000);
  });

  it('rejects a port that is not a positive whole number', () => {
    expect(() => validateEnv({ DATABASE_URL: databaseUrl, PORT: 'abc' })).toThrow(/PORT/);
    expect(() => validateEnv({ DATABASE_URL: databaseUrl, PORT: '-1' })).toThrow(/PORT/);
  });

  it('rejects an unknown time zone and names a valid one', () => {
    expect(() => validateEnv({ DATABASE_URL: databaseUrl, APP_TIMEZONE: 'Mars/Olympus' })).toThrow(
      new RegExp(`APP_TIMEZONE.*${PLATFORM_DEFAULTS.TIMEZONE}`),
    );
  });

  it('explains which variables are wrong and points at .env.example', () => {
    let message = '';
    try {
      validateEnv({ PORT: 'abc', APP_TIMEZONE: 'Mars/Olympus' });
    } catch (error) {
      message = error instanceof Error ? error.message : String(error);
    }
    expect(message).toContain('.env.example');
    expect(message).toContain('DATABASE_URL');
    expect(message).toContain('PORT');
    expect(message).toContain('APP_TIMEZONE');
  });
});
