import { Module } from '@nestjs/common';
import { MetaConversionsService } from './application/meta-conversions.service';
import { MetaMarketingController } from './presentation/meta-marketing.controller';
import { MetaLeadEventsService } from './application/meta-lead-events.service';
import { PrismaModule } from '../../shared/infrastructure/prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [MetaMarketingController],
  providers: [MetaConversionsService, MetaLeadEventsService],
  exports: [MetaConversionsService, MetaLeadEventsService],
})
export class MetaMarketingModule {}
