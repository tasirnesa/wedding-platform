import { Controller, Get } from '@nestjs/common';
import { HealthStatusResponse, PLATFORM_DEFAULTS } from '@wedora/shared';

@Controller('health')
export class AppController {
  @Get()
  getHealth(): HealthStatusResponse {
    return {
      status: 'ok',
      service: 'wedora-backend',
      timezone: process.env.APP_TIMEZONE ?? PLATFORM_DEFAULTS.TIMEZONE,
      timestamp: new Date().toISOString(),
    };
  }
}
