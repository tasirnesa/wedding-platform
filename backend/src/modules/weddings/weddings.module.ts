import { Module } from '@nestjs/common';
import { PublicWriteThrottle } from '../../common/guards/public-write-throttle.guard';
import { MediaModule } from '../media/media.module';
import { OrganizationsModule } from '../organizations/organizations.module';
import { TemplatesModule } from '../templates/templates.module';
import { WeddingsController } from './weddings.controller';
import { WeddingsService } from './weddings.service';

@Module({
  imports: [MediaModule, OrganizationsModule, TemplatesModule],
  controllers: [WeddingsController],
  providers: [WeddingsService, PublicWriteThrottle],
})
export class WeddingsModule {}
