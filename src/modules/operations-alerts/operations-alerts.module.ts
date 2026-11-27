import { Module } from '@nestjs/common';
import { PrismaModule } from '../../shared/infrastructure/prisma/prisma.module';
import { OperationsAlertsService } from './application/operations-alerts.service';

@Module({
  imports: [PrismaModule],
  providers: [OperationsAlertsService],
  exports: [OperationsAlertsService],
})
export class OperationsAlertsModule {}
