import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  NotFoundException,
  Param,
  Patch,
  Post,
  SetMetadata,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  addWeddingMemberSchema,
  CEREMONY_AUDIO_LIMITS,
  COUPLE_PHOTO_LIMITS,
  createCeremonyInvitationSchema,
  createGuestMessageSchema,
  createPublicRsvpSchema,
  updateCeremonyInvitationSchema,
  updateWeddingMemberSchema,
} from '@wedora/shared';
import type {
  AddWeddingMemberInput,
  AuthUser,
  CeremonyAudioUploadResponse,
  CeremonyGuestMessage,
  CeremonyInvitation,
  CeremonyPhotoUploadResponse,
  CeremonyRsvpReceipt,
  CreateCeremonyInvitationInput,
  CreateGuestMessageInput,
  CreatePublicRsvpInput,
  UpdateCeremonyInvitationInput,
  UpdateWeddingMemberInput,
  WeddingMemberSummary,
} from '@wedora/shared';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { OptionalAuthGuard } from '../../common/guards/optional-auth.guard';
import {
  PUBLIC_WRITE_LIMIT,
  PublicWriteThrottleGuard,
} from '../../common/guards/public-write-throttle.guard';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import type { UploadedFile as CouplePhotoUpload } from './weddings.photo';
import { WeddingsService } from './weddings.service';

@Controller('weddings')
export class WeddingsController {
  constructor(private readonly weddings: WeddingsService) {}

  /**
   * Takes the invitation's fields, and optionally a photo in a field named "photo".
   * The two travel as one multipart form. The photo is held in memory only while it is checked
   * and saved, and anything larger than the limit is cut off while it is still being received.
   */
  @Post()
  @UseGuards(OptionalAuthGuard)
  @HttpCode(HttpStatus.CREATED)
  @UseInterceptors(
    FileInterceptor('photo', { limits: { fileSize: COUPLE_PHOTO_LIMITS.MAX_BYTES, files: 1 } }),
  )
  create(
    @UploadedFile() photo: CouplePhotoUpload | undefined,
    @Body(new ZodValidationPipe(createCeremonyInvitationSchema))
    input: CreateCeremonyInvitationInput,
    @CurrentUser() actor?: AuthUser,
  ): Promise<CeremonyInvitation> {
    return actor ? this.weddings.create(input, photo, actor) : this.weddings.create(input, photo);
  }

  @Post('audio')
  @UseGuards(OptionalAuthGuard, PublicWriteThrottleGuard)
  @SetMetadata(PUBLIC_WRITE_LIMIT, 10)
  @HttpCode(HttpStatus.CREATED)
  @UseInterceptors(
    FileInterceptor('audio', { limits: { fileSize: CEREMONY_AUDIO_LIMITS.MAX_BYTES, files: 1 } }),
  )
  uploadAudio(
    @UploadedFile() audio: CouplePhotoUpload | undefined,
  ): Promise<CeremonyAudioUploadResponse> {
    return this.weddings.uploadAudio(audio);
  }

  /**
   * Saves one photo for the invitation site (a portrait or a gallery photo) and says where it
   * can be reached. The couple's invitation names that address when it is saved.
   */
  @Post('photos')
  @UseGuards(PublicWriteThrottleGuard)
  @SetMetadata(PUBLIC_WRITE_LIMIT, 40)
  @HttpCode(HttpStatus.CREATED)
  @UseInterceptors(
    FileInterceptor('photo', { limits: { fileSize: COUPLE_PHOTO_LIMITS.MAX_BYTES, files: 1 } }),
  )
  uploadPhoto(
    @UploadedFile() photo: CouplePhotoUpload | undefined,
  ): Promise<CeremonyPhotoUploadResponse> {
    return this.weddings.uploadPhoto(photo);
  }

  @Get()
  @UseGuards(OptionalAuthGuard)
  list(@CurrentUser() actor?: AuthUser): Promise<CeremonyInvitation[]> {
    return actor ? this.weddings.list(actor) : this.weddings.list();
  }

  @Get(':organizationSlug/:weddingSlug/messages')
  async listMessages(
    @Param('organizationSlug') organizationSlug: string,
    @Param('weddingSlug') weddingSlug: string,
  ): Promise<CeremonyGuestMessage[]> {
    const messages = await this.weddings.listGuestMessages(organizationSlug, weddingSlug);
    if (!messages) {
      throw new NotFoundException('Invitation not found');
    }
    return messages;
  }

