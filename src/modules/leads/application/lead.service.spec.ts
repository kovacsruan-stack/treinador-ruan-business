import { BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../../shared/infrastructure/prisma/prisma.service';
import { LeadService } from './lead.service';

describe('LeadService', () => {
  const tx = {
    lead: { upsert: jest.fn() },
    leadConsentEvent: { createMany: jest.fn() },
    leadFollowUp: { createMany: jest.fn() },
  };
  const prisma = {
    $transaction: jest.fn(),
  };
  const service = new LeadService(prisma as unknown as PrismaService);

  const validInput = {
    submissionKey: '8d4e5a80-3a70-4b9d-9c33-8fdbda7e6a12',
    name: 'Ruan',
    email: 'RUAN@example.com',
    phoneE164: '+5531999999999',
    campaign: 'black-friday',
    medium: 'paid-social',
    content: 'reels-a',
    term: 'personal-trainer',
    landingPath: '/treino-essencial',
    fbclid: 'fb-click-id',
  };

  beforeEach(() => {
    jest.clearAllMocks();
    tx.lead.upsert.mockResolvedValue({
      id: 'lead-1',
      contactChannel: null,
      marketingConsentAt: null,
    });
    tx.leadConsentEvent.createMany.mockResolvedValue({ count: 1 });
    tx.leadFollowUp.createMany.mockResolvedValue({ count: 1 });
    prisma.$transaction.mockImplementation(
      async (callback: (transaction: typeof tx) => Promise<unknown>) =>
        callback(tx),
    );
  });

  it('captures attribution data and does not assume marketing consent or a contact channel', async () => {
    await expect(service.capture(validInput)).resolves.toEqual({
      id: 'lead-1',
      status: 'RECEIVED',
    });

    expect(tx.lead.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { submissionKey: validInput.submissionKey },
        // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
        create: expect.objectContaining({
          name: 'Ruan',
          email: 'ruan@example.com',
          phoneE164: validInput.phoneE164,
          source: 'landing_page',
          campaign: 'black-friday',
          medium: 'paid-social',
          fbclid: 'fb-click-id',
          marketingConsentAt: null,
          contactChannel: undefined,
          contactRequestedAt: null,
          status: 'NEW',
        }),
        update: {},
      }),
    );
    expect(tx.leadConsentEvent.createMany).not.toHaveBeenCalled();
    expect(tx.leadFollowUp.createMany).not.toHaveBeenCalled();
  });

  it('stores explicit marketing consent as an auditable event without granting a channel', async () => {
    tx.lead.upsert.mockResolvedValue({
      id: 'lead-1',
      contactChannel: null,
      marketingConsentAt: new Date('2026-11-26T10:00:00.000Z'),
    });
    await service.capture({ ...validInput, marketingConsent: true });

    expect(tx.leadConsentEvent.createMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: [
          expect.objectContaining({
            leadId: 'lead-1',
            purpose: 'MARKETING_COMMUNICATION',
            channel: 'UNSPECIFIED',
            action: 'GRANTED',
            source: 'landing_page',
            policyVersion: 'marketing-v1',
            consentText: 'Quero receber novidades e ofertas do Treinador Ruan.',
          }),
        ],
        skipDuplicates: true,
      }),
    );
  });

  it('schedules an internal follow-up only when the visitor explicitly chooses a valid channel', async () => {
    tx.lead.upsert.mockResolvedValue({
      id: 'lead-1',
      contactChannel: 'WHATSAPP',
      marketingConsentAt: null,
    });
    const before = Date.now();

    await service.capture({
      ...validInput,
      contactChannel: 'WHATSAPP',
    });

    // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
    const args = tx.leadFollowUp.createMany.mock.calls[0]?.[0] as {
      data: Array<{
        leadId: string;
        channel: string;
        status: string;
        scheduledAt: Date;
        idempotencyKey: string;
      }>;
      skipDuplicates: boolean;
    };
    expect(args.data[0]).toMatchObject({
      leadId: 'lead-1',
      channel: 'WHATSAPP',
      status: 'PENDING',
      idempotencyKey: 'lead:lead-1:follow-up:1',
    });
    expect(args.data[0].scheduledAt.getTime()).toBeGreaterThanOrEqual(
      before + 14 * 60 * 1000,
    );
    expect(args.skipDuplicates).toBe(true);
  });

  it('does not create an outbound message when scheduling the internal follow-up', async () => {
    tx.lead.upsert.mockResolvedValue({
      id: 'lead-1',
      contactChannel: 'EMAIL',
      marketingConsentAt: null,
    });
    await service.capture({ ...validInput, contactChannel: 'EMAIL' });

    expect(tx.leadFollowUp.createMany).toHaveBeenCalledTimes(1);
    expect(tx.leadConsentEvent.createMany).not.toHaveBeenCalled();
  });

  it('requires at least one contact method', async () => {
    await expect(
      service.capture({ ...validInput, email: '', phoneE164: '' }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('rejects a selected channel when its matching contact detail is missing', async () => {
    await expect(
      service.capture({ ...validInput, email: '', contactChannel: 'EMAIL' }),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(
      service.capture({
        ...validInput,
        phoneE164: '',
        contactChannel: 'WHATSAPP',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('rejects invalid phone numbers, malformed submission keys and unknown channels', async () => {
    await expect(
      service.capture({ ...validInput, phoneE164: '31999999999' }),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(
      service.capture({ ...validInput, submissionKey: 'not-a-uuid' }),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(
      service.capture({ ...validInput, contactChannel: 'SMS' as never }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('rejects unexpected fields instead of silently accepting mass-assignment payloads', async () => {
    await expect(
      service.capture({ ...validInput, status: 'CONVERTED' } as never),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(
      service.capture({
        ...validInput,
        marketingConsentAt: new Date(),
      } as never),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('rejects unsafe landing paths', async () => {
    await expect(
      service.capture({ ...validInput, landingPath: '//external.example' }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  describe('captureSite (webhook do site Essencial)', () => {
    const siteInput = {
      timestamp: '2026-12-25T17:00:00.000Z',
      nome: 'Teste Ficticio',
      email: 'TESTE@example.com',
      whatsapp: '31999999999',
      origem: 'comecar-onboarding',
      pagina: '/comecar/',
      material: 'onboarding',
      objetivo: 'Emagrecer',
      barreira: 'Falta de tempo',
      questionario: {
        objetivo: 'Emagrecer',
        nivel: 'Iniciante',
        local_treino: 'Casa sem equipamento',
        preferencia_alimentar: 'Sem restricao',
        duracao_treino: '20-30 min',
        frequencia_semanal: '3x',
        barreira: 'Falta de tempo',
      },
      questionario_versao: 'onboarding-v2',
      client_submission_id: 'client-123',
      lang: 'pt',
      country: 'BR',
      consent: {
        granted: true,
        text_version: 'consent-v1',
        marketing_opt_in: true,
        granted_at: '2026-12-25T17:00:00.000Z',
      },
      idempotency_key: 'a'.repeat(64),
    };

    it('grava questionario completo em qualificationData sem perder campos', async () => {
      tx.lead.upsert.mockResolvedValue({
        id: 'lead-site-1',
        contactChannel: 'WHATSAPP',
        marketingConsentAt: new Date(),
      });
      await expect(service.captureSite(siteInput)).resolves.toEqual({
        id: 'lead-site-1',
        status: 'RECEIVED',
      });
      const create = tx.lead.upsert.mock.calls[0][0].create;
      expect(create.email).toBe('teste@example.com');
      expect(create.phoneE164).toBe('+5531999999999');
      expect(create.source).toBe('site:comecar-onboarding');
      expect(create.qualificationData.questionario.nivel).toBe('Iniciante');
      expect(create.qualificationData.questionario.frequencia_semanal).toBe(
        '3x',
      );
      expect(create.qualificationData.consent.granted).toBe(true);
      expect(create.qualificationData.origem).toBe('comecar-onboarding');
      expect(create.submissionKey).toMatch(
        /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
      );
      expect(tx.leadConsentEvent.createMany).toHaveBeenCalled();
      expect(tx.leadFollowUp.createMany).toHaveBeenCalled();
    });

    it('mesma idempotency_key gera mesma submissionKey (dedupe)', async () => {
      tx.lead.upsert.mockResolvedValue({
        id: 'lead-site-1',
        contactChannel: 'WHATSAPP',
        marketingConsentAt: new Date(),
      });
      await service.captureSite(siteInput);
      await service.captureSite(siteInput);
      const first = tx.lead.upsert.mock.calls[0][0].where.submissionKey;
      const second = tx.lead.upsert.mock.calls[1][0].where.submissionKey;
      expect(second).toBe(first);
    });

    it('rejeita sem consentimento', async () => {
      await expect(
        service.captureSite({
          ...siteInput,
          consent: { granted: false },
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });
  });
});
