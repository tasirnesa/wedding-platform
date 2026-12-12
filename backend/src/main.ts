import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { Prisma } from '@prisma/client';
import { AppModule } from './app.module';
import { configureApp } from './app.setup';
import { AppEnv } from './config/env.config';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule);
  configureApp(app);
  const config = app.get<ConfigService<AppEnv, true>>(ConfigService);
  await app.listen(config.get('PORT'));
}

void bootstrap().catch((error: unknown) => {
  // Prisma's startup errors (wrong credentials, unreachable server, missing env var) explain themselves.
  if (error instanceof Prisma.PrismaClientInitializationError) {
    console.error(`Database connection failed: ${error.message}`);
    console.error('Check DATABASE_URL in the .env file at the project root (see .env.example).');
  } else {
    console.error('Backend failed to start', error);
  }
  process.exit(1);
});
