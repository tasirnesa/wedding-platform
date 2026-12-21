import { Module } from '@nestjs/common';
import { PublicWriteThrottle } from '../../common/guards/public-write-throttle.guard';
import { CheckInController } from './checkin.controller';
import { CheckInService } from './checkin.service';

@Module({
  controllers: [CheckInController],
  providers: [CheckInService, PublicWriteThrottle],
})
export class CheckInModule {}
