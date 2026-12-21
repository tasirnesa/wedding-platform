import { Controller, Get, Header, Param, UseGuards } from '@nestjs/common';
import type { AuthUser, RsvpSummary, WeddingReport } from '@wedora/shared';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { ReportsService } from './reports.service';

/** The couple's attendance counters and the closing report of their wedding. */
@Controller('weddings')
@UseGuards(JwtAuthGuard)
export class ReportsController {
  constructor(private readonly reports: ReportsService) {}

  @Get(':organizationSlug/:weddingSlug/rsvp-summary')
  rsvpSummary(
    @Param('organizationSlug') organizationSlug: string,
    @Param('weddingSlug') weddingSlug: string,
    @CurrentUser() actor: AuthUser,
  ): Promise<RsvpSummary> {
    return this.reports.rsvpSummary(organizationSlug, weddingSlug, actor);
  }

  @Get(':organizationSlug/:weddingSlug/report')
  weddingReport(
    @Param('organizationSlug') organizationSlug: string,
    @Param('weddingSlug') weddingSlug: string,
    @CurrentUser() actor: AuthUser,
  ): Promise<WeddingReport> {
    return this.reports.weddingReport(organizationSlug, weddingSlug, actor);
  }

  /** The guest list as a file the couple can open in any spreadsheet program. */
  @Get(':organizationSlug/:weddingSlug/guest-list.csv')
  @Header('Content-Type', 'text/csv; charset=utf-8')
  @Header('Content-Disposition', 'attachment; filename="guest-list.csv"')
  guestsCsv(
    @Param('organizationSlug') organizationSlug: string,
    @Param('weddingSlug') weddingSlug: string,
    @CurrentUser() actor: AuthUser,
  ): Promise<string> {
    return this.reports.guestsCsv(organizationSlug, weddingSlug, actor);
  }
}
