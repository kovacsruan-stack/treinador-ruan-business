import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_FILTER } from '@nestjs/core';
import { CatalogModule } from './modules/catalog/catalog.module';
import { TriageModule } from './modules/triage/triage.module';
import { WhatsAppAccessModule } from './modules/whatsapp-access/whatsapp-access.module';
import { StripeWebhooksModule } from './modules/stripe-webhooks/stripe-webhooks.module';
import { MetaMarketingModule } from './modules/meta-marketing/meta-marketing.module';
import { LeadsModule } from './modules/leads/leads.module';
import { CheckoutModule } from './modules/checkout/checkout.module';
import { HealthModule } from './modules/health/presentation/health.module';
import { AdminModule } from './modules/admin/admin.module';
import { IntegrationsModule } from './modules/integrations/integrations.module';
import { StudentRetentionModule } from './modules/student-retention/student-retention.module';
import { ApplicationErrorFilter } from './shared/presentation/application-error.filter';
import { PrismaModule } from './shared/infrastructure/prisma/prisma.module';
import { RateLimitModule } from './shared/infrastructure/rate-limit/rate-limit.module';
import { validateEnvironment } from './shared/infrastructure/config/environment.validation';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env'],
      validate: validateEnvironment,
    }),
    PrismaModule,
    RateLimitModule,
    IntegrationsModule,
    HealthModule,
    CatalogModule,
    TriageModule,
    WhatsAppAccessModule,
    StripeWebhooksModule,
    CheckoutModule,
    MetaMarketingModule,
    LeadsModule,
    StudentRetentionModule,
    AdminModule,
  ],
  providers: [{ provide: APP_FILTER, useClass: ApplicationErrorFilter }],
})
export class AppModule {}
