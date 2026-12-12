import { Controller, Get, Logger } from '@nestjs/common';
import { HealthStatusResponse, PLATFORM_DEFAULTS } from '@wedora/shared';
import { PrismaService } from './prisma/prisma.service';

@Controller('health')
export class AppController {
  private readonly logger = new Logger(AppController.name);

  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async getHealth(): Promise<HealthStatusResponse> {
    const databaseUp = await this.isDatabaseUp();
    return {
      status: databaseUp ? 'ok' : 'degraded',
      service: 'wedora-backend',
      timezone: process.env.APP_TIMEZONE ?? PLATFORM_DEFAULTS.TIMEZONE,
      timestamp: new Date().toISOString(),
      database: { status: databaseUp ? 'up' : 'down' },
    };
  }

  private async isDatabaseUp(): Promise<boolean> {
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      return true;
    } catch (error) {
      this.logger.error(
        `Database health check failed: ${error instanceof Error ? error.message : error}`,
      );
      return false;
    }
  }
}
