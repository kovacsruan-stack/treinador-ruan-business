import {
  EssentialTriageStatus as PrismaEssentialTriageStatus,
  OrderStatus,
} from '@prisma/client';
import { PrismaService } from '../../../shared/infrastructure/prisma/prisma.service';
import { PrismaEssentialTriageRepository } from './prisma-essential-triage.repository';

describe('PrismaEssentialTriageRepository safe protocol assignment', () => {
  function setup(options?: {
    orderStatus?: OrderStatus;
    productLinks?: unknown[];
  }) {
    const submission = {
      id: 'triage-id',
      orderId: 'order-id',
      customerId: 'customer-id',
      answers: {
        objective: 'HYPERTROPHY',
        trainingLocation: 'GYM',
        experience: 'BEGINNER',
        trainingDays: 3,
        preferredSplit: 'FULL_BODY',
      },
      status: PrismaEssentialTriageStatus.AWAITING_PROTOCOL,
      createdAt: new Date('2026-11-24T12:00:00.000Z'),
      selectedProtocol: null,
    };
    const tx = {
      order: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'order-id',
          customerId: 'customer-id',
          status: options?.orderStatus ?? OrderStatus.PAID,
          items: [
            {
              productId: 'product-id',
              productCodeSnapshot: 'TREINO-ESSENCIAL',
            },
          ],
        }),
      },
      essentialTriageSubmission: {
        findUnique: jest.fn().mockResolvedValue(submission),
        update: jest.fn(),
      },
      productProtocolAccess: {
        findMany: jest.fn().mockResolvedValue(options?.productLinks ?? []),
      },
      customerProtocolAccess: {
        upsert: jest.fn().mockResolvedValue({}),
        findFirst: jest.fn().mockResolvedValue({ id: 'active-access-1' }),
      },
      journey: { updateMany: jest.fn().mockResolvedValue({ count: 1 }) },
      auditLog: { create: jest.fn().mockResolvedValue({}) },
    };
    const prisma = {
      $transaction: jest
        .fn()
        .mockImplementation(
          async (callback: (client: typeof tx) => Promise<unknown>) =>
            callback(tx),
        ),
    } as unknown as PrismaService;

    return { repository: new PrismaEssentialTriageRepository(prisma), tx };
  }

  it('does not assign a protocol that is not linked to the purchased Essential product', async () => {
    const { repository, tx } = setup();

    await expect(
      repository.assignPublishedProtocol('order-id', 'EMG-003'),
    ).rejects.toThrow('única correspondência elegível');

    expect(tx.productProtocolAccess.findMany).toHaveBeenCalledWith({
      where: { productId: 'product-id' },
      // Jest's asymmetric matcher is typed as any; suppress only this matcher assignment.
      // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
      include: expect.any(Object),
    });
    expect(tx.customerProtocolAccess.upsert).not.toHaveBeenCalled();
    expect(tx.essentialTriageSubmission.update).not.toHaveBeenCalled();
  });

  it('does not match protocols for an unpaid order', async () => {
    const { repository, tx } = setup({ orderStatus: OrderStatus.PENDING });

    await expect(
      repository.assignPublishedProtocol('order-id', 'EMG-003'),
    ).rejects.toThrow('pagamento confirmado');

    expect(tx.productProtocolAccess.findMany).not.toHaveBeenCalled();
    expect(tx.customerProtocolAccess.upsert).not.toHaveBeenCalled();
  });
});
