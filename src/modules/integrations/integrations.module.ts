import { Global, Module } from '@nestjs/common';
import { PrismaModule } from '../../shared/infrastructure/prisma/prisma.module';
import { CredentialCryptoService } from './domain/credential-crypto.service';
import { IntegrationAdapterRegistry } from './domain/integration-adapter.registry';
import { IntegrationConfigService } from './application/integration-config.service';
import { LgpdGovernanceService } from './application/lgpd-governance.service';

@Global()
@Module({
  imports: [PrismaModule],
  providers: [
    CredentialCryptoService,
    IntegrationAdapterRegistry,
    IntegrationConfigService,
    LgpdGovernanceService,
  ],
  exports: [
    CredentialCryptoService,
    IntegrationAdapterRegistry,
    IntegrationConfigService,
    LgpdGovernanceService,
  ],
})
export class IntegrationsModule {}
