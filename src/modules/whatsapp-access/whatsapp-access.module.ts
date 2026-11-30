import { Module } from '@nestjs/common';
import { CheckoutModule } from '../checkout/checkout.module';
import { PrismaModule } from '../../shared/infrastructure/prisma/prisma.module';
import { ConversationOrchestratorService } from './application/conversation-orchestrator.service';
import { CONVERSATION_REPOSITORY } from './application/conversation.repository';
import { PrismaConversationRepository } from './infrastructure/prisma-conversation.repository';
import { TreinadorRuanPromptBuilder } from './application/treinador-ruan-prompt.builder';
import { MetaWhatsAppWebhookService } from './application/meta-whatsapp-webhook.service';
import { EvolutionWebhookService } from './application/evolution-webhook.service';
import { MetaWhatsAppDeliveryStatusService } from './application/meta-whatsapp-delivery-status.service';
import { MetaWhatsAppDeliveryStatusWorker } from './application/meta-whatsapp-delivery-status.worker';
import { MetaWhatsAppWebhookController } from './presentation/meta-whatsapp-webhook.controller';
import { EvolutionWebhookController } from './presentation/evolution-webhook.controller';
import { WhatsAppOutboxService } from './application/whatsapp-outbox.service';
import { WhatsAppOutboxWorker } from './application/whatsapp-outbox.worker';
import { WhatsAppOutboxController } from './presentation/whatsapp-outbox.controller';
import { WhatsAppAccessService } from './application/whatsapp-access.service';
import { WhatsAppAiService } from './application/whatsapp-ai.service';
import { WhatsAppInboundQueueService } from './application/whatsapp-inbound-queue.service';
import { CommercialQualificationService } from './application/commercial-qualification.service';
import { AiProviderGateway } from './application/ai-provider.gateway';
import { WhatsAppAgentRouter } from './application/whatsapp-agent-router.service';
import { WhatsAppAgentToolExecutor } from './application/whatsapp-agent-tool-executor.service';
import { AiUsagePricingService } from './application/ai-usage-pricing.service';
import { WhatsAppAdminController } from './presentation/whatsapp-admin.controller';

@Module({
  imports: [PrismaModule, CheckoutModule],
  controllers: [
    MetaWhatsAppWebhookController,
    EvolutionWebhookController,
    WhatsAppOutboxController,
    WhatsAppAdminController,
  ],
  providers: [
    WhatsAppAccessService,
    WhatsAppAiService,
    WhatsAppInboundQueueService,
    CommercialQualificationService,
    AiProviderGateway,
    WhatsAppAgentRouter,
    WhatsAppAgentToolExecutor,
    AiUsagePricingService,
    ConversationOrchestratorService,
    TreinadorRuanPromptBuilder,
    MetaWhatsAppWebhookService,
    EvolutionWebhookService,
    MetaWhatsAppDeliveryStatusService,
    MetaWhatsAppDeliveryStatusWorker,
    WhatsAppOutboxService,
    WhatsAppOutboxWorker,
    {
      provide: CONVERSATION_REPOSITORY,
      useClass: PrismaConversationRepository,
    },
  ],
  exports: [
    WhatsAppAccessService,
    ConversationOrchestratorService,
    AiProviderGateway,
    WhatsAppOutboxService,
    WhatsAppOutboxWorker,
  ],
})
export class WhatsAppAccessModule {}
