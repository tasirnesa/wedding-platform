import { INestApplication } from '@nestjs/common';

/**
 * Applies the HTTP configuration every entry point must share: the real server in main.ts and the
 * application built in integration tests.
 */
export function configureApp(app: INestApplication): void {
  // Every route sits under /api; /health stays at the root so infrastructure can probe it.
  app.setGlobalPrefix('api', { exclude: ['health'] });
}
