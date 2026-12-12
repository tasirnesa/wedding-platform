import { Module } from '@nestjs/common';
import { OrganizationsModule } from '../organizations/organizations.module';
import { WeddingsController } from './weddings.controller';
import { WeddingsService } from './weddings.service';

@Module({
  imports: [OrganizationsModule],
  controllers: [WeddingsController],
  providers: [WeddingsService],
})
export class WeddingsModule {}
