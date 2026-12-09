import { BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../../shared/infrastructure/prisma/prisma.service';
import { LeadAdminController } from './lead-admin.controller';

describe('LeadAdminController', () => {
  const prisma = {
    lead: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
    },
    $transaction: jest.fn(),
  };
  const leadFollowUps = { cancelPendingForLead: jest.fn() };
  const controller = new LeadAdminController(
    prisma as unknown as PrismaService,
    leadFollowUps as never,
  );

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.lead.findMany.mockResolvedValue([]);
    prisma.lead.findUnique.mockResolvedValue({
      id: 'lead-1',
      status: 'NEW',
    });
    prisma.$transaction.mockImplementation(
      async (callback: (transaction: typeof prisma) => Promise<unknown>) =>
        callback(prisma),
    );
    leadFollowUps.cancelPendingForLead.mockResolvedValue(0);
    prisma.lead.update.mockResolvedValue({
      id: 'lead-1',
      status: 'CONTACTED',
      updatedAt: new Date('2026-11-25T12:00:00.000Z'),
    });
  });

  it('lists recent leads with a bounded result set and minimal CRM fields', async () => {
    await expect(controller.list()).resolves.toEqual([]);
    expect(prisma.lead.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        orderBy: { createdAt: 'desc' },
        take: 100,
        // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
        select: expect.objectContaining({
          id: true,
          name: true,
          email: true,
          phoneE164: true,
          campaign: true,
          status: true,
        }),
      }),
    );
  });

  it('scores and routes leads using explicit qualification only', async () => {
    prisma.lead.findMany.mockResolvedValue([
      {
        id: 'lead-review',
        status: 'QUALIFIED',
        source: 'whatsapp',
        qualificationData: {
          goal: 'HYPERTROPHY',
          modality: 'GYM',
          experience: 'BEGINNER',
          frequency: '3x_WEEK',
          availability: 'EVENING',
          obstacle: 'HEALTH_REVIEW_REQUIRED',
        },
        createdAt: new Date('2026-11-25T12:00:00.000Z'),
      },
      {
        id: 'lead-new',
        status: 'NEW',
        source: 'landing_page',
        qualificationData: null,
        createdAt: new Date('2026-11-25T11:00:00.000Z'),
      },
    ]);
    const result = (await controller.list()) as Array<{
      id: string;
      scoring: { queue: string; band: string; score: number };
    }>;
    expect(result.map((lead) => lead.id)).toEqual(['lead-review', 'lead-new']);
    expect(result[0].scoring).toMatchObject({
      queue: 'HUMAN_REVIEW',
      band: 'REVIEW',
    });
    expect(result[1].scoring).toMatchObject({ queue: 'NURTURE', score: 0 });
  });

  it('filters by a validated distribution queue', async () => {
    prisma.lead.findMany.mockResolvedValue([
      {
        id: 'lead-new',
        status: 'NEW',
        source: 'landing_page',
        qualificationData: null,
        createdAt: new Date(),
      },
    ]);
    await expect(controller.list(undefined, 'READY')).resolves.toEqual([]);
    await expect(controller.list(undefined, 'UNKNOWN')).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it('filters by a valid pipeline status', async () => {
    await controller.list('QUALIFIED');
    expect(prisma.lead.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { status: 'QUALIFIED' } }),
    );
  });

  it('rejects invalid status filters', async () => {
    await expect(controller.list('UNKNOWN')).rejects.toBeInstanceOf(
      BadRequestException,
    );
    expect(prisma.lead.findMany).not.toHaveBeenCalled();
  });

  it('cancels pending follow-ups when an internal status update converts a lead', async () => {
    prisma.lead.findUnique.mockResolvedValue({
      id: 'lead-1',
      status: 'QUALIFIED',
    });
    prisma.lead.update.mockResolvedValue({
      id: 'lead-1',
      status: 'CONVERTED',
      updatedAt: new Date(),
    });

    await controller.updateStatus('lead-1', { status: 'CONVERTED' });

    expect(leadFollowUps.cancelPendingForLead).toHaveBeenCalledWith(
      prisma,
      'lead-1',
    );
  });

  it('updates a lead pipeline status', async () => {
    await expect(
      controller.updateStatus('8d4e5a80-3a70-4b9d-9c33-8fdbda7e6a12', {
        status: 'CONTACTED',
      }),
    ).resolves.toMatchObject({ id: 'lead-1', status: 'CONTACTED' });
    expect(prisma.lead.update).toHaveBeenCalledWith({
      where: { id: '8d4e5a80-3a70-4b9d-9c33-8fdbda7e6a12' },
      data: { status: 'CONTACTED' },
      select: { id: true, status: true, updatedAt: true },
    });
  });

  it('rejects extra fields in lead status updates', async () => {
    await expect(
      controller.updateStatus('8d4e5a80-3a70-4b9d-9c33-8fdbda7e6a12', {
        status: 'CONTACTED',
        source: 'forged',
      } as never),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('rejects invalid pipeline transitions', async () => {
    await expect(
      controller.updateStatus('8d4e5a80-3a70-4b9d-9c33-8fdbda7e6a12', {
        status: 'DELETED',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.lead.update).not.toHaveBeenCalled();
  });
});
