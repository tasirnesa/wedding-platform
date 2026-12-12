import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AppController } from './app.controller';
import { validateEnv } from './config/env.config';
import { PrismaModule } from './prisma/prisma.module';
import { WeddingsModule } from './modules/weddings/weddings.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['../.env', '.env'],
      validate: validateEnv,
    }),
    PrismaModule,
    WeddingsModule,
  ],
  controllers: [AppController],
})
export class AppModule {}
