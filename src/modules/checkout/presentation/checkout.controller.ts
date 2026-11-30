import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Post,
  Query,
  Req,
  Header,
  Headers,
  UseGuards,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DistributedRateLimitGuard } from '../../../shared/presentation/guards/distributed-rate-limit.guard';
import { RateLimit } from '../../../shared/presentation/decorators/rate-limit.decorator';
import { CheckoutService } from '../application/checkout.service';
import { CheckoutConversationLinkService } from '../application/checkout-conversation-link.service';
import type { Request } from 'express';
import { CreateCheckoutDto } from './dto/create-checkout.dto';
import { CreateDirectCheckoutDto } from './dto/create-direct-checkout.dto';
import { CreateWhatsAppConsentDto } from './dto/create-whatsapp-consent.dto';

@Controller('checkout')
export class CheckoutController {
  constructor(
    private readonly checkoutService: CheckoutService,
    private readonly conversationLinks: CheckoutConversationLinkService,
    private readonly config: ConfigService,
  ) {}

  @Get('contact-options')
  @UseGuards(DistributedRateLimitGuard)
  @RateLimit({ scope: 'checkout-contact-options', limit: 60, windowMs: 60_000 })
  @Header('Cache-Control', 'no-store, private')
  getContactOptions() {
    const configuredNumber = this.config.get<string>('WHATSAPP_PUBLIC_NUMBER');
    const normalizedNumber = configuredNumber?.replace(/\D/g, '') ?? '';
    const enabled = /^[1-9]\d{7,14}$/.test(normalizedNumber);

    return {
      whatsapp: {
        enabled,
        url: enabled ? `https://wa.me/${normalizedNumber}` : null,
      },
    };
  }

  @Get('products')
  @UseGuards(DistributedRateLimitGuard)
  @RateLimit({ scope: 'checkout-products', limit: 120, windowMs: 60_000 })
  listProducts() {
    return this.checkoutService.listAvailableProducts();
  }

  @Get('confirmation')
  @UseGuards(DistributedRateLimitGuard)
  @RateLimit({ scope: 'checkout-confirmation', limit: 60, windowMs: 60_000 })
  @Header('Cache-Control', 'no-store, private')
  confirmPayment(@Query('session_id') sessionId: string) {
    return this.conversationLinks.createConfirmation(sessionId ?? '');
  }

  @Post('whatsapp-consent')
  @UseGuards(DistributedRateLimitGuard)
  @RateLimit({
    scope: 'checkout-whatsapp-consent',
    limit: 10,
    windowMs: 60_000,
  })
  @Header('Cache-Control', 'no-store, private')
  recordWhatsAppConsent(@Body() body: CreateWhatsAppConsentDto) {
    if (body.transactionalConsent !== true) {
      throw new BadRequestException(
        'É necessário autorizar as mensagens relacionadas à compra para continuar pelo WhatsApp.',
      );
    }
    return this.conversationLinks.recordWhatsAppConsent(
      body.sessionId,
      body.marketingConsent === true,
    );
  }

  @Post('direct-sessions')
  @UseGuards(DistributedRateLimitGuard)
  @RateLimit({ scope: 'checkout-direct-session', limit: 10, windowMs: 60_000 })
  @Header('Cache-Control', 'no-store, private')
  createDirectSession(
    @Body() body: CreateDirectCheckoutDto,
    @Req() request: Request,
    @Headers('idempotency-key') idempotencyKey?: string,
  ) {
    if (
      typeof idempotencyKey !== 'string' ||
      idempotencyKey.trim().length === 0 ||
      idempotencyKey.length > 36
    ) {
      throw new BadRequestException(
        'Cabeçalho Idempotency-Key é obrigatório e deve conter um UUID v4.',
      );
    }

    return this.checkoutService.createDirectSession(
      body,
      {
        clientUserAgent: request.get('user-agent')?.slice(0, 512) ?? null,
      },
      idempotencyKey,
    );
  }

  @Post('sessions')
  @UseGuards(DistributedRateLimitGuard)
  @RateLimit({ scope: 'checkout-session', limit: 10, windowMs: 60_000 })
  createSession(
    @Body() body: CreateCheckoutDto,
    @Req() request: Request,
    @Headers('idempotency-key') idempotencyKey?: string,
  ) {
    if (body.whatsappConsent !== true) {
      throw new BadRequestException(
        'É necessário consentir com as mensagens transacionais pelo WhatsApp para concluir a compra.',
      );
    }
    if (
      typeof idempotencyKey !== 'string' ||
      idempotencyKey.trim().length === 0 ||
      idempotencyKey.length > 36
    ) {
      throw new BadRequestException(
        'Cabeçalho Idempotency-Key é obrigatório e deve conter um UUID v4.',
      );
    }
    return this.checkoutService.createSession(
      body,
      {
        clientUserAgent: request.get('user-agent')?.slice(0, 512) ?? null,
      },
      idempotencyKey,
    );
  }
}
