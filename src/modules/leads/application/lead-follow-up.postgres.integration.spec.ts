import { randomUUID } from 'node:crypto';
import { ConflictException } from '@nestjs/common';
import { PrismaService } from '../../../shared/infrastructure/prisma/prisma.service';
import { LeadFollowUpService } from './lead-follow-up.service';
import { LeadService } from './lead.service';
import { isMarketingChannelAuthorized } from '../domain/consent.policy';
import { PrismaConversationRepository } from '../../whatsapp-access/infrastructure/prisma-conversation.repository';

const integrationEnabled = process.env.RUN_DB_INTEGRATION_TESTS === 'true';
const integrationDescribe = integrationEnabled ? describe : describe.skip;

integrationDescribe('Lead follow-up and consent PostgreSQL integration', () => {
  let prisma: PrismaService;
  let leadService: LeadService;
  let followUpService: LeadFollowUpService;
  const leadIds: string[] = [];
  const customerIds: string[] = [];
  const conversationIds: string[] = [];

  beforeAll(async () => {
    const databaseUrl = process.env.DATABASE_URL;
    if (!databaseUrl) {
      throw new Error(
        'DATABASE_URL is required for PostgreSQL integration tests.',
      );
    }
    const database = new URL(databaseUrl);
    if (
      !['localhost', '127.0.0.1'].includes(database.hostname) ||
      database.port !== '5432' ||
      database.pathname.replace(/^\//, '') !== 'treinador_ruan_test'
    ) {
      throw new Error(
        'Integration tests require localhost:5432/treinador_ruan_test.',
      );
    }

    prisma = new PrismaService();
    await prisma.$connect();
    leadService = new LeadService(prisma);
    followUpService = new LeadFollowUpService(prisma);
  });

  afterAll(async () => {
    if (!prisma) return;

    if (leadIds.length > 0) {
      const tasks = await prisma.leadFollowUp.findMany({
        where: { leadId: { in: leadIds } },
        select: { id: true },
      });
      const taskIds = tasks.map((task) => task.id);
      if (taskIds.length > 0) {
        await prisma.auditLog.deleteMany({
          where: {
            entityType: 'LeadFollowUp',
            entityId: { in: taskIds },
          },
        });
      }
      await prisma.leadFollowUp.deleteMany({
        where: { leadId: { in: leadIds } },
      });
      await prisma.leadConsentEvent.deleteMany({
        where: { leadId: { in: leadIds } },
      });
      await prisma.lead.deleteMany({ where: { id: { in: leadIds } } });
    }
    if (customerIds.length > 0) {
      await prisma.whatsAppConversationMessage.deleteMany({
        where: {
          conversation: { customerId: { in: customerIds } },
        },
      });
      await prisma.auditLog.deleteMany({
        where: {
          entityType: 'WhatsAppConversation',
          entityId: { in: conversationIds },
        },
      });
      await prisma.whatsAppConversation.deleteMany({
        where: { customerId: { in: customerIds } },
      });
      await prisma.customerConsentEvent.deleteMany({
        where: { customerId: { in: customerIds } },
      });
      await prisma.customer.deleteMany({
        where: { id: { in: customerIds } },
      });
    }
    await prisma.$disconnect();
  });

  it('creates one internal follow-up and one auditable general consent event on replay', async () => {
    const submissionKey = randomUUID();
    const input = {
      submissionKey,
      name: 'Macroblock 6 integration lead',
      email: 'macroblock6-' + randomUUID() + '@example.com',
      contactChannel: 'EMAIL' as const,
      marketingConsent: true,
      landingPath: '/integration',
    };

    const first = await leadService.capture(input);
    leadIds.push(first.id);
    const replay = await leadService.capture(input);
    expect(replay.id).toBe(first.id);

    const lead = await prisma.lead.findUniqueOrThrow({
      where: { id: first.id },
      include: {
        followUps: true,
        consentEvents: { orderBy: { occurredAt: 'desc' } },
      },
    });
    expect(lead.contactChannel).toBe('EMAIL');
    expect(lead.contactRequestedAt).toBeInstanceOf(Date);
    expect(lead.followUps).toHaveLength(1);
    expect(lead.followUps[0].status).toBe('PENDING');
    expect(lead.followUps[0].channel).toBe('EMAIL');
    expect(lead.followUps[0].scheduledAt.getTime()).toBeGreaterThan(Date.now());
    expect(lead.consentEvents).toHaveLength(1);
    expect(lead.consentEvents[0]).toMatchObject({
      purpose: 'MARKETING_COMMUNICATION',
      channel: 'UNSPECIFIED',
      action: 'GRANTED',
      consentText: 'Quero receber novidades e ofertas do Treinador Ruan.',
    });
    expect(isMarketingChannelAuthorized(lead.consentEvents, 'EMAIL')).toBe(
      false,
    );

    await expect(
      followUpService.schedule(first.id, {
        scheduledAt: new Date(Date.now() + 60_000).toISOString(),
      }),
    ).rejects.toBeInstanceOf(ConflictException);

    await followUpService.update(lead.followUps[0].id, {
      status: 'COMPLETED',
    });
    const second = await followUpService.schedule(first.id, {
      scheduledAt: new Date(Date.now() + 120_000).toISOString(),
      note: 'Segundo retorno solicitado',
    });
    expect(second.sequence).toBe(2);

    const canceled = await prisma.$transaction(async (tx) => {
      await tx.lead.update({
        where: { id: first.id },
        data: { status: 'CONVERTED' },
      });
      return followUpService.cancelPendingForLead(tx, first.id);
    });
    expect(canceled).toBe(1);
    const persistedSecond = await prisma.leadFollowUp.findUniqueOrThrow({
      where: { id: second.id },
    });
    expect(persistedSecond.status).toBe('CANCELED');

    await expect(
      followUpService.schedule(first.id, {
        scheduledAt: new Date(Date.now() + 180_000).toISOString(),
      }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('records WhatsApp STOP as a durable channel-specific marketing revocation', async () => {
    const customer = await prisma.customer.create({
      data: {
        phoneE164: '+5531' + Date.now().toString().slice(-10),
        name: 'Macroblock 6 opt-out integration customer',
      },
    });
    customerIds.push(customer.id);

    const occurredAt = new Date();
    const repository = new PrismaConversationRepository(prisma);
    const result = await repository.persistInboundMessage({
      customerId: customer.id,
      providerMessageId: 'wamid_macroblock6_' + randomUUID(),
      body: 'PARAR',
      occurredAt,
      intent: 'OPT_OUT',
      status: 'BOT_PAUSED',
      automationEnabled: false,
      optOut: true,
    });
    conversationIds.push(result.conversationId);

    const persistedCustomer = await prisma.customer.findUniqueOrThrow({
      where: { id: customer.id },
    });
    expect(persistedCustomer.whatsappMarketingOptOutAt).toEqual(occurredAt);

    const events = await prisma.customerConsentEvent.findMany({
      where: {
        customerId: customer.id,
        purpose: 'MARKETING_COMMUNICATION',
      },
      orderBy: { occurredAt: 'desc' },
    });
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({
      channel: 'WHATSAPP',
      action: 'REVOKED',
      source: 'whatsapp_inbound',
      consentText: 'Solicitação de revogação recebida por mensagem PARAR.',
    });
    expect(isMarketingChannelAuthorized(events, 'WHATSAPP')).toBe(false);
  });

  it('does not schedule follow-up for a lead without an explicit contact channel', async () => {
    const submissionKey = randomUUID();
    const created = await leadService.capture({
      submissionKey,
      name: 'Legacy channel-less integration lead',
      email: 'macroblock6-' + randomUUID() + '@example.com',
      landingPath: '/integration',
    });
    leadIds.push(created.id);

    const count = await prisma.leadFollowUp.count({
      where: { leadId: created.id },
    });
    expect(count).toBe(0);
  });
});