  @Post(':organizationSlug/:weddingSlug/messages')
  @UseGuards(PublicWriteThrottleGuard)
  @HttpCode(HttpStatus.CREATED)
  async createMessage(
    @Param('organizationSlug') organizationSlug: string,
    @Param('weddingSlug') weddingSlug: string,
    @Body(new ZodValidationPipe(createGuestMessageSchema)) input: CreateGuestMessageInput,
  ): Promise<CeremonyGuestMessage> {
    const created = await this.weddings.createGuestMessage(organizationSlug, weddingSlug, input);
    if (!created) {
      throw new NotFoundException('Invitation not found');
    }
    return created;
  }

  /** Records a guest's answer to the RSVP form of an invitation. */
  @Post(':organizationSlug/:weddingSlug/rsvp')
  @UseGuards(PublicWriteThrottleGuard)
  @SetMetadata(PUBLIC_WRITE_LIMIT, 8)
  @HttpCode(HttpStatus.CREATED)
  async submitRsvp(
    @Param('organizationSlug') organizationSlug: string,
    @Param('weddingSlug') weddingSlug: string,
    @Body(new ZodValidationPipe(createPublicRsvpSchema)) input: CreatePublicRsvpInput,
  ): Promise<CeremonyRsvpReceipt> {
    const receipt = await this.weddings.submitRsvp(organizationSlug, weddingSlug, input);
    if (!receipt) {
      throw new NotFoundException('Invitation not found');
    }
    return receipt;
  }

  @Get(':organizationSlug/:weddingSlug')
  async findBySlug(
    @Param('organizationSlug') organizationSlug: string,
    @Param('weddingSlug') weddingSlug: string,
  ): Promise<CeremonyInvitation> {
    const invitation = await this.weddings.findPublished(organizationSlug, weddingSlug);
    if (!invitation) {
      throw new NotFoundException('Invitation not found');
    }
    return invitation;
  }

  @Patch(':organizationSlug/:weddingSlug')
  @UseGuards(OptionalAuthGuard)
  @UseInterceptors(
    FileInterceptor('photo', { limits: { fileSize: COUPLE_PHOTO_LIMITS.MAX_BYTES, files: 1 } }),
  )
  async updateBySlug(
    @Param('organizationSlug') organizationSlug: string,
    @Param('weddingSlug') weddingSlug: string,
    @UploadedFile() photo: CouplePhotoUpload | undefined,
    @Body(new ZodValidationPipe(updateCeremonyInvitationSchema))
    input: UpdateCeremonyInvitationInput,
    @CurrentUser() actor?: AuthUser,
  ): Promise<CeremonyInvitation> {
    const invitation = actor
      ? await this.weddings.update(organizationSlug, weddingSlug, input, photo, actor)
      : await this.weddings.update(organizationSlug, weddingSlug, input, photo);
    if (!invitation) {
      throw new NotFoundException('Invitation not found');
    }
    return invitation;
  }

  @Get(':organizationSlug/:weddingSlug/members')
  @UseGuards(JwtAuthGuard)
  listMembers(
    @Param('organizationSlug') organizationSlug: string,
    @Param('weddingSlug') weddingSlug: string,
    @CurrentUser() actor: AuthUser,
  ): Promise<WeddingMemberSummary[]> {
    return this.weddings.listMembers(organizationSlug, weddingSlug, actor);
  }

  @Post(':organizationSlug/:weddingSlug/members')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.CREATED)
  addMember(
    @Param('organizationSlug') organizationSlug: string,
    @Param('weddingSlug') weddingSlug: string,
    @Body(new ZodValidationPipe(addWeddingMemberSchema)) input: AddWeddingMemberInput,
    @CurrentUser() actor: AuthUser,
  ): Promise<WeddingMemberSummary> {
    return this.weddings.addMember(organizationSlug, weddingSlug, input, actor);
  }

  @Patch(':organizationSlug/:weddingSlug/members/:memberId')
  @UseGuards(JwtAuthGuard)
  updateMember(
    @Param('organizationSlug') organizationSlug: string,
    @Param('weddingSlug') weddingSlug: string,
    @Param('memberId') memberId: string,
    @Body(new ZodValidationPipe(updateWeddingMemberSchema)) input: UpdateWeddingMemberInput,
    @CurrentUser() actor: AuthUser,
  ): Promise<WeddingMemberSummary> {
    return this.weddings.updateMember(organizationSlug, weddingSlug, memberId, input, actor);
  }

  @Delete(':organizationSlug/:weddingSlug/members/:memberId')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.NO_CONTENT)
  async removeMember(
    @Param('organizationSlug') organizationSlug: string,
    @Param('weddingSlug') weddingSlug: string,
    @Param('memberId') memberId: string,
    @CurrentUser() actor: AuthUser,
  ): Promise<void> {
    await this.weddings.removeMember(organizationSlug, weddingSlug, memberId, actor);
  }
}
