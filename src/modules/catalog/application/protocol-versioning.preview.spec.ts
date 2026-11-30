import { BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../../shared/infrastructure/prisma/prisma.service';
import { ProtocolVersioningService } from './protocol-versioning.service';

describe('ProtocolVersioningService.previewEssentialPublication', () => {
  const findMany = jest.fn();
  const findUnique = jest.fn();
  const prisma = {
    protocolVersion: { findMany },
    product: { findUnique },
  } as unknown as PrismaService;
  const service = new ProtocolVersioningService(prisma);

  beforeEach(() => {
    jest.clearAllMocks();
    findUnique.mockResolvedValue({
      id: 'product-1',
      code: 'TREINO-ESSENCIAL',
      name: 'Treino Essencial',
      status: 'DRAFT',
      protocols: [],
    });
    findMany.mockResolvedValue([]);
  });

  it('rejects empty, duplicated and oversized allowlists', async () => {
    await expect(service.previewEssentialPublication([])).rejects.toThrow(
      BadRequestException,
    );
    await expect(
      service.previewEssentialPublication(['id-1', 'id-1']),
    ).rejects.toThrow(BadRequestException);
    await expect(
      service.previewEssentialPublication(
        Array.from({ length: 51 }, (_, index) => 'id-' + index),
      ),
    ).rejects.toThrow(BadRequestException);
    expect(findMany).not.toHaveBeenCalled();
    expect(findUnique).not.toHaveBeenCalled();
  });

  it('returns a read-only result and reports IDs not found', async () => {
    const id = '4f2f6b5a-3a9c-4a44-9b9c-9f0e8f1f0a11';
    const result = await service.previewEssentialPublication([id]);
    expect(result).toMatchObject({
      mode: 'READ_ONLY_DRY_RUN',
      missingVersionIds: [id],
      globalBlockers: ['VERSION_IDS_NOT_FOUND'],
      publicationPerformed: false,
      databaseWrites: 0,
      summary: { requested: 1, found: 0, eligible: 0, blocked: 0 },
    });
    expect(findMany).toHaveBeenCalledTimes(1);
  });

  it('reports an absent essential product without attempting writes', async () => {
    findUnique.mockResolvedValue(null);
    const result = await service.previewEssentialPublication(['version-1']);
    expect(result.globalBlockers).toContain('ESSENTIAL_PRODUCT_NOT_FOUND');
    expect(result.publicationPerformed).toBe(false);
    expect(result.databaseWrites).toBe(0);
  });
});
