import { createHash, randomUUID } from 'node:crypto';
import { ConflictException } from '@nestjs/common';
import { PrismaService } from '../../../shared/infrastructure/prisma/prisma.service';
import { LeadService } from './lead.service';

const integrationEnabled = process.env.RUN_DB_INTEGRATION_TESTS === 'true';
// The integration runner sets RUN_DB_INTEGRATION_TESTS=true and refuses
// to run outside the isolated PostgreSQL database, so CI cannot pass
// by silently skipping this suite.
const integrationDescribe = integrationEnabled ? describe : describe.skip;

integrationDescribe('Lead submission PostgreSQL integration', () => {
  let prisma: PrismaService;
  let service: LeadService;
  const submissionKeys: string[] = [];
  const emails: string[] = [];
  const nonces: string[] = [];

  const input = (overrides: Record<string, unknown> = {}) => {
    const key = randomUUID();
    submissionKeys.push(key);
    const email = `it-${key.slice(0, 8)}@example.com`;
    emails.push(email);
    return {
      client_submission_id: key,
      payload_hash: createHash('sha256').update(key).digest('hex'),
      nome: 'Teste Integracao',
      email,
      whatsapp: '+553198' + key.replace(/\D/g, '').padEnd(7, '0').slice(0, 7),
      origem: 'comecar-onboarding',
      pagina: '/comecar/',
      questionario: { objetivo: 'Hipertrofia' },
      consent: { granted: true, marketing_opt_in: false },
      consent_evidence: { ip_hash: 'a'.repeat(64), user_agent: 'jest' },
      delivery_channels: ['participant_email'],
      utm_source: 'instagram',
      ...overrides,
    };
  };

  beforeAll(async () => {
    const databaseUrl = process.env.DATABASE_URL;
    if (!databaseUrl) throw new Error('DATABASE_URL is required.');
    const database = new URL(databaseUrl);
    if (
      !['localhost', '127.0.0.1'].includes(database.hostname) ||
      database.port !== '5432' ||
      database.pathname.replace(/^\//, '') !== 'treinador_ruan_test'
    )
      throw new Error(
        'Integration tests require localhost:5432/treinador_ruan_test.',
      );
    prisma = new PrismaService();
    await prisma.$connect();
    service = new LeadService(prisma);
  });

  afterAll(async () => {
    if (!prisma) return;
    await prisma.leadDeliveryOutbox.deleteMany({
      where: { submissionKey: { in: submissionKeys } },
    });
    await prisma.leadIdentityConflict.deleteMany({
      where: { submissionKey: { in: submissionKeys } },
    });
    await prisma.leadSubmission.deleteMany({
      where: { submissionKey: { in: submissionKeys } },
    });
    const leads = await prisma.lead.findMany({
      where: { email: { in: emails } },
      select: { id: true },
    });
    const leadIds = leads.map((l) => l.id);
    await prisma.leadConsentEvent.deleteMany({
      where: { leadId: { in: leadIds } },
    });
    await prisma.lead.deleteMany({ where: { id: { in: leadIds } } });
    await prisma.leadWebhookNonce.deleteMany({
      where: { nonce: { in: nonces } },
    });
    await prisma.$disconnect();
  });

  it('concurrent claim of same submission: one owner, one processing', async () => {
    const payload = input();
    const results = await Promise.all([
      service.claimSiteSubmission(payload),
      service.claimSiteSubmission(payload),
    ]);
    expect(results.map((r) => r.state).sort()).toEqual(['owner', 'processing']);
  });

  it('outbox blocks complete until delivery is marked sent; heartbeat extends lease', async () => {
    const payload = input();
    const claim = await service.claimSiteSubmission(payload);
    if (claim.state !== 'owner') throw new Error('expected owner');
    expect(claim.deliveries).toEqual(['participant_email']);
    const lease = {
      client_submission_id: payload.client_submission_id,
      lease_token: claim.leaseToken,
      fencing_token: claim.fencingToken,
    };
    await expect(
      service.finishSiteSubmission(lease, true),
    ).rejects.toBeInstanceOf(ConflictException);
    const beat = await service.heartbeatSiteSubmission(lease);
    expect(beat.leaseExpiresAt.getTime()).toBeGreaterThan(Date.now());
    await service.markDelivery(
      { ...lease, channel: 'participant_email' },
      true,
    );
    await expect(service.finishSiteSubmission(lease, true)).resolves.toEqual({
      state: 'completed',
    });
    // Duplicate claim after completion does not recreate deliveries.
    await expect(service.claimSiteSubmission(payload)).resolves.toEqual(
      expect.objectContaining({ state: 'completed', duplicate: true }),
    );
  });

  it('expired lease takeover only returns unsent channels', async () => {
    const payload = input({
      delivery_channels: ['notify_email', 'participant_email'],
    });
    const claim = await service.claimSiteSubmission(payload);
    if (claim.state !== 'owner') throw new Error('expected owner');
    await service.markDelivery(
      {
        client_submission_id: payload.client_submission_id,
        lease_token: claim.leaseToken,
        fencing_token: claim.fencingToken,
        channel: 'notify_email',
      },
      true,
    );
    await prisma.leadSubmission.update({
      where: { submissionKey: payload.client_submission_id },
      data: { leaseExpiresAt: new Date(Date.now() - 1000) },
    });
    const takeover = await service.claimSiteSubmission(payload);
    if (takeover.state !== 'owner') throw new Error('expected takeover');
    expect(takeover.deliveries).toEqual(['participant_email']);
    expect(takeover.fencingToken).toBeGreaterThan(claim.fencingToken);
  });

  it('records declined marketing consent with evidence and canonical identity reuse', async () => {
    const first = input({ email: 'it.canon+tag@gmail.com' });
    emails.push('it.canon+tag@gmail.com');
    const claim = await service.claimSiteSubmission(first);
    if (claim.state !== 'owner') throw new Error('expected owner');
    const events = await prisma.leadConsentEvent.findMany({
      where: { leadId: claim.leadId },
    });
    expect(
      events.some((e) => e.action === 'DECLINED' && e.evidenceHash !== null),
    ).toBe(true);
    const second = input({
      email: 'itcanon@gmail.com',
      whatsapp: first.whatsapp,
    });
    emails.push('itcanon@gmail.com');
    const reuse = await service.claimSiteSubmission(second);
    if (reuse.state !== 'owner') throw new Error('expected owner');
    expect(reuse.leadId).toBe(claim.leadId);
  });

  it('identity conflict is recorded for reconciliation, never merged', async () => {
    const a = input({ whatsapp: '+5531911111111' });
    const b = input({ whatsapp: '+5531922222222' });
    await service.claimSiteSubmission(a);
    await service.claimSiteSubmission(b);
    const clash = input({
      email: a.email,
      whatsapp: '+5531922222222',
    });
    await expect(service.claimSiteSubmission(clash)).resolves.toEqual(
      expect.objectContaining({ state: 'identity_conflict' }),
    );
    const recorded = await prisma.leadIdentityConflict.findMany({
      where: { submissionKey: clash.client_submission_id },
    });
    expect(recorded).toHaveLength(1);
    expect(recorded[0].status).toBe('OPEN');
  });

  it('recoverOutbox reclaims failed delivery and stale owner cannot mark', async () => {
    const payload = input();
    const claim = await service.claimSiteSubmission(payload);
    if (claim.state !== 'owner') throw new Error('expected owner');
    const lease = {
      client_submission_id: payload.client_submission_id,
      lease_token: claim.leaseToken,
      fencing_token: claim.fencingToken,
    };
    await service.markDelivery(
      { ...lease, channel: 'participant_email', error: 'provider_failed' },
      false,
    );
    await service.finishSiteSubmission(lease, false);
    await prisma.leadDeliveryOutbox.updateMany({
      where: { submissionKey: payload.client_submission_id },
      data: { nextAttemptAt: new Date(Date.now() - 1000) },
    });
    const recovered = await service.recoverOutbox(10);
    const item = recovered.items.find(
      (i) => i.client_submission_id === payload.client_submission_id,
    );
    if (!item) throw new Error('expected recovered item');
    expect(item.fencingToken).toBeGreaterThan(claim.fencingToken);
    expect(item.deliveries).toEqual(['participant_email']);
    await expect(
      service.markDelivery({ ...lease, channel: 'participant_email' }, true),
    ).rejects.toBeInstanceOf(ConflictException);
    await service.markDelivery(
      {
        client_submission_id: payload.client_submission_id,
        lease_token: item.leaseToken,
        fencing_token: item.fencingToken,
        channel: 'participant_email',
      },
      true,
    );
    await expect(
      service.finishSiteSubmission(
        {
          client_submission_id: payload.client_submission_id,
          lease_token: item.leaseToken,
          fencing_token: item.fencingToken,
        },
        true,
      ),
    ).resolves.toEqual({ state: 'completed' });
    const stored = await prisma.leadSubmission.findUnique({
      where: { submissionKey: payload.client_submission_id },
    });
    expect(stored?.deliveryPayload).toBeNull();
  });

  it('later declined marketing consent revokes the grant', async () => {
    const first = input({
      consent: { granted: true, marketing_opt_in: true },
    });
    const claim = await service.claimSiteSubmission(first);
    if (claim.state !== 'owner') throw new Error('expected owner');
    const second = input({
      email: first.email,
      whatsapp: first.whatsapp,
      consent: { granted: true, marketing_opt_in: false },
    });
    await service.claimSiteSubmission(second);
    const lead = await prisma.lead.findUnique({
      where: { id: claim.leadId },
    });
    expect(lead?.marketingConsentAt).toBeNull();
  });

  it('webhook nonce replay is rejected', async () => {
    const nonce = randomUUID();
    nonces.push(nonce);
    await expect(service.registerWebhookNonce(nonce)).resolves.toBe(true);
    await expect(service.registerWebhookNonce(nonce)).resolves.toBe(false);
  });
});
