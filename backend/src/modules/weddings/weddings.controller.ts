import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  NotFoundException,
  Param,
  Post,
} from '@nestjs/common';
import { createCeremonyInvitationSchema } from '@wedora/shared';
import type { CeremonyInvitation, CreateCeremonyInvitationInput } from '@wedora/shared';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { WeddingsService } from './weddings.service';

@Controller('weddings')
export class WeddingsController {
  constructor(private readonly weddings: WeddingsService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  create(
    @Body(new ZodValidationPipe(createCeremonyInvitationSchema))
    input: CreateCeremonyInvitationInput,
  ): Promise<CeremonyInvitation> {
    return this.weddings.create(input);
  }

  @Get()
  list(): Promise<CeremonyInvitation[]> {
    return this.weddings.list();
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
}
