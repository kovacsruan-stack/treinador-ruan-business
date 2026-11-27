import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../../shared/infrastructure/prisma/prisma.service';
import { LeadFollowUpService } from './lead-follow-up.service';

describe('LeadFollowUpService', () => {
  const tx = {
    lead: { findUnique: jest.fn() },
    leadFollowUp: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      aggregate: jest.fn(),
      create: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
    },
    auditLog: { create: jest.fn() },
  };
  const prisma = {
    leadFollowUp: { findMany: jest.fn() },
    $transaction: jest.fn(),
  };
  const service = new LeadFollowUpService(prisma as unknown as PrismaService);

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.$transaction.mockImplementation(
      async (callback: (transaction: typeof tx) => Promise<unknown>) =>
        callback(tx),
    );
    tx.lead.findUnique.mockResolvedValue({
      id: 'lead-1',
      status: 'NEW',
      contactChannel: 'WHATSAPP',
    });
    tx.leadFollowUp.findFirst.mockResolvedValue(null);
    tx.leadFollowUp.aggregate.mockResolvedValue({ _max: { sequence: 0 } });
    tx.leadFollowUp.create.mockResolvedValue({ id: 'follow-up-1' });
    tx.leadFollowUp.findUnique.mockResolvedValue({
      id: 'follow-up-1',
      leadId: 'lead-1',
      status: 'PENDING',
      lead: { status: 'NEW' },
    });
    tx.leadFollowUp.update.mockResolvedValue({
      id: 'follow-up-1',
      status: 'COMPLETED',
    });
    tx.leadFollowUp.updateMany.mockResolvedValue({ count: 2 });
    tx.auditLog.create.mockResolvedValue({ id: 'audit-1' });
  });

  it('lists only a bounded, ordered status queue', async () => {
    prisma.leadFollowUp.findMany.mockResolvedValue([]);
    await expect(service.list('PENDING')).resolves.toEqual([]);
    expect(prisma.leadFollowUp.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { status: 'PENDING' },
        take: 100,
        orderBy: [{ scheduledAt: 'asc' }, { createdAt: 'asc' }],
      }),
    );
  });

  it('rejects unknown queue filters', async () => {
    await expect(service.list('UNKNOWN')).rejects.toBeInstanceOf(
      BadRequestException,
    );
    expect(prisma.leadFollowUp.findMany).not.toHaveBeenCalled();
  });

  it('schedules one idempotent internal task for the selected channel', async () => {
    const scheduledAt = new Date(Date.now() + 60_000).toISOString();
    await expect(
      service.schedule('lead-1', { scheduledAt, note: 'Retorno solicitado' }),
    ).resolves.toMatchObject({ id: 'follow-up-1' });

    expect(tx.leadFollowUp.create).toHaveBeenCalledWith(
      expect.objectContaining({
        // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
        data: expect.objectContaining({
          leadId: 'lead-1',
          sequence: 1,
          channel: 'WHATSAPP',
          status: 'PENDING',
          idempotencyKey: 'lead:lead-1:follow-up:1',
        }),
      }),
    );
    expect(tx.auditLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
        data: expect.objectContaining({
          action: 'LEAD_FOLLOW_UP_SCHEDULED',
        }),
      }),
    );
  });

  it('rejects duplicate pending tasks', async () => {
    tx.leadFollowUp.findFirst.mockResolvedValue({ id: 'existing' });
    await expect(
      service.schedule('lead-1', {
        scheduledAt: new Date(Date.now() + 60_000).toISOString(),
      }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(tx.leadFollowUp.create).not.toHaveBeenCalled();
  });

  it('does not schedule a task without an explicitly selected channel', async () => {
    tx.lead.findUnique.mockResolvedValue({
      id: 'lead-1',
      status: 'NEW',
      contactChannel: null,
    });
    await expect(
      service.schedule('lead-1', {
        scheduledAt: new Date(Date.now() + 60_000).toISOString(),
      }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(tx.leadFollowUp.create).not.toHaveBeenCalled();
  });

  it('does not schedule follow-ups for converted or lost leads', async () => {
    tx.lead.findUnique.mockResolvedValue({
      id: 'lead-1',
      status: 'CONVERTED',
      contactChannel: 'WHATSAPP',
    });
    await expect(
      service.schedule('lead-1', {
        scheduledAt: new Date(Date.now() + 60_000).toISOString(),
      }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('rejects invalid and non-future schedule dates', async () => {
    await expect(
      service.schedule('lead-1', { scheduledAt: 'not-a-date' }),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(
      service.schedule('lead-1', {
        scheduledAt: new Date(Date.now() - 60_000).toISOString(),
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('marks a pending task complete and audits the action', async () => {
    await expect(
      service.update('follow-up-1', { status: 'COMPLETED' }),
    ).resolves.toMatchObject({ status: 'COMPLETED' });
    expect(tx.leadFollowUp.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'follow-up-1' },
        // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
        data: expect.objectContaining({
          status: 'COMPLETED',
          // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
          completedAt: expect.any(Date),
        }),
      }),
    );
    expect(tx.auditLog.create).toHaveBeenCalled();
  });

  it('cancels rather than completing a task when its lead has already converted', async () => {
    tx.leadFollowUp.findUnique.mockResolvedValue({
      id: 'follow-up-1',
      leadId: 'lead-1',
      status: 'PENDING',
      lead: { status: 'CONVERTED' },
    });
    await service.update('follow-up-1', { status: 'COMPLETED' });
    expect(tx.leadFollowUp.update).toHaveBeenCalledWith(
      expect.objectContaining({
        // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
        data: expect.objectContaining({
          status: 'CANCELED',
          // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
          canceledAt: expect.any(Date),
        }),
      }),
    );
  });

  it('requires a new future date to reschedule a task', async () => {
    await expect(
      service.update('follow-up-1', { status: 'PENDING' }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('cancels all pending tasks when a lead enters a terminal status', async () => {
    await expect(
      service.cancelPendingForLead(tx as never, 'lead-1'),
    ).resolves.toBe(2);
    expect(tx.leadFollowUp.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { leadId: 'lead-1', status: 'PENDING' },
        // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
        data: expect.objectContaining({
          status: 'CANCELED',
          // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
          canceledAt: expect.any(Date),
        }),
      }),
    );
  });

  it('returns not found when updating a missing task', async () => {
    tx.leadFollowUp.findUnique.mockResolvedValue(null);
    await expect(
      service.update('missing', { status: 'COMPLETED' }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});
