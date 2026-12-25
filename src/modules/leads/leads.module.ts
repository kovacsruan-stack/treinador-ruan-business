import { Module } from '@nestjs/common';
import { PrismaModule } from '../../shared/infrastructure/prisma/prisma.module';
import { LeadService } from './application/lead.service';
import { LeadFollowUpService } from './application/lead-follow-up.service';
import { LeadController } from './presentation/lead.controller';
import { LeadAdminController } from './presentation/lead-admin.controller';
import { LeadWebhookSecretGuard } from './presentation/lead-webhook-secret.guard';

@Module({
  imports: [PrismaModule],
  controllers: [LeadController, LeadAdminController],
  providers: [LeadService, LeadFollowUpService, LeadWebhookSecretGuard],
  exports: [LeadFollowUpService],
})
export class LeadsModule {}
