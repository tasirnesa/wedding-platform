import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  createManagedGuestSchema,
  updateManagedGuestSchema,
  type AuthUser,
  type CreateManagedGuestInput,
  type GuestQrResponse,
  type ManagedGuest,
  type UpdateManagedGuestInput,
} from '@wedora/shared';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { GuestsService } from './guests.service';

/** The couple's own management of one wedding's guest list and invitations. */
@Controller('weddings')
@UseGuards(JwtAuthGuard)
export class GuestsController {
  constructor(private readonly guests: GuestsService) {}

  @Get(':organizationSlug/:weddingSlug/guests')
  list(
    @Param('organizationSlug') organizationSlug: string,
    @Param('weddingSlug') weddingSlug: string,
    @CurrentUser() actor: AuthUser,
  ): Promise<ManagedGuest[]> {
    return this.guests.list(organizationSlug, weddingSlug, actor);
  }

  @Post(':organizationSlug/:weddingSlug/guests')
  @HttpCode(HttpStatus.CREATED)
  create(
    @Param('organizationSlug') organizationSlug: string,
    @Param('weddingSlug') weddingSlug: string,
    @CurrentUser() actor: AuthUser,
    @Body(new ZodValidationPipe(createManagedGuestSchema)) input: CreateManagedGuestInput,
  ): Promise<ManagedGuest> {
    return this.guests.create(organizationSlug, weddingSlug, actor, input);
  }

  @Patch(':organizationSlug/:weddingSlug/guests/:guestId')
  update(
    @Param('organizationSlug') organizationSlug: string,
    @Param('weddingSlug') weddingSlug: string,
    @Param('guestId') guestId: string,
    @CurrentUser() actor: AuthUser,
    @Body(new ZodValidationPipe(updateManagedGuestSchema)) input: UpdateManagedGuestInput,
  ): Promise<ManagedGuest> {
    return this.guests.update(organizationSlug, weddingSlug, guestId, actor, input);
  }

  @Delete(':organizationSlug/:weddingSlug/guests/:guestId')
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(
    @Param('organizationSlug') organizationSlug: string,
    @Param('weddingSlug') weddingSlug: string,
    @Param('guestId') guestId: string,
    @CurrentUser() actor: AuthUser,
  ): Promise<void> {
    await this.guests.remove(organizationSlug, weddingSlug, guestId, actor);
  }

  @Post(':organizationSlug/:weddingSlug/guests/:guestId/invite')
  @HttpCode(HttpStatus.CREATED)
  invite(
    @Param('organizationSlug') organizationSlug: string,
    @Param('weddingSlug') weddingSlug: string,
    @Param('guestId') guestId: string,
    @CurrentUser() actor: AuthUser,
  ): Promise<{ guest: ManagedGuest; qr: GuestQrResponse }> {
    return this.guests.invite(organizationSlug, weddingSlug, guestId, actor);
  }

  @Get(':organizationSlug/:weddingSlug/guests/:guestId/qr')
  qr(
    @Param('organizationSlug') organizationSlug: string,
    @Param('weddingSlug') weddingSlug: string,
    @Param('guestId') guestId: string,
    @CurrentUser() actor: AuthUser,
  ): Promise<GuestQrResponse> {
    return this.guests.qr(organizationSlug, weddingSlug, guestId, actor);
  }
}
