import { CatalogRepository } from './catalog.repository';
import { CatalogService } from './catalog.service';

describe('CatalogService', () => {
  let repository: jest.Mocked<CatalogRepository>;
  let service: CatalogService;

  beforeEach(() => {
    repository = {
      createProduct: jest.fn(),
      findProductById: jest.fn(),
      listProducts: jest.fn(),
      updateProduct: jest.fn(),
      createProtocol: jest.fn(),
      findProtocolById: jest.fn(),
      listProtocols: jest.fn(),
      findEligibleProtocols: jest.fn(),
      updateProtocol: jest.fn(),
      linkProtocol: jest.fn(),
      unlinkProtocol: jest.fn(),
      createChallenge: jest.fn(),
      listChallenges: jest.fn(),
      updateChallenge: jest.fn(),
    };
    service = new CatalogService(repository);
  });

  it('rejects a product with a zero price', async () => {
    await expect(
      service.createProduct({
        code: 'EMG-001',
        name: 'Emagrecimento ABC',
        price: '0.00',
      }),
    ).rejects.toThrow(/precisa ser maior que zero/);
    expect(repository.createProduct.mock.calls).toHaveLength(0);
  });

  it('normalizes product code and name before persistence', async () => {
    repository.createProduct.mockResolvedValue({
      id: 'f6d1b0e2-06c8-4a8e-83cf-48e3a3cc2c30',
      code: 'EMG-001',
      name: 'Emagrecimento ABC',
      description: null,
      price: '27.90',
      currency: 'BRL',
      stripeProductId: null,
      stripePriceId: null,
      status: 'DRAFT' as never,
      createdAt: new Date(),
      updatedAt: new Date(),
      protocols: [],
    });
    await service.createProduct({
      code: 'emg-001',
      name: ' Emagrecimento ABC ',
      price: '27.90',
    });
    expect(repository.createProduct.mock.calls[0]?.[0]).toEqual(
      expect.objectContaining({
        code: 'EMG-001',
        name: 'Emagrecimento ABC',
        price: '27.90',
        currency: 'BRL',
      }),
    );
  });

  it('rejects non-HTTPS challenge links', async () => {
    repository.findProtocolById.mockResolvedValue({
      id: 'c1d1b0e2-06c8-4a8e-83cf-48e3a3cc2c30',
      code: 'HPA-001',
      name: 'Hipertrofia AdaptaÃƒÂ§ÃƒÂ£o ABC',
      description: null,
      version: 1,
      status: 'DRAFT' as never,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    await expect(
      service.createChallenge('c1d1b0e2-06c8-4a8e-83cf-48e3a3cc2c30', {
        name: 'Desafio de teste',
        url: 'http://example.com',
      }),
    ).rejects.toThrow('domínio oficial de desafios MFIT');
    expect(repository.createChallenge.mock.calls).toHaveLength(0);
  });
  it('rejects challenge links outside the official MFIT domain', async () => {
    repository.findProtocolById.mockResolvedValue({
      id: 'c1d1b0e2-06c8-4a8e-83cf-48e3a3cc2c30',
      code: 'HPA-001',
      name: 'Hipertrofia',
      description: null,
      mfitAccessUrl: null,
      objective: 'HYPERTROPHY' as never,
      trainingLocation: 'GYM' as never,
      trainingSplit: 'ABC' as never,
      trainingMethod: 'TRADITIONAL' as never,
      prescriptionProfile: 'ADAPTATION' as never,
      status: 'ACTIVE' as never,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    await expect(
      service.createChallenge('c1d1b0e2-06c8-4a8e-83cf-48e3a3cc2c30', {
        name: 'Link externo',
        url: 'https://attacker.example/challenge',
      }),
    ).rejects.toThrow('domínio oficial de desafios MFIT');
    expect(repository.createChallenge.mock.calls).toHaveLength(0);
  });

  it('rejects MFIT URLs with credentials or a custom port', async () => {
    repository.findProtocolById.mockResolvedValue({
      id: 'c1d1b0e2-06c8-4a8e-83cf-48e3a3cc2c30',
      code: 'HPA-001',
      name: 'Hipertrofia',
      description: null,
      mfitAccessUrl: null,
      objective: 'HYPERTROPHY' as never,
      trainingLocation: 'GYM' as never,
      trainingSplit: 'ABC' as never,
      trainingMethod: 'TRADITIONAL' as never,
      prescriptionProfile: 'ADAPTATION' as never,
      status: 'ACTIVE' as never,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    await expect(
      service.createChallenge('c1d1b0e2-06c8-4a8e-83cf-48e3a3cc2c30', {
        name: 'Link com credenciais',
        url: 'https://user:pass@desafio.mfitpersonal.com.br:8443/desafio/14ns',
      }),
    ).rejects.toThrow('domínio oficial de desafios MFIT');
    expect(repository.createChallenge.mock.calls).toHaveLength(0);
  });

  it('persists trainer-approved protocol classification metadata', async () => {
    const now = new Date();
    repository.createProtocol.mockResolvedValue({
      id: 'd1d1b0e2-06c8-4a8e-83cf-48e3a3cc2c30',
      code: 'EMG-003',
      name: 'Emagrecimento Fullbody',
      description: null,
      mfitAccessUrl: null,
      objective: 'CONDITIONING' as never,
      trainingLocation: 'GYM' as never,
      trainingSplit: 'FULL_BODY' as never,
      trainingMethod: 'MIXED' as never,
      prescriptionProfile: 'STANDARD' as never,
      reviewStatus: 'PENDING' as never,
      status: 'DRAFT' as never,
      createdAt: now,
      updatedAt: now,
    });

    await service.createProtocol({
      code: 'emg-003',
      name: ' Emagrecimento Fullbody ',
      objective: 'CONDITIONING' as never,
      trainingLocation: 'GYM' as never,
      trainingSplit: 'FULL_BODY' as never,
      trainingMethod: 'MIXED' as never,
      prescriptionProfile: 'STANDARD' as never,
      reviewStatus: 'PENDING' as never,
    });

    expect(repository.createProtocol.mock.calls[0]?.[0]).toEqual(
      expect.objectContaining({
        code: 'EMG-003',
        name: 'Emagrecimento Fullbody',
        objective: 'CONDITIONING',
        trainingSplit: 'FULL_BODY',
        reviewStatus: 'PENDING',
      }),
    );
  });
  it('selects the first deterministically ordered approved protocol', async () => {
    const selected = {
      id: 'd1d1b0e2-06c8-4a8e-83cf-48e3a3cc2c30',
      code: 'HPA-001',
      name: 'Hipertrofia ABC',
      description: null,
      mfitAccessUrl: 'https://desafio.mfitpersonal.com.br/desafio/14ns',
      objective: 'HYPERTROPHY' as never,
      trainingLocation: 'GYM' as never,
      trainingSplit: 'ABC' as never,
      trainingMethod: 'TRADITIONAL' as never,
      prescriptionProfile: 'ADAPTATION' as never,
      reviewStatus: 'APPROVED' as never,
      status: 'ACTIVE' as never,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    repository.findEligibleProtocols.mockResolvedValue([selected]);

    await expect(
      service.selectEligibleProtocol({
        objective: 'HYPERTROPHY' as never,
        trainingLocation: 'GYM' as never,
        trainingSplit: 'ABC' as never,
      }),
    ).resolves.toEqual(selected);
    expect(repository.findEligibleProtocols.mock.calls[0]?.[0]).toEqual({
      objective: 'HYPERTROPHY',
      trainingLocation: 'GYM',
      trainingSplit: 'ABC',
    });
  });

  it('does not select protocols when no approved eligible protocol exists', async () => {
    repository.findEligibleProtocols.mockResolvedValue([]);
    await expect(
      service.selectEligibleProtocol({
        objective: 'CONDITIONING' as never,
        trainingLocation: 'GYM' as never,
      }),
    ).rejects.toThrow(/Nenhum protocolo aprovado/);
  });

  it('rejects non-finite and negative product prices', async () => {
    await expect(
      service.createProduct({
        code: 'BAD-NAN',
        name: 'Plano',
        price: 'NaN',
      }),
    ).rejects.toThrow(/preço precisa ser maior que zero/);
    await expect(
      service.createProduct({
        code: 'BAD-NEGATIVE',
        name: 'Plano',
        price: '-1.00',
      }),
    ).rejects.toThrow(/preço precisa ser maior que zero/);

    expect(repository.createProduct.mock.calls).toHaveLength(0);
  });

  it('delegates product listing and rejects missing products', async () => {
    repository.listProducts.mockResolvedValue([]);
    await expect(service.listProducts()).resolves.toEqual([]);
    expect(repository.listProducts.mock.calls).toHaveLength(1);

    repository.findProductById.mockResolvedValue(null);
    await expect(service.getProduct('missing')).rejects.toThrow('Produto');
  });

  it('normalizes product updates after verifying the product exists', async () => {
    repository.findProductById.mockResolvedValue({ id: 'product-1' } as never);
    repository.updateProduct.mockResolvedValue({ id: 'product-1' } as never);

    await service.updateProduct('product-1', {
      code: ' clube-ruan ',
      name: ' Clube Ruan ',
      price: '39.90',
      currency: 'brl',
    });

    expect(repository.updateProduct.mock.calls[0]?.[0]).toBe('product-1');
    expect(repository.updateProduct.mock.calls[0]?.[1]).toEqual(
      expect.objectContaining({
        code: 'CLUBE-RUAN',
        name: 'Clube Ruan',
        price: '39.90',
        currency: 'BRL',
      }),
    );
  });

  it('rejects updates for missing products before writing', async () => {
    repository.findProductById.mockResolvedValue(null);

    await expect(
      service.updateProduct('missing', { name: 'Novo nome' }),
    ).rejects.toThrow('Produto');
    expect(repository.updateProduct.mock.calls).toHaveLength(0);
  });

  it('normalizes protocol fields and rejects unsafe protocol access URLs', async () => {
    repository.createProtocol.mockResolvedValue({ id: 'protocol-1' } as never);

    await service.createProtocol({
      code: ' hpa-001 ',
      name: ' Hipertrofia ABC ',
      mfitAccessUrl: ' https://desafio.mfitpersonal.com.br/desafio/abc ',
    });

    expect(repository.createProtocol.mock.calls[0]?.[0]).toEqual(
      expect.objectContaining({
        code: 'HPA-001',
        name: 'Hipertrofia ABC',
        mfitAccessUrl: 'https://desafio.mfitpersonal.com.br/desafio/abc',
      }),
    );

    await expect(
      service.createProtocol({
        code: 'HPA-002',
        name: 'Link inválido',
        mfitAccessUrl: 'https://attacker.example/path',
      }),
    ).rejects.toThrow('domínio oficial de desafios MFIT');
  });

  it('delegates protocol listing and rejects missing protocols', async () => {
    repository.listProtocols.mockResolvedValue([]);
    await expect(service.listProtocols()).resolves.toEqual([]);
    expect(repository.listProtocols.mock.calls).toHaveLength(1);

    repository.findProtocolById.mockResolvedValue(null);
    await expect(service.getProtocol('missing')).rejects.toThrow('Protocolo');
  });

  it('normalizes protocol updates and preserves an omitted MFIT URL', async () => {
    repository.findProtocolById.mockResolvedValue({
      id: 'protocol-1',
    } as never);
    repository.updateProtocol.mockResolvedValue({ id: 'protocol-1' } as never);

    await service.updateProtocol('protocol-1', {
      code: ' hpa-001 ',
      name: ' Hipertrofia ',
    });

    expect(repository.updateProtocol.mock.calls[0]?.[1]).toEqual(
      expect.objectContaining({
        code: 'HPA-001',
        name: 'Hipertrofia',
        mfitAccessUrl: undefined,
      }),
    );
  });

  it('links and unlinks protocols only when both records exist', async () => {
    repository.findProductById.mockResolvedValue({ id: 'product-1' } as never);
    repository.findProtocolById.mockResolvedValue({
      id: 'protocol-1',
    } as never);

    await expect(
      service.linkProtocolToProduct('product-1', 'protocol-1'),
    ).resolves.toEqual({ success: true });
    await expect(
      service.unlinkProtocolFromProduct('product-1', 'protocol-1'),
    ).resolves.toEqual({ success: true });

    expect(repository.linkProtocol.mock.calls).toEqual([
      ['product-1', 'protocol-1'],
    ]);
    expect(repository.unlinkProtocol.mock.calls).toEqual([
      ['product-1', 'protocol-1'],
    ]);
  });

  it('rejects challenge periods where the end is not after the start', async () => {
    repository.findProtocolById.mockResolvedValue({
      id: 'protocol-1',
    } as never);
    const startsAt = new Date('2026-12-01T00:00:00.000Z');
    const endsAt = new Date('2026-12-01T00:00:00.000Z');

    await expect(
      service.createChallenge('protocol-1', {
        name: 'Desafio',
        url: 'https://desafio.mfitpersonal.com.br/desafio/abc',
        startsAt,
        endsAt,
      }),
    ).rejects.toThrow('data final do desafio precisa ser posterior');
    expect(repository.createChallenge.mock.calls).toHaveLength(0);
  });

  it('creates and lists valid MFIT challenges', async () => {
    repository.findProtocolById.mockResolvedValue({
      id: 'protocol-1',
    } as never);
    repository.createChallenge.mockResolvedValue({
      id: 'challenge-1',
    } as never);
    repository.listChallenges.mockResolvedValue([]);

    await expect(
      service.createChallenge('protocol-1', {
        name: '  Desafio 30 dias ',
        url: ' https://desafio.mfitpersonal.com.br/desafio/abc ',
      }),
    ).resolves.toEqual({ id: 'challenge-1' });

    expect(repository.createChallenge.mock.calls[0]?.[1]).toEqual(
      expect.objectContaining({
        name: 'Desafio 30 dias',
        url: 'https://desafio.mfitpersonal.com.br/desafio/abc',
      }),
    );
    await expect(service.listChallenges('protocol-1')).resolves.toEqual([]);
  });

  it('rejects updates for missing challenges and invalid updated periods', async () => {
    repository.findProtocolById.mockResolvedValue({
      id: 'protocol-1',
    } as never);
    repository.listChallenges.mockResolvedValue([]);

    await expect(
      service.updateChallenge('protocol-1', 'missing', {
        url: 'https://desafio.mfitpersonal.com.br/desafio/abc',
      }),
    ).rejects.toThrow('Desafio MFIT');

    repository.listChallenges.mockResolvedValue([
      {
        id: 'challenge-1',
        startsAt: new Date('2026-12-01T00:00:00.000Z'),
        endsAt: new Date('2026-12-10T00:00:00.000Z'),
      },
    ] as never);

    await expect(
      service.updateChallenge('protocol-1', 'challenge-1', {
        endsAt: new Date('2026-11-30T00:00:00.000Z'),
      }),
    ).rejects.toThrow('data final do desafio precisa ser posterior');
    expect(repository.updateChallenge.mock.calls).toHaveLength(0);
  });

  it('skips legacy protocols with unsafe MFIT URLs and selects the next safe candidate', async () => {
    const unsafe = {
      id: 'protocol-unsafe',
      code: 'HPA-000',
      mfitAccessUrl: 'https://attacker.example/path',
    };
    const safe = {
      id: 'protocol-safe',
      code: 'HPA-001',
      mfitAccessUrl: 'https://desafio.mfitpersonal.com.br/desafio/abc',
    };
    repository.findEligibleProtocols.mockResolvedValue([unsafe, safe] as never);

    await expect(
      service.selectEligibleProtocol({
        objective: 'HYPERTROPHY' as never,
        trainingLocation: 'GYM' as never,
      }),
    ).resolves.toBe(safe);
  });

  it('does not select any legacy protocol with credentials or a custom MFIT port', async () => {
    repository.findEligibleProtocols.mockResolvedValue([
      {
        id: 'protocol-userinfo',
        mfitAccessUrl:
          'https://user:pass@desafio.mfitpersonal.com.br/desafio/abc',
      },
      {
        id: 'protocol-port',
        mfitAccessUrl: 'https://desafio.mfitpersonal.com.br:8443/desafio/abc',
      },
    ] as never);

    await expect(
      service.selectEligibleProtocol({
        objective: 'HYPERTROPHY' as never,
        trainingLocation: 'GYM' as never,
      }),
    ).rejects.toThrow(/Nenhum protocolo aprovado/);
  });
});

describe('CatalogService Fullbody eligibility', () => {
  it('allows an approved Fullbody protocol to be selected with its recovery restriction', async () => {
    const repository = {
      findEligibleProtocols: jest.fn().mockResolvedValue([
        {
          id: 'fullbody-1',
          code: 'HPA-005',
          technicalLevel: 'INTERMEDIATE',
          trainingSplit: 'FULL_BODY',
          mfitAccessUrl: 'https://desafio.mfitpersonal.com.br/desafio/fullbody',
        },
        {
          id: 'abc-1',
          code: 'HPA-001',
          technicalLevel: 'BEGINNER',
          trainingSplit: 'ABC',
          mfitAccessUrl: 'https://desafio.mfitpersonal.com.br/desafio/abc',
        },
      ]),
    };
    const service = new CatalogService(repository as never);

    await expect(
      service.selectEligibleProtocol({
        objective: 'HYPERTROPHY' as never,
        trainingLocation: 'GYM' as never,
      }),
    ).resolves.toMatchObject({ id: 'fullbody-1' });
  });
});
