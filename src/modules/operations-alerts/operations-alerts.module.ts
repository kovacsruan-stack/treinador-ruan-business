import { Module } from '@nestjs/common';
import { PrismaModule } from '../../shared/infrastructure/prisma/prisma.module';
import { WhatsAppAccessModule } from '../whatsapp-access/whatsapp-access.module';
import { OperationsAlertsService } from './application/operations-alerts.service';

@Module({
  imports: [PrismaModule, WhatsAppAccessModule],
  providers: [OperationsAlertsService],
  exports: [OperationsAlertsService],
})
export class OperationsAlertsModule {}
