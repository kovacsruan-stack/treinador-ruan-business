import { BadRequestException, ConflictException } from '@nestjs/common';
import { PrismaService } from '../../../shared/infrastructure/prisma/prisma.service';
import { canonicalPhone, LeadService } from './lead.service';

describe('LeadService', () => {
  const tx = {
    $executeRaw: jest.fn(),
    lead: {
      upsert: jest.fn(),
      createMany: jest.fn(),
      findUnique: jest.fn(),
      findMany: jest.fn(),
      updateMany: jest.fn(),
    },
    leadSubmission: {
      createMany: jest.fn(),
      findUnique: jest.fn(),
      findMany: jest.fn(),
      updateMany: jest.fn(),
      update: jest.fn(),
    },
    leadConsentEvent: { createMany: jest.fn(), findFirst: jest.fn() },
    leadDeliveryOutbox: {
      createMany: jest.fn(),
      findMany: jest.fn(),
      updateMany: jest.fn(),
      findUnique: jest.fn(),
    },
    leadIdentityConflict: { createMany: jest.fn() },
    leadFollowUp: { createMany: jest.fn() },
  };
  const prisma = {
    $transaction: jest.fn(),
    leadSubmission: {
      updateMany: jest.fn(),
      findUnique: jest.fn(),
      findFirst: jest.fn(),
    },
    leadDeliveryOutbox: { count: jest.fn(), updateMany: jest.fn() },
    leadWebhookNonce: { createMany: jest.fn(), deleteMany: jest.fn() },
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
    tx.lead.findMany.mockResolvedValue([]);
    tx.lead.upsert.mockResolvedValue({
      id: 'lead-1',
      contactChannel: null,
      marketingConsentAt: null,
    });
    tx.$executeRaw.mockResolvedValue(1);
    tx.lead.updateMany.mockResolvedValue({ count: 1 });
    tx.leadConsentEvent.createMany.mockResolvedValue({ count: 1 });
    tx.leadConsentEvent.findFirst.mockResolvedValue(null);
    tx.leadSubmission.findMany.mockResolvedValue([]);
    prisma.leadDeliveryOutbox.updateMany.mockResolvedValue({ count: 1 });
    tx.leadFollowUp.createMany.mockResolvedValue({ count: 1 });
    tx.leadDeliveryOutbox.createMany.mockResolvedValue({ count: 1 });
    tx.leadDeliveryOutbox.findMany.mockResolvedValue([]);
    tx.leadIdentityConflict.createMany.mockResolvedValue({ count: 1 });
    prisma.leadDeliveryOutbox.count.mockResolvedValue(0);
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
    tx.lead.findMany.mockResolvedValue([]);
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
    tx.lead.findMany.mockResolvedValue([]);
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
    tx.lead.findMany.mockResolvedValue([]);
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

  it('records marketing grant for a pre-existing lead without prior consent', async () => {
    tx.lead.findMany.mockResolvedValue([]);
    tx.lead.upsert.mockResolvedValue({
      id: 'lead-1',
      contactChannel: null,
      marketingConsentAt: null,
    });
    await service.capture({ ...validInput, marketingConsent: true });
    expect(tx.$executeRaw).toHaveBeenCalled();
    expect(tx.lead.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'lead-1', marketingConsentAt: null },
      }),
    );
    expect(tx.leadConsentEvent.createMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: [expect.objectContaining({ purpose: 'MARKETING_COMMUNICATION' })],
      }),
    );
  });

  describe('claimSiteSubmission', () => {
    const siteInput = {
      client_submission_id: validInput.submissionKey,
      payload_hash: 'a'.repeat(64),
      nome: 'Ruan',
      email: 'ruan@example.com',
      whatsapp: '+5531999999999',
      origem: 'comecar-onboarding',
      pagina: '/comecar/',
      questionario: { objetivo: 'Hipertrofia' },
      consent: { granted: true, marketing_opt_in: false },
    };
    beforeEach(() => {
      tx.lead.createMany.mockResolvedValue({ count: 1 });
      tx.lead.findMany.mockResolvedValue([]);
      tx.lead.findUnique.mockResolvedValue({ id: 'lead-1' });
      tx.leadSubmission.update.mockResolvedValue({});
      tx.leadSubmission.updateMany.mockResolvedValue({ count: 1 });
    });
    it('first claim is owner and creates lead once', async () => {
      tx.leadSubmission.createMany.mockResolvedValue({ count: 1 });
      tx.leadSubmission.findUnique.mockResolvedValue({
        payloadHash: siteInput.payload_hash,
        status: 'PROCESSING',
        leadId: null,
      });
      const result = await service.claimSiteSubmission(siteInput);
      expect(result.state).toBe('owner');
      expect(tx.lead.createMany).toHaveBeenCalledWith(
        expect.objectContaining({ skipDuplicates: true }),
      );
    });
    it('completed duplicate does not recreate lead', async () => {
      tx.leadSubmission.createMany.mockResolvedValue({ count: 0 });
      tx.leadSubmission.findUnique.mockResolvedValue({
        payloadHash: siteInput.payload_hash,
        status: 'COMPLETED',
        leadId: 'lead-1',
      });
      await expect(service.claimSiteSubmission(siteInput)).resolves.toEqual(
        expect.objectContaining({ state: 'completed', duplicate: true }),
      );
      expect(tx.lead.createMany).not.toHaveBeenCalled();
    });
    it('processing with live lease returns processing', async () => {
      tx.leadSubmission.updateMany.mockResolvedValue({ count: 0 });
      tx.leadSubmission.createMany.mockResolvedValue({ count: 0 });
      tx.leadSubmission.findUnique.mockResolvedValue({
        payloadHash: siteInput.payload_hash,
        status: 'PROCESSING',
        leadId: 'lead-1',
      });
      await expect(service.claimSiteSubmission(siteInput)).resolves.toEqual(
        expect.objectContaining({ state: 'processing' }),
      );
    });
    it('expired lease takeover recovers as owner', async () => {
      tx.leadSubmission.createMany.mockResolvedValue({ count: 0 });
      tx.leadSubmission.findUnique.mockResolvedValue({
        payloadHash: siteInput.payload_hash,
        status: 'PROCESSING',
        leadId: 'lead-1',
      });
      tx.leadSubmission.updateMany.mockResolvedValue({ count: 1 });
      const result = await service.claimSiteSubmission(siteInput);
      expect(result.state).toBe('owner');
      expect(result.duplicate).toBe(true);
    });
    it('same id with different payload conflicts', async () => {
      tx.leadSubmission.createMany.mockResolvedValue({ count: 0 });
      tx.leadSubmission.findUnique.mockResolvedValue({
        payloadHash: 'b'.repeat(64),
        status: 'COMPLETED',
        leadId: 'lead-1',
      });
      await expect(
        service.claimSiteSubmission(siteInput),
      ).rejects.toBeInstanceOf(ConflictException);
    });

    it('rejects site claim without required consent', async () => {
      await expect(
        service.claimSiteSubmission({
          ...siteInput,
          consent: { granted: false },
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });
    it('reuses identity for same email and records privacy consent once', async () => {
      tx.leadSubmission.createMany.mockResolvedValue({ count: 1 });
      tx.leadSubmission.findUnique.mockResolvedValue({
        payloadHash: siteInput.payload_hash,
        status: 'PROCESSING',
        leadId: null,
        fencingToken: 1,
      });
      tx.lead.findMany.mockResolvedValue([
        {
          id: 'lead-existing',
          email: 'ruan@example.com',
          phoneE164: '+5531999999999',
        },
      ]);
      const result = await service.claimSiteSubmission(siteInput);
      expect(result).toEqual(
        expect.objectContaining({
          state: 'owner',
          leadId: 'lead-existing',
          fencingToken: 1,
        }),
      );
      expect(tx.lead.createMany).not.toHaveBeenCalled();
      expect(tx.leadConsentEvent.createMany).toHaveBeenCalledWith(
        expect.objectContaining({
          data: [expect.objectContaining({ purpose: 'PRIVACY_TERMS' })],
          skipDuplicates: true,
        }),
      );
    });
    it('never merges email and phone from different leads', async () => {
      tx.leadSubmission.createMany.mockResolvedValue({ count: 1 });
      tx.leadSubmission.findUnique.mockResolvedValue({
        payloadHash: siteInput.payload_hash,
        status: 'PROCESSING',
        leadId: null,
      });
      tx.lead.findMany.mockResolvedValue([{ id: 'lead-a' }, { id: 'lead-b' }]);
      await expect(service.claimSiteSubmission(siteInput)).resolves.toEqual(
        expect.objectContaining({ state: 'identity_conflict' }),
      );
      expect(tx.leadIdentityConflict.createMany).toHaveBeenCalled();
    });
    it('finish requires current fencing token and live lease', async () => {
      tx.leadSubmission.updateMany.mockResolvedValue({ count: 0 });
      prisma.leadSubmission.findUnique.mockResolvedValue({
        status: 'PROCESSING',
      });
      await expect(
        service.finishSiteSubmission(
          {
            client_submission_id: siteInput.client_submission_id,
            lease_token: '8d4e5a80-3a70-4b9d-9c33-8fdbda7e6a12',
            fencing_token: 1,
          },
          true,
        ),
      ).rejects.toBeInstanceOf(ConflictException);
      const updateCalls = tx.leadSubmission.updateMany.mock
        .calls as unknown as Array<
        [{ where: { fencingToken: number; leaseExpiresAt: { gt: Date } } }]
      >;
      const updateArgs = updateCalls[0][0];
      expect(updateArgs.where.fencingToken).toBe(1);
      expect(updateArgs.where.leaseExpiresAt.gt).toBeInstanceOf(Date);
    });

    it('second submission reuses identity and records marketing grant', async () => {
      tx.leadSubmission.createMany.mockResolvedValue({ count: 1 });
      tx.leadSubmission.findUnique.mockResolvedValue({
        payloadHash: siteInput.payload_hash,
        status: 'PROCESSING',
        leadId: null,
        fencingToken: 1,
      });
      tx.lead.findMany.mockResolvedValue([
        {
          id: 'lead-existing',
          email: 'ruan@example.com',
          phoneE164: '+5531999999999',
        },
      ]);
      const result = await service.claimSiteSubmission({
        ...siteInput,
        consent: { granted: true, marketing_opt_in: true },
      });
      expect(result).toEqual(
        expect.objectContaining({ state: 'owner', leadId: 'lead-existing' }),
      );
      expect(tx.$executeRaw).toHaveBeenCalled();
      const updateCalls = tx.lead.updateMany.mock.calls as unknown as Array<
        [{ where: { id: string }; data: { marketingConsentAt?: unknown } }]
      >;
      expect(
        updateCalls.some(
          ([args]) =>
            args.where.id === 'lead-existing' &&
            args.data.marketingConsentAt instanceof Date,
        ),
      ).toBe(true);
      expect(tx.leadConsentEvent.createMany).toHaveBeenCalledWith(
        expect.objectContaining({
          data: [
            expect.objectContaining({
              purpose: 'MARKETING_COMMUNICATION',
              policyVersion: 'marketing-v1',
            }),
          ],
        }),
      );
    });
    it('conflicts when email matches a lead with a different phone', async () => {
      tx.leadSubmission.createMany.mockResolvedValue({ count: 1 });
      tx.leadSubmission.findUnique.mockResolvedValue({
        payloadHash: siteInput.payload_hash,
        status: 'PROCESSING',
        leadId: null,
        fencingToken: 1,
      });
      tx.lead.findMany.mockResolvedValue([
        {
          id: 'lead-existing',
          email: 'ruan@example.com',
          phoneE164: '+5511888888888',
        },
      ]);
      await expect(service.claimSiteSubmission(siteInput)).resolves.toEqual(
        expect.objectContaining({ state: 'identity_conflict' }),
      );
    });
    it('concurrent claim of same submission: one owner, other processing', async () => {
      tx.leadSubmission.createMany
        .mockResolvedValueOnce({ count: 1 })
        .mockResolvedValueOnce({ count: 0 });
      tx.leadSubmission.findUnique.mockResolvedValue({
        payloadHash: siteInput.payload_hash,
        status: 'PROCESSING',
        leadId: null,
        fencingToken: 1,
      });
      tx.leadSubmission.updateMany.mockImplementation(
        (args: { where: { OR?: unknown } }) =>
          // Takeover of a live lease fails; linking the owner succeeds.
          Promise.resolve({ count: args.where.OR ? 0 : 1 }),
      );
      const [first, second] = await Promise.all([
        service.claimSiteSubmission(siteInput),
        service.claimSiteSubmission(siteInput),
      ]);
      expect([first.state, second.state].sort()).toEqual([
        'owner',
        'processing',
      ]);
    });
    it('finish replay needs the exact finishing token; fail after complete conflicts', async () => {
      const finishInput = {
        client_submission_id: siteInput.client_submission_id,
        lease_token: '8d4e5a80-3a70-4b9d-9c33-8fdbda7e6a12',
        fencing_token: 2,
      };
      tx.leadSubmission.updateMany.mockResolvedValue({ count: 0 });
      prisma.leadSubmission.findUnique.mockResolvedValue({
        status: 'COMPLETED',
        leaseToken: finishInput.lease_token,
        fencingToken: 2,
      });
      await expect(
        service.finishSiteSubmission(finishInput, true),
      ).resolves.toEqual({ state: 'completed', duplicate: true });
      await expect(
        service.finishSiteSubmission(
          { ...finishInput, fencing_token: 1 },
          true,
        ),
      ).rejects.toBeInstanceOf(ConflictException);
      await expect(
        service.finishSiteSubmission(finishInput, false),
      ).rejects.toBeInstanceOf(ConflictException);
    });

    it('heartbeat extends lease only for current fencing owner', async () => {
      prisma.leadSubmission.updateMany.mockResolvedValue({ count: 1 });
      const input = {
        client_submission_id: siteInput.client_submission_id,
        lease_token: '8d4e5a80-3a70-4b9d-9c33-8fdbda7e6a12',
        fencing_token: 2,
      };
      await expect(service.heartbeatSiteSubmission(input)).resolves.toEqual(
        expect.objectContaining({ state: 'processing' }),
      );
      prisma.leadSubmission.updateMany.mockResolvedValue({ count: 0 });
      await expect(
        service.heartbeatSiteSubmission(input),
      ).rejects.toBeInstanceOf(ConflictException);
    });
    it('complete is blocked while outbox deliveries are pending', async () => {
      tx.leadSubmission.updateMany.mockResolvedValue({ count: 0 });
      prisma.leadSubmission.findUnique.mockResolvedValue({
        status: 'PROCESSING',
      });
      await expect(
        service.finishSiteSubmission(
          {
            client_submission_id: siteInput.client_submission_id,
            lease_token: '8d4e5a80-3a70-4b9d-9c33-8fdbda7e6a12',
            fencing_token: 1,
          },
          true,
        ),
      ).rejects.toBeInstanceOf(ConflictException);
    });
    it('claim creates outbox rows and returns only pending channels', async () => {
      tx.leadSubmission.createMany.mockResolvedValue({ count: 1 });
      tx.leadSubmission.findUnique.mockResolvedValue({
        payloadHash: siteInput.payload_hash,
        status: 'PROCESSING',
        leadId: null,
        fencingToken: 1,
      });
      tx.leadDeliveryOutbox.findMany.mockResolvedValue([
        { channel: 'participant_email' },
      ]);
      const result = await service.claimSiteSubmission({
        ...siteInput,
        delivery_channels: ['notify_email', 'participant_email', 'evil'],
      });
      expect(tx.leadDeliveryOutbox.createMany).toHaveBeenCalledWith(
        expect.objectContaining({ skipDuplicates: true }),
      );
      expect(result).toEqual(
        expect.objectContaining({
          state: 'owner',
          deliveries: ['participant_email'],
        }),
      );
    });
    it('records declined marketing consent with server version and evidence', async () => {
      tx.leadSubmission.createMany.mockResolvedValue({ count: 1 });
      tx.leadSubmission.findUnique.mockResolvedValue({
        payloadHash: siteInput.payload_hash,
        status: 'PROCESSING',
        leadId: null,
        fencingToken: 1,
      });
      tx.lead.findUnique.mockResolvedValue({
        id: 'lead-1',
        submissionKey: siteInput.client_submission_id,
        email: 'ruan@example.com',
        phoneE164: '+5531999999999',
      });
      await service.claimSiteSubmission({
        ...siteInput,
        consent: {
          granted: true,
          marketing_opt_in: false,
          text_version: 'forged-v99',
        },
        consent_evidence: { ip_hash: 'a'.repeat(64), user_agent: 'test' },
      });
      const calls = tx.leadConsentEvent.createMany.mock
        .calls as unknown as Array<[{ data: Array<Record<string, unknown>> }]>;
      const events = calls.flatMap((c) => c[0].data);
      expect(
        events.some(
          (e) =>
            e.action === 'DECLINED' &&
            e.policyVersion === 'marketing-v1' &&
            typeof e.evidenceHash === 'string',
        ),
      ).toBe(true);
      expect(events.some((e) => e.policyVersion === 'forged-v99')).toBe(false);
    });
    it('declined marketing consent revokes a previous grant', async () => {
      tx.leadSubmission.createMany.mockResolvedValue({ count: 1 });
      tx.leadSubmission.findUnique.mockResolvedValue({
        payloadHash: siteInput.payload_hash,
        status: 'PROCESSING',
        leadId: null,
        fencingToken: 1,
        createdAt: new Date(),
      });
      tx.lead.findMany.mockResolvedValue([
        {
          id: 'lead-existing',
          email: 'ruan@example.com',
          phoneE164: '+5531999999999',
          marketingConsentAt: new Date(),
        },
      ]);
      await service.claimSiteSubmission(siteInput);
      expect(tx.lead.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'lead-existing' },
          data: { marketingConsentAt: null },
        }),
      );
    });
    it('recoverOutbox claims stale submissions with a new fencing token', async () => {
      tx.leadSubmission.findMany.mockResolvedValue([
        {
          submissionKey: siteInput.client_submission_id,
          status: 'FAILED',
          fencingToken: 3,
          deliveryPayload: { nome: 'Ruan', email: 'ruan@example.com' },
          deliveries: [
            { channel: 'notify_email', status: 'SENT' },
            { channel: 'participant_email', status: 'FAILED' },
          ],
        },
      ]);
      tx.leadSubmission.updateMany.mockResolvedValue({ count: 1 });
      const result = await service.recoverOutbox(10);
      expect(result.items).toHaveLength(1);
      expect(result.items[0].fencingToken).toBe(4);
      expect(result.items[0].deliveries).toEqual(['participant_email']);
      expect(result.items[0].payload).toEqual(
        expect.objectContaining({ email: 'ruan@example.com' }),
      );
    });
    it('claim with email only does not mutate or revoke an existing lead (IDOR)', async () => {
      tx.leadSubmission.createMany.mockResolvedValue({ count: 1 });
      tx.leadSubmission.findUnique.mockResolvedValue({
        payloadHash: siteInput.payload_hash,
        status: 'PROCESSING',
        leadId: null,
        fencingToken: 1,
        createdAt: new Date(),
      });
      tx.lead.findMany.mockResolvedValue([
        {
          id: 'lead-existing',
          email: 'ruan@example.com',
          phoneE164: null,
          marketingConsentAt: new Date(),
        },
      ]);
      const result = await service.claimSiteSubmission(siteInput);
      expect(result.state).toBe('owner');
      expect(tx.lead.updateMany).not.toHaveBeenCalled();
      expect(tx.leadConsentEvent.createMany).not.toHaveBeenCalled();
    });
    it('stale marketing replay does not write a new consent event', async () => {
      tx.leadSubmission.createMany.mockResolvedValue({ count: 1 });
      tx.leadSubmission.findUnique.mockResolvedValue({
        payloadHash: siteInput.payload_hash,
        status: 'PROCESSING',
        leadId: null,
        fencingToken: 1,
        createdAt: new Date('2026-12-01T00:00:00Z'),
      });
      tx.lead.findMany.mockResolvedValue([
        {
          id: 'lead-existing',
          email: 'ruan@example.com',
          phoneE164: '+5531999999999',
        },
      ]);
      tx.leadConsentEvent.findFirst.mockResolvedValue({
        occurredAt: new Date('2026-12-20T00:00:00Z'),
      });
      await service.claimSiteSubmission({
        ...siteInput,
        consent: { granted: true, marketing_opt_in: true },
      });
      const calls = tx.leadConsentEvent.createMany.mock
        .calls as unknown as Array<[{ data: Array<Record<string, unknown>> }]>;
      const events = calls.flatMap((c) => c[0].data);
      expect(events.some((e) => e.purpose === 'MARKETING_COMMUNICATION')).toBe(
        false,
      );
    });
    it('recoverOutbox completes all-SENT in place without returning PII payload', async () => {
      tx.leadSubmission.findMany.mockResolvedValue([
        {
          submissionKey: siteInput.client_submission_id,
          status: 'FAILED',
          fencingToken: 3,
          leaseToken: '8d4e5a80-3a70-4b9d-9c33-8fdbda7e6a12',
          attempts: 2,
          deliveryPayload: { nome: 'Ruan', email: 'ruan@example.com' },
          deliveries: [
            {
              channel: 'notify_email',
              status: 'SENT',
              nextAttemptAt: new Date(),
            },
          ],
        },
      ]);
      tx.leadSubmission.updateMany.mockResolvedValue({ count: 1 });
      const result = await service.recoverOutbox(10);
      expect(result.items).toHaveLength(0);
      const updateCalls = tx.leadSubmission.updateMany.mock
        .calls as unknown as Array<[{ data: { status?: string } }]>;
      expect(updateCalls[0][0].data.status).toBe('COMPLETED');
    });
    it('canonicalPhone collapses a duplicated BR country code', () => {
      expect(canonicalPhone('+55 55 31 99999-9999')).toBe('+5531999999999');
      expect(canonicalPhone('+5531999999999')).toBe('+5531999999999');
    });
    it('webhook nonce is accepted exactly once', async () => {
      prisma.leadWebhookNonce.createMany
        .mockResolvedValueOnce({ count: 1 })
        .mockResolvedValueOnce({ count: 0 });
      prisma.leadWebhookNonce.deleteMany.mockResolvedValue({ count: 0 });
      await expect(service.registerWebhookNonce('n-1')).resolves.toBe(true);
      await expect(service.registerWebhookNonce('n-1')).resolves.toBe(false);
    });
  });

  it('capture does not expose or mutate an existing lead on email-only IDOR', async () => {
    tx.lead.findMany.mockResolvedValue([
      {
        id: 'lead-9',
        submissionKey: '11111111-1111-4111-8111-111111111111',
        email: 'ruan@example.com',
        emailCanonical: 'ruan@example.com',
        phoneE164: '+5531888888888',
        contactChannel: 'EMAIL',
        marketingConsentAt: new Date(),
      },
    ]);
    await expect(
      service.capture({
        ...validInput,
        phoneE164: undefined,
        marketingConsent: false,
        contactChannel: 'EMAIL',
      }),
    ).resolves.toEqual({ status: 'RECEIVED' });
    expect(tx.leadConsentEvent.createMany).not.toHaveBeenCalled();
    expect(tx.leadFollowUp.createMany).not.toHaveBeenCalled();
  });
});
