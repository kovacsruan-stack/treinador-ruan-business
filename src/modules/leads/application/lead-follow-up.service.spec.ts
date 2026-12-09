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

  it('rejects unexpected fields when scheduling a follow-up', async () => {
    await expect(
      service.schedule('lead-1', {
        scheduledAt: new Date(Date.now() + 60_000).toISOString(),
        status: 'COMPLETED',
      } as never),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('rejects unexpected fields when updating a follow-up', async () => {
    await expect(
      service.update('follow-up-1', {
        status: 'COMPLETED',
        leadId: 'another-lead',
      } as never),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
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

  it('requires an explicit ISO 8601 timezone for scheduled dates', async () => {
    await expect(
      service.schedule('lead-1', { scheduledAt: '2027-01-15T10:00:00' }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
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

  it('schedules an idempotent internal task when a checkout expires', async () => {
    tx.leadFollowUp.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null);

    await expect(
      service.scheduleCheckoutRecovery(tx as never, 'lead-1', 'order-123'),
    ).resolves.toEqual({ id: 'follow-up-1', scheduled: true });

    expect(tx.leadFollowUp.create).toHaveBeenCalledWith(
      expect.objectContaining({
        // Jest asymmetric matcher typings expose any for nested payloads.
        // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
        data: expect.objectContaining({
          leadId: 'lead-1',
          sequence: 1,
          channel: 'WHATSAPP',
          status: 'PENDING',
          idempotencyKey: 'checkout:order-123:lead-recovery',
          // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
          note: expect.stringContaining('Revisão humana'),
          // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
          scheduledAt: expect.any(Date),
        }),
        select: { id: true },
      }),
    );
    expect(tx.auditLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        // Jest asymmetric matcher typings expose any for nested payloads.
        // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
        data: expect.objectContaining({
          action: 'CHECKOUT_RECOVERY_TASK_SCHEDULED',
          entityType: 'LeadFollowUp',
        }),
      }),
    );
  });

  it('does not create duplicate checkout recovery tasks', async () => {
    tx.leadFollowUp.findFirst.mockResolvedValueOnce({ id: 'existing-task' });

    await expect(
      service.scheduleCheckoutRecovery(tx as never, 'lead-1', 'order-123'),
    ).resolves.toEqual({ id: 'existing-task', scheduled: false });

    expect(tx.leadFollowUp.create).not.toHaveBeenCalled();
  });

  it('does not create checkout recovery tasks without a selected contact channel', async () => {
    tx.lead.findUnique.mockResolvedValue({
      id: 'lead-1',
      status: 'NEW',
      contactChannel: null,
    });

    await expect(
      service.scheduleCheckoutRecovery(tx as never, 'lead-1', 'order-123'),
    ).resolves.toBeNull();

    expect(tx.leadFollowUp.create).not.toHaveBeenCalled();
  });

  it('does not create checkout recovery tasks for converted or lost leads', async () => {
    tx.lead.findUnique.mockResolvedValue({
      id: 'lead-1',
      status: 'CONVERTED',
      contactChannel: 'WHATSAPP',
    });

    await expect(
      service.scheduleCheckoutRecovery(tx as never, 'lead-1', 'order-123'),
    ).resolves.toBeNull();

    expect(tx.leadFollowUp.findFirst).not.toHaveBeenCalled();
    expect(tx.leadFollowUp.create).not.toHaveBeenCalled();
  });

  it('reuses an existing pending lead task instead of creating a second one', async () => {
    tx.leadFollowUp.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: 'existing-pending-task' });

    await expect(
      service.scheduleCheckoutRecovery(tx as never, 'lead-1', 'order-123'),
    ).resolves.toEqual({ id: 'existing-pending-task', scheduled: false });

    expect(tx.leadFollowUp.create).not.toHaveBeenCalled();
  });

  it('returns not found when updating a missing task', async () => {
    tx.leadFollowUp.findUnique.mockResolvedValue(null);
    await expect(
      service.update('missing', { status: 'COMPLETED' }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});
