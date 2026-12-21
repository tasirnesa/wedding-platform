import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AppController } from './app.controller';
import { validateEnv } from './config/env.config';
import { AdminModule } from './modules/admin/admin.module';
import { AuthModule } from './modules/auth/auth.module';
import { CheckInModule } from './modules/checkin/checkin.module';
import { GuestsModule } from './modules/guests/guests.module';
import { ReportsModule } from './modules/reports/reports.module';
import { UsersModule } from './modules/users/users.module';
import { WeddingsModule } from './modules/weddings/weddings.module';
import { PrismaModule } from './prisma/prisma.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['../.env', '.env'],
      validate: validateEnv,
    }),
    PrismaModule,
    AuthModule,
    UsersModule,
    WeddingsModule,
    GuestsModule,
    ReportsModule,
    CheckInModule,
    AdminModule,
  ],
  controllers: [AppController],
})
export class AppModule {}
