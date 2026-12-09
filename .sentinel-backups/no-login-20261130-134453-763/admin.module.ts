import { Module } from '@nestjs/common';
import { PrismaModule } from '../../shared/infrastructure/prisma/prisma.module';
import { WhatsAppAccessModule } from '../whatsapp-access/whatsapp-access.module';
import { LeadsModule } from '../leads/leads.module';
import { AdminController } from './admin.controller';
import { AdminAuthController } from './admin-auth.controller';
import { AdminSessionService } from './admin-session.service';
import { AdminSessionGuard } from './admin-session.guard';
import { AdminLocalAccessGuard } from './admin-local-access.guard';
import { AdminRbacGuard } from './admin-rbac.guard';
import { OperationsAlertsModule } from '../operations-alerts/operations-alerts.module';
import { IntegrationsModule } from '../integrations/integrations.module';
import { StudentRetentionModule } from '../student-retention/student-retention.module';

@Module({
  imports: [
    PrismaModule,
    WhatsAppAccessModule,
    LeadsModule,
    OperationsAlertsModule,
    IntegrationsModule,
    StudentRetentionModule,
  ],
  controllers: [AdminController, AdminAuthController],
  providers: [AdminLocalAccessGuard, AdminRbacGuard, AdminSessionService, AdminSessionGuard],
})
export class AdminModule {}
