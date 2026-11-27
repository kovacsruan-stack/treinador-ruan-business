import { Module } from '@nestjs/common';
import { PrismaModule } from '../../shared/infrastructure/prisma/prisma.module';
import { CheckoutService } from './application/checkout.service';
import { CheckoutConversationLinkService } from './application/checkout-conversation-link.service';
import { CheckoutController } from './presentation/checkout.controller';

@Module({
  imports: [PrismaModule],
  controllers: [CheckoutController],
  providers: [CheckoutService, CheckoutConversationLinkService],
  exports: [CheckoutConversationLinkService],
})
export class CheckoutModule {}
