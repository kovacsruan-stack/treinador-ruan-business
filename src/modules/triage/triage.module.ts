import { Module } from '@nestjs/common';
import { CatalogModule } from '../catalog/catalog.module';
import { CheckoutModule } from '../checkout/checkout.module';
import { PrismaModule } from '../../shared/infrastructure/prisma/prisma.module';
import { ESSENTIAL_TRIAGE_REPOSITORY } from './application/essential-triage.repository';
import { EssentialTriageService } from './application/essential-triage.service';
import { PrismaEssentialTriageRepository } from './infrastructure/prisma-essential-triage.repository';
import { EssentialTriageController } from './presentation/essential-triage.controller';
import { InternalApiKeyGuard } from '../../shared/presentation/guards/internal-api-key.guard';

@Module({
  imports: [CatalogModule, CheckoutModule, PrismaModule],
  controllers: [EssentialTriageController],
  providers: [
    EssentialTriageService,
    InternalApiKeyGuard,
    {
      provide: ESSENTIAL_TRIAGE_REPOSITORY,
      useClass: PrismaEssentialTriageRepository,
    },
  ],
  exports: [EssentialTriageService],
})
export class TriageModule {}
