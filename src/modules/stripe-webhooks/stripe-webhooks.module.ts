import { Module } from '@nestjs/common';
import { MetaMarketingModule } from '../meta-marketing/meta-marketing.module';
import { LeadsModule } from '../leads/leads.module';
import { StripeWebhookService } from './application/stripe-webhook.service';
import { StripeWebhookQueueWorker } from './application/stripe-webhook-queue.worker';
import { StripeWebhookController } from './presentation/stripe-webhook.controller';

@Module({
  imports: [MetaMarketingModule, LeadsModule],
  controllers: [StripeWebhookController],
  providers: [StripeWebhookService, StripeWebhookQueueWorker],
})
export class StripeWebhooksModule {}
