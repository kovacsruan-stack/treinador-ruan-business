import { Module } from '@nestjs/common';
import { PrismaModule } from '../../shared/infrastructure/prisma/prisma.module';
import { LeadService } from './application/lead.service';
import { LeadOutboxWorker } from './application/lead-outbox.worker';
import { LeadFollowUpService } from './application/lead-follow-up.service';
import { PostTrialFollowUpService } from './application/post-trial-follow-up.service';
import { LeadController } from './presentation/lead.controller';
import { LeadAdminController } from './presentation/lead-admin.controller';

@Module({
  imports: [PrismaModule],
  controllers: [LeadController, LeadAdminController],
  providers: [
    LeadService,
    LeadOutboxWorker,
    LeadFollowUpService,
    PostTrialFollowUpService,
  ],
  exports: [LeadFollowUpService, PostTrialFollowUpService],
})
export class LeadsModule {}
