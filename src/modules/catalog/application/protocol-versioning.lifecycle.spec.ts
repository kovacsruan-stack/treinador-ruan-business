import { BadRequestException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../../shared/infrastructure/prisma/prisma.service';
import { ProtocolVersioningService } from './protocol-versioning.service';

describe('ProtocolVersioningService lifecycle and access safety', () => {
  function createService(txOverrides: Record<string, unknown> = {}) {
    const tx = {
      protocol: {
        update: jest.fn().mockResolvedValue({ id: 'legacy-protocol' }),
      },
      protocolVersion: {
        aggregate: jest.fn().mockResolvedValue({ _max: { version: 3 } }),
        create: jest.fn().mockResolvedValue({
          id: 'version-4',
          seriesId: 'series-1',
          version: 4,
        }),
        findUnique: jest.fn(),
        update: jest.fn(),
        updateMany: jest.fn(),
      },
      auditLog: { create: jest.fn().mockResolvedValue({ id: 'audit-1' }) },
      product: { findUnique: jest.fn() },
      stripeSubscription: { findFirst: jest.fn() },
      productProtocolAccess: { findFirst: jest.fn() },
      customerProtocolAccess: {
        upsert: jest.fn().mockResolvedValue({ id: 'access-1' }),
      },
      ...txOverrides,
    };
    const transaction = jest
      .fn()
      .mockImplementation(
        async (callback: (transaction: typeof tx) => Promise<unknown>) =>
          callback(tx),
      );
    const prisma = {
      protocolSeries: {
        findUnique: jest.fn().mockResolvedValue({ id: 'series-1' }),
        findMany: jest.fn(),
      },
      protocol: {
        update: jest.fn().mockResolvedValue({ id: 'legacy-protocol' }),
      },
      protocolVersion: {
        aggregate: jest.fn(),
        findUnique: jest.fn(),
        update: jest.fn(),
      },
      $transaction: transaction,
    } as unknown as PrismaService;

    return {
      service: new ProtocolVersioningService(prisma),
      prisma,
      tx,
      transaction,
    };
  }

  it('calculates and creates the next protocol version inside a serializable transaction', async () => {
    const { service, prisma, tx, transaction } = createService();

    await expect(
      service.createVersion('series-1', {
        name: '  Hipertrofia ABC v4  ',
        description: '  Atualização técnica  ',
        mfitAccessUrl: 'https://desafio.mfitpersonal.com.br/desafio/abc4',
      }),
    ).resolves.toMatchObject({
      id: 'version-4',
      version: 4,
    });

    expect(
      (prisma.protocolVersion.aggregate as jest.Mock).mock.calls,
    ).toHaveLength(0);
    expect(tx.protocolVersion.aggregate).toHaveBeenCalledWith({
      where: { seriesId: 'series-1' },
      _max: { version: true },
    });
    expect(tx.protocolVersion.create).toHaveBeenCalledWith({
      data: {
        seriesId: 'series-1',
        version: 4,
        name: 'Hipertrofia ABC v4',
        description: 'Atualização técnica',
        mfitAccessUrl: 'https://desafio.mfitpersonal.com.br/desafio/abc4',
        reviewStatus: 'PENDING',
        status: 'DRAFT',
        isCurrent: false,
      },
    });
    expect(tx.auditLog.create).toHaveBeenCalledTimes(1);
    expect(transaction).toHaveBeenCalledTimes(1);
  });

  it.each([
    'https://user:password@desafio.mfitpersonal.com.br/desafio/abc',
    'https://desafio.mfitpersonal.com.br:8443/desafio/abc',
    'http://desafio.mfitpersonal.com.br/desafio/abc',
    'https://attacker.example/desafio/abc',
  ])('rejects unsafe MFIT URL %s before accessing persistence', async (url) => {
    const { service, prisma } = createService();

    await expect(
      service.createVersion('series-1', {
        name: 'Versão insegura',
        mfitAccessUrl: url,
      }),
    ).rejects.toThrow(BadRequestException);

    expect(
      (prisma.protocolSeries.findUnique as jest.Mock).mock.calls,
    ).toHaveLength(0);
  });

  it('rejects version creation for a missing series', async () => {
    const { service, prisma } = createService();
    (prisma.protocolSeries.findUnique as jest.Mock).mockResolvedValue(null);

    await expect(
      service.createVersion('missing-series', {
        name: 'Versão',
        mfitAccessUrl: 'https://desafio.mfitpersonal.com.br/desafio/abc',
      }),
    ).rejects.toThrow(NotFoundException);
  });

  it('does not publish a version until its review status is approved', async () => {
    const tx = {
      protocol: {
        update: jest.fn().mockResolvedValue({ id: 'legacy-protocol' }),
      },
      protocolVersion: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'version-1',
          seriesId: 'series-1',
          reviewStatus: 'PENDING',
          status: 'DRAFT',
          mfitAccessUrl: 'https://desafio.mfitpersonal.com.br/desafio/abc',
          series: {},
        }),
        updateMany: jest.fn(),
        update: jest.fn(),
      },
      customerProtocolAccess: {
        findMany: jest.fn(),
        update: jest.fn(),
        upsert: jest.fn(),
      },
      auditLog: { create: jest.fn() },
    };
    const { service, transaction } = createService({
      protocolVersion: tx.protocolVersion,
      customerProtocolAccess: tx.customerProtocolAccess,
      auditLog: tx.auditLog,
    });

    await expect(service.publishVersion('version-1')).rejects.toThrow(
      BadRequestException,
    );
    expect(tx.protocolVersion.updateMany).not.toHaveBeenCalled();
    expect(tx.protocolVersion.update).not.toHaveBeenCalled();
    expect(tx.auditLog.create).not.toHaveBeenCalled();
    expect(transaction).toHaveBeenCalledTimes(1);
  });

  it('blocks Club track enrollment when no unblocked active subscription exists', async () => {
    const tx = {
      product: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'club-1',
          stripePriceId: 'price-club',
        }),
      },
      stripeSubscription: { findFirst: jest.fn().mockResolvedValue(null) },
      productProtocolAccess: { findFirst: jest.fn() },
      customerProtocolAccess: { upsert: jest.fn() },
    };
    const { service } = createService({
      product: tx.product,
      stripeSubscription: tx.stripeSubscription,
      productProtocolAccess: tx.productProtocolAccess,
      customerProtocolAccess: tx.customerProtocolAccess,
    });

    await expect(
      service.startClubTrack('customer-1', 'HYPERTROPHY'),
    ).rejects.toThrow(BadRequestException);

    expect(tx.stripeSubscription.findFirst).toHaveBeenCalledWith({
      // Jest matcher typings expose asymmetric matchers as any; suppress only this assertion line.
      // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
      where: expect.objectContaining({
        customerId: 'customer-1',
        stripePriceId: 'price-club',
        status: { in: ['active', 'trialing'] },
        accessBlockedAt: null,
      }),
    });
    expect(tx.productProtocolAccess.findFirst).not.toHaveBeenCalled();
    expect(tx.customerProtocolAccess.upsert).not.toHaveBeenCalled();
  });

  it('blocks Premium protocol assignment when no unblocked active subscription exists', async () => {
    const tx = {
      product: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'premium-1',
          stripePriceId: 'price-premium',
        }),
      },
      stripeSubscription: { findFirst: jest.fn().mockResolvedValue(null) },
      protocol: {
        update: jest.fn().mockResolvedValue({ id: 'legacy-protocol' }),
      },
      protocolVersion: { findUnique: jest.fn() },
      customerProtocolAccess: { upsert: jest.fn() },
    };
    const { service } = createService({
      product: tx.product,
      stripeSubscription: tx.stripeSubscription,
      protocolVersion: tx.protocolVersion,
      customerProtocolAccess: tx.customerProtocolAccess,
    });

    await expect(
      service.assignPremiumProtocol('customer-1', 'version-1'),
    ).rejects.toThrow(BadRequestException);

    expect(tx.stripeSubscription.findFirst).toHaveBeenCalledWith({
      // Jest matcher typings expose asymmetric matchers as any; suppress only this assertion line.
      // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
      where: expect.objectContaining({
        customerId: 'customer-1',
        stripePriceId: 'price-premium',
        status: { in: ['active', 'trialing'] },
        accessBlockedAt: null,
      }),
    });
    expect(tx.protocolVersion.findUnique).not.toHaveBeenCalled();
    expect(tx.customerProtocolAccess.upsert).not.toHaveBeenCalled();
  });

  it('starts a Club track with the current published and approved version for an unblocked subscriber', async () => {
    const tx = {
      product: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'club-1',
          stripePriceId: 'price-club',
        }),
      },
      stripeSubscription: {
        findFirst: jest.fn().mockResolvedValue({ id: 'subscription-1' }),
      },
      productProtocolAccess: {
        findFirst: jest.fn().mockResolvedValue({
          seriesId: 'series-1',
          series: { versions: [{ id: 'version-1' }] },
        }),
      },
      customerProtocolAccess: {
        upsert: jest
          .fn()
          .mockResolvedValue({ id: 'access-1', status: 'ACTIVE' }),
      },
    };
    const { service } = createService({
      product: tx.product,
      stripeSubscription: tx.stripeSubscription,
      productProtocolAccess: tx.productProtocolAccess,
      customerProtocolAccess: tx.customerProtocolAccess,
    });

    await expect(
      service.startClubTrack('customer-1', 'HYPERTROPHY'),
    ).resolves.toEqual({ id: 'access-1', status: 'ACTIVE' });

    expect(tx.productProtocolAccess.findFirst).toHaveBeenCalledWith({
      where: { productId: 'club-1', trackKey: 'HYPERTROPHY', sequence: 1 },
      include: {
        series: {
          include: {
            versions: {
              where: {
                isCurrent: true,
                status: 'PUBLISHED',
                reviewStatus: 'APPROVED',
              },
            },
          },
        },
      },
    });

    expect(tx.customerProtocolAccess.upsert).toHaveBeenCalledWith({
      where: {
        customerId_protocolVersionId: {
          customerId: 'customer-1',
          protocolVersionId: 'version-1',
        },
      },
      create: {
        customerId: 'customer-1',
        seriesId: 'series-1',
        protocolVersionId: 'version-1',
        productId: 'club-1',
        source: 'CLUB_TRAIL',
        autoUpdate: true,
        status: 'ACTIVE',
      },
      update: {
        status: 'ACTIVE',
        autoUpdate: true,
        supersededAt: null,
      },
    });
  });

  it('assigns a current published and approved protocol to an active Premium subscriber', async () => {
    const tx = {
      product: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'premium-1',
          stripePriceId: 'price-premium',
        }),
      },
      stripeSubscription: {
        findFirst: jest.fn().mockResolvedValue({ id: 'subscription-1' }),
      },
      protocol: {
        update: jest.fn().mockResolvedValue({ id: 'legacy-protocol' }),
      },
      protocolVersion: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'version-1',
          seriesId: 'series-1',
          status: 'PUBLISHED',
          isCurrent: true,
          reviewStatus: 'APPROVED',
        }),
      },
      customerProtocolAccess: {
        upsert: jest.fn().mockResolvedValue({ id: 'premium-access' }),
      },
    };
    const { service } = createService({
      product: tx.product,
      stripeSubscription: tx.stripeSubscription,
      protocolVersion: tx.protocolVersion,
      customerProtocolAccess: tx.customerProtocolAccess,
    });

    await expect(
      service.assignPremiumProtocol('customer-1', 'version-1'),
    ).resolves.toEqual({ id: 'premium-access' });

    expect(tx.customerProtocolAccess.upsert).toHaveBeenCalledWith({
      where: {
        customerId_protocolVersionId: {
          customerId: 'customer-1',
          protocolVersionId: 'version-1',
        },
      },
      create: {
        customerId: 'customer-1',
        seriesId: 'series-1',
        protocolVersionId: 'version-1',
        productId: 'premium-1',
        source: 'PREMIUM_MANUAL',
        autoUpdate: false,
        status: 'ACTIVE',
      },
      update: {
        status: 'ACTIVE',
        autoUpdate: false,
        supersededAt: null,
      },
    });
  });

  it('publishes an approved version and migrates active auto-updating Club assignments', async () => {
    const publishedVersion = {
      id: 'version-2',
      seriesId: 'series-1',
      version: 2,
      reviewStatus: 'APPROVED',
      mfitAccessUrl: 'https://desafio.mfitpersonal.com.br/desafio/abc-v2',
    };
    const tx = {
      protocol: {
        update: jest.fn().mockResolvedValue({ id: 'legacy-protocol' }),
      },
      protocolVersion: {
        findUnique: jest.fn().mockResolvedValue({
          ...publishedVersion,
          status: 'DRAFT',
          isCurrent: false,
          series: {},
        }),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        update: jest.fn().mockResolvedValue({
          ...publishedVersion,
          status: 'PUBLISHED',
          isCurrent: true,
        }),
      },
      customerProtocolAccess: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'old-access',
            customerId: 'customer-1',
            seriesId: 'series-1',
            productId: 'club-1',
          },
        ]),
        update: jest.fn().mockResolvedValue({ id: 'old-access' }),
        upsert: jest.fn().mockResolvedValue({ id: 'new-access' }),
      },
      auditLog: { create: jest.fn().mockResolvedValue({ id: 'audit-1' }) },
    };
    const { service } = createService({
      protocolVersion: tx.protocolVersion,
      customerProtocolAccess: tx.customerProtocolAccess,
      auditLog: tx.auditLog,
    });

    await expect(service.publishVersion('version-2')).resolves.toEqual({
      version: {
        ...publishedVersion,
        status: 'PUBLISHED',
        isCurrent: true,
      },
      clubAssignmentsUpdated: 1,
    });

    expect(tx.protocolVersion.updateMany).toHaveBeenCalledWith({
      where: { seriesId: 'series-1', isCurrent: true },
      data: { isCurrent: false },
    });
    expect(tx.customerProtocolAccess.update).toHaveBeenCalledWith({
      where: { id: 'old-access' },
      data: {
        status: 'SUPERSEDED',
        // Jest matcher typings expose asymmetric matchers as any; suppress only this assertion line.
        // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
        supersededAt: expect.any(Date),
      },
    });
    expect(tx.customerProtocolAccess.upsert).toHaveBeenCalledWith({
      where: {
        customerId_protocolVersionId: {
          customerId: 'customer-1',
          protocolVersionId: 'version-2',
        },
      },
      create: {
        customerId: 'customer-1',
        seriesId: 'series-1',
        protocolVersionId: 'version-2',
        productId: 'club-1',
        status: 'ACTIVE',
        source: 'CLUB_TRAIL',
        autoUpdate: true,
      },
      update: {
        status: 'ACTIVE',
        autoUpdate: true,
        supersededAt: null,
      },
    });
    expect(tx.auditLog.create).toHaveBeenCalledTimes(1);
  });

  it('rejects publishing a version that is not a draft', async () => {
    const tx = {
      protocolVersion: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'version-already-published',
          seriesId: 'series-1',
          reviewStatus: 'APPROVED',
          status: 'PUBLISHED',
          mfitAccessUrl: 'https://desafio.mfitpersonal.com.br/desafio/abc',
          series: {},
          legacyProtocol: null,
        }),
        updateMany: jest.fn(),
        update: jest.fn(),
      },
      customerProtocolAccess: {
        findMany: jest.fn(),
        update: jest.fn(),
        upsert: jest.fn(),
      },
      auditLog: { create: jest.fn() },
    };
    const { service } = createService({
      protocolVersion: tx.protocolVersion,
      customerProtocolAccess: tx.customerProtocolAccess,
      auditLog: tx.auditLog,
    });

    await expect(
      service.publishVersion('version-already-published'),
    ).rejects.toThrow('rascunho');
    expect(tx.protocolVersion.updateMany).not.toHaveBeenCalled();
    expect(tx.protocolVersion.update).not.toHaveBeenCalled();
  });
  it('blocks legacy publication until every session mapping is coach-approved', async () => {
    const tx = {
      protocolVersion: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'version-legacy',
          seriesId: 'series-legacy',
          version: 1,
          reviewStatus: 'APPROVED',
          mfitAccessUrl: 'https://desafio.mfitpersonal.com.br/desafio/fullbody',
          status: 'DRAFT',
          isCurrent: false,
          series: {
            objective: 'HYPERTROPHY',
            trainingLocation: 'GYM',
            trainingSplit: 'ABCDE',
            trainingMethod: 'TRADITIONAL',
            prescriptionProfile: 'STANDARD',
          },
          legacyProtocol: {
            id: 'legacy-protocol',
            code: 'HPA-999',
            reviewStatus: 'APPROVED',
            objective: 'HYPERTROPHY',
            trainingLocation: 'GYM',
            trainingSplit: 'ABCDE',
            trainingMethod: 'TRADITIONAL',
            prescriptionProfile: 'STANDARD',
          },
        }),
        updateMany: jest.fn(),
        update: jest.fn(),
      },
      protocol: { update: jest.fn() },
      customerProtocolAccess: {
        findMany: jest.fn(),
        update: jest.fn(),
        upsert: jest.fn(),
      },
      auditLog: { create: jest.fn() },
    };
    const { service } = createService({
      protocolVersion: tx.protocolVersion,
      protocol: tx.protocol,
      customerProtocolAccess: tx.customerProtocolAccess,
      auditLog: tx.auditLog,
    });

    await expect(service.publishVersion('version-legacy')).rejects.toThrow(
      BadRequestException,
    );
    expect(tx.protocolVersion.updateMany).not.toHaveBeenCalled();
    expect(tx.protocolVersion.update).not.toHaveBeenCalled();
    expect(tx.protocol.update).not.toHaveBeenCalled();
    expect(tx.auditLog.create).not.toHaveBeenCalled();
  });

  it('rejects publishing when legacy protocol classification diverges from the approved catalog', async () => {
    const tx = {
      protocolVersion: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'version-cas',
          seriesId: 'series-cas',
          reviewStatus: 'APPROVED',
          status: 'DRAFT',
          mfitAccessUrl: 'https://desafio.mfitpersonal.com.br/desafio/cas',
          series: {
            objective: 'HYPERTROPHY',
            trainingLocation: 'GYM',
            trainingSplit: 'ABC',
            trainingMethod: 'TRADITIONAL',
            prescriptionProfile: 'STANDARD',
          },
          legacyProtocol: {
            id: 'legacy-cas',
            code: 'CAS-001',
            reviewStatus: 'APPROVED',
            objective: 'HYPERTROPHY',
            trainingLocation: 'GYM',
            trainingSplit: 'ABC',
            trainingMethod: 'TRADITIONAL',
            prescriptionProfile: 'STANDARD',
          },
        }),
        updateMany: jest.fn(),
        update: jest.fn(),
      },
      protocol: { update: jest.fn() },
      customerProtocolAccess: {
        findMany: jest.fn(),
        update: jest.fn(),
        upsert: jest.fn(),
      },
      auditLog: { create: jest.fn() },
    };
    const { service } = createService({
      protocolVersion: tx.protocolVersion,
      protocol: tx.protocol,
      customerProtocolAccess: tx.customerProtocolAccess,
      auditLog: tx.auditLog,
    });

    await expect(service.publishVersion('version-cas')).rejects.toThrow(
      BadRequestException,
    );
    expect(tx.protocolVersion.updateMany).not.toHaveBeenCalled();
    expect(tx.protocolVersion.update).not.toHaveBeenCalled();
    expect(tx.protocol.update).not.toHaveBeenCalled();
  });
  it('reviews draft versions but rejects review changes after publication', async () => {
    const versionFindUnique = jest.fn().mockResolvedValue({
      id: 'version-1',
      status: 'DRAFT',
    });
    const versionUpdate = jest.fn().mockResolvedValue({
      id: 'version-1',
      reviewStatus: 'APPROVED',
    });
    const prisma = {
      protocol: {
        update: jest.fn().mockResolvedValue({ id: 'legacy-protocol' }),
      },
      protocolVersion: {
        findUnique: versionFindUnique,
        update: versionUpdate,
      },
    } as unknown as PrismaService;
    const service = new ProtocolVersioningService(prisma);

    await expect(
      service.reviewVersion('version-1', 'APPROVED'),
    ).resolves.toEqual({ id: 'version-1', reviewStatus: 'APPROVED' });

    versionFindUnique.mockResolvedValueOnce({
      id: 'version-1',
      status: 'PUBLISHED',
    });
    await expect(
      service.reviewVersion('version-1', 'REJECTED'),
    ).rejects.toThrow(BadRequestException);
    expect(versionUpdate).toHaveBeenCalledTimes(1);
  });
});
