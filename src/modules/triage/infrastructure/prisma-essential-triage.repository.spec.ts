import { Prisma } from '@prisma/client';
import {
  ProtocolObjective,
  TrainingLocation,
  TrainingSplit,
} from '../../catalog/domain/catalog.types';
import {
  BusinessRuleError,
  ResourceConflictError,
} from '../../../shared/domain/application-error';
import { PrismaService } from '../../../shared/infrastructure/prisma/prisma.service';
import {
  EssentialTriageAnswers,
  EssentialTrainingExperience,
} from '../domain/essential-triage.policy';
import { PrismaEssentialTriageRepository } from './prisma-essential-triage.repository';

describe('PrismaEssentialTriageRepository', () => {
  const answers: EssentialTriageAnswers = {
    objective: ProtocolObjective.HYPERTROPHY,
    trainingLocation: TrainingLocation.GYM,
    experience: EssentialTrainingExperience.BEGINNER,
    trainingDays: 3,
    preferredSplit: TrainingSplit.ABC,
  };

  function createRepository(options?: {
    order?: Record<string, unknown> | null;
    existing?: Record<string, unknown> | null;
    protocol?: Record<string, unknown> | null;
    created?: Record<string, unknown>;
    activeEntitlement?: boolean;
  }) {
    const order =
      options?.order === undefined
        ? {
            id: 'order-1',
            customerId: 'customer-1',
            status: 'PAID',
            items: [
              {
                productId: 'product-essential',
                productCodeSnapshot: 'TREINO-ESSENCIAL',
              },
            ],
          }
        : options.order;
    const existing = options?.existing ?? null;
    const protocol =
      options?.protocol === undefined
        ? {
            id: 'protocol-1',
            code: 'HPA-001',
            versions: [
              {
                id: 'version-1',
                seriesId: 'series-1',
                mfitAccessUrl:
                  'https://desafio.mfitpersonal.com.br/desafio/abc',
              },
            ],
          }
        : options.protocol;
    const created = options?.created ?? {
      id: 'submission-1',
      orderId: 'order-1',
      customerId: 'customer-1',
      status: 'AWAITING_PROTOCOL',
      createdAt: new Date('2026-11-24T12:00:00.000Z'),
      selectedProtocol: null,
    };

    const tx = {
      order: { findUnique: jest.fn().mockResolvedValue(order) },
      essentialTriageSubmission: {
        findUnique: jest.fn().mockResolvedValue(existing),
        create: jest.fn().mockResolvedValue(created),
        update: jest
          .fn()
          .mockResolvedValue({ ...created, selectedProtocol: null }),
      },
      protocol: { findFirst: jest.fn().mockResolvedValue(protocol) },
      productProtocolAccess: { findMany: jest.fn().mockResolvedValue([]) },
      customerProtocolAccess: {
        upsert: jest.fn().mockResolvedValue({}),
        findFirst: jest
          .fn()
          .mockResolvedValue(
            options?.activeEntitlement === false
              ? null
              : { id: 'active-access-1' },
          ),
      },
      journey: { updateMany: jest.fn().mockResolvedValue({ count: 1 }) },
      auditLog: { create: jest.fn().mockResolvedValue({}) },
    };
    const transaction = jest
      .fn()
      .mockImplementation(
        async (callback: (client: typeof tx) => Promise<unknown>) =>
          callback(tx),
      );
    const findConcurrent = jest.fn().mockResolvedValue(null);
    const prisma = {
      $transaction: transaction,
      essentialTriageSubmission: { findUnique: findConcurrent },
    } as unknown as PrismaService;

    return {
      repository: new PrismaEssentialTriageRepository(prisma),
      tx,
      transaction,
      findConcurrent,
    };
  }

  it('persists experience and exact training days without granting access', async () => {
    const { repository, tx, transaction } = createRepository();

    await expect(
      repository.submitForPaidOrder('order-1', answers),
    ).resolves.toEqual({
      id: 'submission-1',
      orderId: 'order-1',
      customerId: 'customer-1',
      status: 'AWAITING_PROTOCOL',
      selectedProtocolCode: null,
      createdAt: new Date('2026-11-24T12:00:00.000Z'),
    });

    expect(transaction).toHaveBeenCalledTimes(1);
    expect(tx.protocol.findFirst).not.toHaveBeenCalled();
    // Jest's mock call tuple is any-typed; this assertion inspects the captured Prisma payload only.
    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-member-access
    const persisted = tx.essentialTriageSubmission.create.mock.calls[0][0];
    // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
    expect(persisted.data.answers).toEqual(
      expect.objectContaining({
        experience: 'BEGINNER',
        trainingDays: 3,
      }),
    );
    // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
    expect(persisted.data.status).toBe('AWAITING_PROTOCOL');
    // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
    expect(persisted.data.selectedProtocolId).toBeNull();
    expect(tx.auditLog.create).toHaveBeenCalledWith({
      // Jest matcher typings expose asymmetric matchers as any; suppress only this assertion line.
      // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
      data: expect.objectContaining({
        action: 'ESSENTIAL_TRIAGE_SUBMITTED',
        entityId: 'submission-1',
        // Jest matcher typings expose asymmetric matchers as any; suppress only this assertion line.
        // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
        metadata: expect.objectContaining({
          accessGranted: false,
          experience: 'BEGINNER',
          trainingDays: 3,
        }),
      }),
    });
  });

  it('rejects missing, unpaid and non-Essential orders before matching protocols', async () => {
    const missing = createRepository({ order: null });
    await expect(
      missing.repository.submitForPaidOrder('missing', answers),
    ).rejects.toThrow('Pedido');
    expect(missing.tx.protocol.findFirst).not.toHaveBeenCalled();

    const unpaid = createRepository({
      order: {
        id: 'order-2',
        customerId: 'customer-1',
        status: 'PENDING',
        items: [],
      },
    });
    await expect(
      unpaid.repository.submitForPaidOrder('order-2', answers),
    ).rejects.toBeInstanceOf(BusinessRuleError);
    expect(unpaid.tx.protocol.findFirst).not.toHaveBeenCalled();

    const wrongProduct = createRepository({
      order: {
        id: 'order-3',
        customerId: 'customer-1',
        status: 'PAID',
        items: [{ productId: 'other', productCodeSnapshot: 'CLUBE' }],
      },
    });
    await expect(
      wrongProduct.repository.submitForPaidOrder('order-3', answers),
    ).rejects.toBeInstanceOf(BusinessRuleError);
    expect(wrongProduct.tx.protocol.findFirst).not.toHaveBeenCalled();
  });

  it('stores an awaiting-protocol triage without granting access when no eligible protocol exists', async () => {
    const { repository, tx } = createRepository({
      protocol: null,
      created: {
        id: 'submission-pending',
        orderId: 'order-1',
        customerId: 'customer-1',
        status: 'AWAITING_PROTOCOL',
        createdAt: new Date('2026-11-24T12:00:00.000Z'),
        selectedProtocol: null,
      },
    });

    await expect(
      repository.submitForPaidOrder('order-1', answers),
    ).resolves.toMatchObject({
      status: 'AWAITING_PROTOCOL',
      selectedProtocolCode: null,
    });

    expect(tx.customerProtocolAccess.upsert).not.toHaveBeenCalled();
    expect(tx.auditLog.create).toHaveBeenCalledTimes(2);
  });

  it.each([
    'https://user:password@desafio.mfitpersonal.com.br/desafio/abc',
    'https://desafio.mfitpersonal.com.br:8443/desafio/abc',
    'http://desafio.mfitpersonal.com.br/desafio/abc',
    'https://attacker.example/desafio/abc',
  ])('does not grant access for an unsafe MFIT URL %s', async (url) => {
    const { repository, tx } = createRepository({
      protocol: {
        id: 'protocol-1',
        code: 'HPA-001',
        versions: [
          { id: 'version-1', seriesId: 'series-1', mfitAccessUrl: url },
        ],
      },
      created: {
        id: 'submission-pending',
        orderId: 'order-1',
        customerId: 'customer-1',
        status: 'AWAITING_PROTOCOL',
        createdAt: new Date(),
        selectedProtocol: null,
      },
    });

    await repository.submitForPaidOrder('order-1', answers);

    expect(tx.essentialTriageSubmission.create).toHaveBeenCalledWith(
      expect.objectContaining({
        // Jest matcher typings expose asymmetric matchers as any; suppress only this assertion line.
        // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
        data: expect.objectContaining({
          status: 'AWAITING_PROTOCOL',
          selectedProtocolId: null,
        }),
      }),
    );
    expect(tx.customerProtocolAccess.upsert).not.toHaveBeenCalled();
  });

  it('returns an existing submission when the same answers are replayed', async () => {
    const existing = {
      id: 'submission-existing',
      orderId: 'order-1',
      customerId: 'customer-1',
      answers,
      status: 'MATCHED',
      createdAt: new Date(),
      selectedProtocol: { code: 'HPA-001' },
    };
    const { repository, tx } = createRepository({ existing });

    await expect(
      repository.submitForPaidOrder('order-1', answers),
    ).resolves.toMatchObject({
      id: 'submission-existing',
      selectedProtocolCode: 'HPA-001',
    });

    expect(tx.protocol.findFirst).not.toHaveBeenCalled();
    expect(tx.essentialTriageSubmission.create).not.toHaveBeenCalled();
    // Jest's asymmetric matcher values are typed as any; scope suppression to assertions only.
    /* eslint-disable @typescript-eslint/no-unsafe-assignment */
    expect(tx.journey.updateMany).toHaveBeenCalledWith({
      where: { orderId: 'order-1', status: 'PENDING' },
      data: expect.objectContaining({
        status: 'ACTIVE',
        startedAt: expect.any(Date),
      }),
    });
    expect(tx.auditLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ action: 'ESSENTIAL_JOURNEY_ACTIVATED' }),
    });
    /* eslint-enable @typescript-eslint/no-unsafe-assignment */
  });

  it('does not reactivate a journey when the matched entitlement is no longer active', async () => {
    const existing = {
      id: 'submission-existing',
      orderId: 'order-1',
      customerId: 'customer-1',
      answers,
      status: 'MATCHED',
      createdAt: new Date(),
      selectedProtocol: { code: 'HPA-001' },
    };
    const { repository, tx } = createRepository({
      existing,
      activeEntitlement: false,
    });

    await repository.submitForPaidOrder('order-1', answers);

    expect(tx.customerProtocolAccess.findFirst).toHaveBeenCalledWith({
      where: {
        customerId: 'customer-1',
        productId: 'product-essential',
        status: 'ACTIVE',
        source: 'ESSENTIAL_PURCHASE',
      },
      select: { id: true },
    });
    expect(tx.journey.updateMany).not.toHaveBeenCalled();
  });

  it('retries automatic matching for a pending replay without duplicating pending audit events', async () => {
    const existing = {
      id: 'submission-pending',
      orderId: 'order-1',
      customerId: 'customer-1',
      answers,
      status: 'AWAITING_PROTOCOL',
      createdAt: new Date(),
      selectedProtocol: null,
    };
    const { repository, tx } = createRepository({ existing });

    await expect(
      repository.submitForPaidOrder('order-1', answers),
    ).resolves.toMatchObject({
      id: 'submission-pending',
      status: 'AWAITING_PROTOCOL',
    });

    expect(tx.productProtocolAccess.findMany).toHaveBeenCalledTimes(1);
    expect(tx.auditLog.create).not.toHaveBeenCalled();
    expect(tx.customerProtocolAccess.upsert).not.toHaveBeenCalled();
  });
  it('rejects a replay that changes the answers for the same order', async () => {
    const { repository } = createRepository({
      existing: {
        id: 'submission-existing',
        orderId: 'order-1',
        customerId: 'customer-1',
        answers,
        status: 'MATCHED',
        createdAt: new Date(),
        selectedProtocol: { code: 'HPA-001' },
      },
    });

    await expect(
      repository.submitForPaidOrder('order-1', {
        ...answers,
        preferredSplit: TrainingSplit.ABCD,
      }),
    ).rejects.toBeInstanceOf(ResourceConflictError);
  });

  it('maps a concurrent identical submission to the existing record after a unique conflict', async () => {
    const concurrent = {
      id: 'submission-concurrent',
      orderId: 'order-1',
      customerId: 'customer-1',
      answers: {
        objective: answers.objective,
        trainingLocation: answers.trainingLocation,
        experience: answers.experience,
        trainingDays: answers.trainingDays,
        preferredSplit: answers.preferredSplit,
      },
      status: 'AWAITING_PROTOCOL',
      createdAt: new Date(),
      selectedProtocol: null,
    };
    const { repository, transaction, findConcurrent } = createRepository();
    transaction.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('Unique conflict', {
        code: 'P2002',
        clientVersion: 'test',
      }),
    );
    findConcurrent.mockResolvedValue(concurrent);

    await expect(
      repository.submitForPaidOrder('order-1', answers),
    ).resolves.toMatchObject({
      id: 'submission-concurrent',
      status: 'AWAITING_PROTOCOL',
      selectedProtocolCode: null,
    });
    expect(findConcurrent).toHaveBeenCalledTimes(1);
  });
});
