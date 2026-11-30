import { Prisma } from '@prisma/client';
import {
  ResourceConflictError,
  ResourceNotFoundError,
} from '../../../shared/domain/application-error';
import { PrismaService } from '../../../shared/infrastructure/prisma/prisma.service';
import { PrismaCatalogRepository } from './prisma-catalog.repository';

describe('PrismaCatalogRepository', () => {
  const now = new Date('2026-11-24T12:00:00.000Z');

  function createRepository() {
    const productCreate = jest.fn();
    const productFindUnique = jest.fn();
    const productFindMany = jest.fn();
    const productUpdate = jest.fn();
    const protocolCreate = jest.fn();
    const protocolFindUnique = jest.fn();
    const protocolFindMany = jest.fn();
    const protocolUpdate = jest.fn();
    const productProtocolCreate = jest.fn();
    const productProtocolDelete = jest.fn();
    const challengeCreate = jest.fn();
    const challengeFindMany = jest.fn();
    const challengeUpdate = jest.fn();
    const prisma = {
      product: {
        create: productCreate,
        findUnique: productFindUnique,
        findMany: productFindMany,
        update: productUpdate,
      },
      protocol: {
        create: protocolCreate,
        findUnique: protocolFindUnique,
        findMany: protocolFindMany,
        update: protocolUpdate,
      },
      productProtocol: {
        create: productProtocolCreate,
        delete: productProtocolDelete,
      },
      mfitChallenge: {
        create: challengeCreate,
        findMany: challengeFindMany,
        update: challengeUpdate,
      },
    } as unknown as PrismaService;

    return {
      repository: new PrismaCatalogRepository(prisma),
      productCreate,
      productFindUnique,
      productFindMany,
      productUpdate,
      protocolCreate,
      protocolFindUnique,
      protocolFindMany,
      protocolUpdate,
      productProtocolCreate,
      productProtocolDelete,
      challengeCreate,
      challengeFindMany,
      challengeUpdate,
    };
  }

  function productRow() {
    return {
      id: 'product-1',
      code: 'TREINO-ESSENCIAL',
      name: 'Treino Essencial',
      description: null,
      price: new Prisma.Decimal('27.90'),
      billingType: 'ONE_TIME',
      billingInterval: null,
      currency: ' BRL ',
      stripeProductId: null,
      stripePriceId: null,
      status: 'DRAFT',
      createdAt: now,
      updatedAt: now,
      protocols: [
        {
          protocol: {
            id: 'protocol-1',
            code: 'HPA-001',
            name: 'Hipertrofia ABC',
            status: 'ACTIVE',
          },
        },
      ],
    };
  }

  function protocolRow() {
    return {
      id: 'protocol-1',
      code: 'HPA-001',
      name: 'Hipertrofia ABC',
      description: null,
      mfitAccessUrl: 'https://desafio.mfitpersonal.com.br/desafio/abc',
      objective: 'HYPERTROPHY',
      trainingLocation: 'GYM',
      trainingSplit: 'ABC',
      trainingMethod: 'TRADITIONAL',
      prescriptionProfile: 'STANDARD',
      reviewStatus: 'APPROVED',
      status: 'ACTIVE',
      createdAt: now,
      updatedAt: now,
    };
  }

  function challengeRow() {
    return {
      id: 'challenge-1',
      protocolId: 'protocol-1',
      name: 'Desafio 30 dias',
      url: 'https://desafio.mfitpersonal.com.br/desafio/abc',
      status: 'ACTIVE',
      accessNotes: null,
      startsAt: now,
      endsAt: null,
      createdAt: now,
      updatedAt: now,
    };
  }

  function prismaError(code: string) {
    return new Prisma.PrismaClientKnownRequestError('Prisma test error', {
      code,
      clientVersion: 'test',
    });
  }

  it('creates products with decimal prices and maps related protocols', async () => {
    const mocks = createRepository();
    mocks.productCreate.mockResolvedValue(productRow());

    await expect(
      mocks.repository.createProduct({
        code: 'TREINO-ESSENCIAL',
        name: 'Treino Essencial',
        price: '27.90',
      }),
    ).resolves.toEqual({
      id: 'product-1',
      code: 'TREINO-ESSENCIAL',
      name: 'Treino Essencial',
      description: null,
      price: '27.90',
      billingType: 'ONE_TIME',
      billingInterval: null,
      currency: 'BRL',
      stripeProductId: null,
      stripePriceId: null,
      status: 'DRAFT',
      createdAt: now,
      updatedAt: now,
      protocols: [
        {
          id: 'protocol-1',
          code: 'HPA-001',
          name: 'Hipertrofia ABC',
          status: 'ACTIVE',
        },
      ],
    });

    expect(mocks.productCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        // Jest matcher typings expose asymmetric matchers as any; suppress only this assertion line.
        // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
        data: expect.objectContaining({
          price: new Prisma.Decimal('27.90'),
          billingType: 'ONE_TIME',
          billingInterval: null,
          currency: 'BRL',
          status: 'DRAFT',
        }),
      }),
    );
  });

  it('maps missing and listed products', async () => {
    const mocks = createRepository();
    mocks.productFindUnique.mockResolvedValue(null);
    mocks.productFindMany.mockResolvedValue([productRow()]);

    await expect(
      mocks.repository.findProductById('missing'),
    ).resolves.toBeNull();
    await expect(mocks.repository.listProducts()).resolves.toHaveLength(1);
    expect(mocks.productFindMany).toHaveBeenCalledWith(
      expect.objectContaining({ orderBy: { createdAt: 'desc' } }),
    );
  });

  it('maps product uniqueness conflicts and updates decimal prices', async () => {
    const mocks = createRepository();
    mocks.productCreate.mockRejectedValue(prismaError('P2002'));

    await expect(
      mocks.repository.createProduct({
        code: 'DUPLICATE',
        name: 'Duplicado',
        price: '10.00',
      }),
    ).rejects.toBeInstanceOf(ResourceConflictError);

    mocks.productUpdate.mockResolvedValue(productRow());
    await mocks.repository.updateProduct('product-1', { price: '39.90' });
    expect(mocks.productUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'product-1' },
        // Jest matcher typings expose asymmetric matchers as any; suppress only this assertion line.
        // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
        data: expect.objectContaining({
          price: new Prisma.Decimal('39.90'),
        }),
      }),
    );
  });

  it('maps protocol records and selects only approved active protocols', async () => {
    const mocks = createRepository();
    mocks.protocolCreate.mockResolvedValue(protocolRow());
    mocks.protocolFindUnique.mockResolvedValue(protocolRow());
    mocks.protocolFindMany.mockResolvedValue([protocolRow()]);

    await expect(
      mocks.repository.createProtocol({
        code: 'HPA-001',
        name: 'Hipertrofia ABC',
      }),
    ).resolves.toMatchObject({
      id: 'protocol-1',
      objective: 'HYPERTROPHY',
      reviewStatus: 'APPROVED',
    });

    await expect(
      mocks.repository.findProtocolById('protocol-1'),
    ).resolves.toMatchObject({ id: 'protocol-1' });

    await expect(
      mocks.repository.findEligibleProtocols({
        objective: 'HYPERTROPHY',
        trainingLocation: 'GYM',
        trainingSplit: 'ABC',
      }),
    ).resolves.toHaveLength(1);

    expect(mocks.protocolFindMany).toHaveBeenCalledWith({
      where: {
        objective: 'HYPERTROPHY',
        trainingLocation: 'GYM',
        trainingSplit: 'ABC',
        prescriptionProfile: undefined,
        status: 'ACTIVE',
        reviewStatus: 'APPROVED',
        mfitAccessUrl: { startsWith: 'https://' },
      },
      orderBy: { code: 'asc' },
    });
  });

  it('maps protocol conflicts and missing protocol updates', async () => {
    const mocks = createRepository();
    mocks.protocolCreate.mockRejectedValue(prismaError('P2002'));

    await expect(
      mocks.repository.createProtocol({
        code: 'HPA-001',
        name: 'Hipertrofia',
      }),
    ).rejects.toBeInstanceOf(ResourceConflictError);

    mocks.protocolUpdate.mockRejectedValue(prismaError('P2025'));
    await expect(
      mocks.repository.updateProtocol('missing', { name: 'Novo nome' }),
    ).rejects.toBeInstanceOf(ResourceNotFoundError);
  });

  it('creates and deletes product-protocol associations with domain errors', async () => {
    const mocks = createRepository();
    mocks.productProtocolCreate.mockRejectedValue(prismaError('P2002'));

    await expect(
      mocks.repository.linkProtocol('product-1', 'protocol-1'),
    ).rejects.toBeInstanceOf(ResourceConflictError);

    mocks.productProtocolDelete.mockRejectedValue(prismaError('P2025'));
    await expect(
      mocks.repository.unlinkProtocol('product-1', 'protocol-1'),
    ).rejects.toBeInstanceOf(ResourceNotFoundError);
  });

  it('creates and lists MFIT challenges with typed status and dates', async () => {
    const mocks = createRepository();
    mocks.challengeCreate.mockResolvedValue(challengeRow());
    mocks.challengeFindMany.mockResolvedValue([challengeRow()]);

    await expect(
      mocks.repository.createChallenge('protocol-1', {
        name: 'Desafio 30 dias',
        url: 'https://desafio.mfitpersonal.com.br/desafio/abc',
      }),
    ).resolves.toMatchObject({
      id: 'challenge-1',
      status: 'ACTIVE',
      startsAt: now,
    });

    await expect(
      mocks.repository.listChallenges('protocol-1'),
    ).resolves.toHaveLength(1);
    expect(mocks.challengeFindMany).toHaveBeenCalledWith({
      where: { protocolId: 'protocol-1' },
      orderBy: { createdAt: 'desc' },
    });
  });

  it('maps missing challenge updates to a not-found error', async () => {
    const mocks = createRepository();
    mocks.challengeUpdate.mockRejectedValue(prismaError('P2025'));

    await expect(
      mocks.repository.updateChallenge('missing', { name: 'Atualizado' }),
    ).rejects.toBeInstanceOf(ResourceNotFoundError);
  });
});
