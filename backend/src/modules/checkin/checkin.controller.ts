import {
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  SetMetadata,
  UseGuards,
} from '@nestjs/common';
import type { AuthUser, CheckInResult, CheckInVerification } from '@wedora/shared';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { OptionalAuthGuard } from '../../common/guards/optional-auth.guard';
import {
  PUBLIC_WRITE_LIMIT,
  PublicWriteThrottleGuard,
} from '../../common/guards/public-write-throttle.guard';
import { CheckInService } from './checkin.service';

/**
 * What the people facilitating the programme use at the door: scan a guest's QR code, see
 * whether they are invited, and mark them arrived. The code itself is the credential, so the
 * pages work on a borrowed phone; signed-in staff additionally see contact details.
 */
@Controller('checkins')
export class CheckInController {
  constructor(private readonly checkIn: CheckInService) {}

  @Get(':code')
  @UseGuards(OptionalAuthGuard, PublicWriteThrottleGuard)
  @SetMetadata(PUBLIC_WRITE_LIMIT, 60)
  verify(
    @Param('code') code: string,
    @CurrentUser() actor?: AuthUser,
  ): Promise<CheckInVerification> {
    return this.checkIn.verify(code, actor);
  }

  @Post(':code')
  @UseGuards(OptionalAuthGuard, PublicWriteThrottleGuard)
  @SetMetadata(PUBLIC_WRITE_LIMIT, 30)
  @HttpCode(HttpStatus.CREATED)
  markArrived(
    @Param('code') code: string,
    @CurrentUser() actor?: AuthUser,
  ): Promise<CheckInResult> {
    return this.checkIn.checkIn(code, actor);
  }
}
