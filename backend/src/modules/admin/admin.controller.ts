import { Controller, Get, Param, UseGuards } from '@nestjs/common';
import type { AdminOverview, AdminWeddingSummary, RsvpSummary } from '@wedora/shared';
import { RequirePlatformRoles } from '../../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { PlatformRolesGuard } from '../../common/guards/platform-roles.guard';
import { AdminService } from './admin.service';

/**
 * The system owner's side of the platform: who is on it, what runs on it, and how the weddings'
 * guests answered. Reading is for admins and operators; changing users stays in /api/users.
 */
@Controller('admin')
@UseGuards(JwtAuthGuard, PlatformRolesGuard)
export class AdminController {
  constructor(private readonly admin: AdminService) {}

  @Get('overview')
  @RequirePlatformRoles('admin', 'operator')
  overview(): Promise<AdminOverview> {
    return this.admin.overview();
  }

  @Get('weddings')
  @RequirePlatformRoles('admin', 'operator')
  weddings(): Promise<AdminWeddingSummary[]> {
    return this.admin.weddings();
  }

  @Get('weddings/:weddingId/rsvp-summary')
  @RequirePlatformRoles('admin', 'operator')
  weddingSummary(@Param('weddingId') weddingId: string): Promise<RsvpSummary> {
    return this.admin.weddingSummary(weddingId);
  }
}
