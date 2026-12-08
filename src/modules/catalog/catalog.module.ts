import { Module } from '@nestjs/common';
import { CATALOG_REPOSITORY } from './application/catalog.repository';
import { CatalogService } from './application/catalog.service';
import { PrismaCatalogRepository } from './infrastructure/prisma-catalog.repository';
import { ProductController } from './presentation/product.controller';
import { ProtocolController } from './presentation/protocol.controller';
import { ProtocolVersioningController } from './presentation/protocol-versioning.controller';
import { ProtocolVersioningService } from './application/protocol-versioning.service';
import { CatalogAdminGuard } from './presentation/catalog-admin.guard';

@Module({
  controllers: [
    ProductController,
    ProtocolController,
    ProtocolVersioningController,
  ],
  providers: [
    CatalogService,
    ProtocolVersioningService,
    CatalogAdminGuard,
    { provide: CATALOG_REPOSITORY, useClass: PrismaCatalogRepository },
  ],
  exports: [CatalogService],
})
export class CatalogModule {}
