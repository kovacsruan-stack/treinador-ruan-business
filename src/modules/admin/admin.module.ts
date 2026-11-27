import { Module } from '@nestjs/common';
import { PrismaModule } from '../../shared/infrastructure/prisma/prisma.module';
import { WhatsAppAccessModule } from '../whatsapp-access/whatsapp-access.module';
import { LeadsModule } from '../leads/leads.module';
import { AdminController } from './admin.controller';
import { AdminLocalAccessGuard } from './admin-local-access.guard';
import { OperationsAlertsModule } from '../operations-alerts/operations-alerts.module';

@Module({
  imports: [
    PrismaModule,
    WhatsAppAccessModule,
    LeadsModule,
    OperationsAlertsModule,
  ],
  controllers: [AdminController],
  providers: [AdminLocalAccessGuard],
})
export class AdminModule {}
