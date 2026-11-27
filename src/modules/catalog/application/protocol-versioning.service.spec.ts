import { PrismaService } from '../../../shared/infrastructure/prisma/prisma.service';
import { ProtocolVersioningService } from './protocol-versioning.service';

describe('ProtocolVersioningService.completeClubStage', () => {
  const findUnique = jest.fn();
  const findFirst = jest.fn();
  const update = jest.fn();
  const upsert = jest.fn();
  const tx = {
    customerProtocolAccess: { findUnique, update, upsert },
    productProtocolAccess: { findFirst },
  };
  const prisma = {
    $transaction: jest.fn((callback: (client: typeof tx) => unknown) =>
      Promise.resolve(callback(tx)),
    ),
  } as unknown as PrismaService;
  const service = new ProtocolVersioningService(prisma);

  const activeAccess = () => ({
    id: 'access-1',
    customerId: 'customer-1',
    productId: 'club-1',
    source: 'CLUB_TRAIL',
    status: 'ACTIVE',
    seriesId: 'series-1',
    series: { trackKey: 'HYPERTROPHY', sequence: 1 },
    product: { id: 'club-1' },
  });

  beforeEach(() => {
    jest.clearAllMocks();
    findUnique.mockResolvedValue(activeAccess());
    update.mockResolvedValue({ id: 'access-1', status: 'COMPLETED' });
    upsert.mockResolvedValue({ id: 'next-access', status: 'ACTIVE' });
  });

  it('does not complete the current stage when the next stage has no approved published version', async () => {
    findFirst.mockResolvedValue({
      seriesId: 'series-2',
      series: { versions: [] },
    });

    await expect(service.completeClubStage('access-1')).rejects.toThrow(
      'A próxima etapa ainda não possui uma versão publicada e aprovada.',
    );
    expect(update).not.toHaveBeenCalled();
    expect(upsert).not.toHaveBeenCalled();
  });

  it('completes the final stage when no next stage exists', async () => {
    findFirst.mockResolvedValue(null);

    await expect(service.completeClubStage('access-1')).resolves.toEqual({
      completed: { id: 'access-1', status: 'COMPLETED' },
      nextAccess: null,
    });
    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'access-1' },
        // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
        data: expect.objectContaining({ status: 'COMPLETED' }),
      }),
    );
    expect(upsert).not.toHaveBeenCalled();
  });

  it('completes the current stage and activates the next published stage', async () => {
    findFirst.mockResolvedValue({
      seriesId: 'series-2',
      series: { versions: [{ id: 'version-2' }] },
    });

    await expect(service.completeClubStage('access-1')).resolves.toEqual({
      completed: { id: 'access-1', status: 'COMPLETED' },
      nextAccess: { id: 'next-access', status: 'ACTIVE' },
    });
    expect(upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          customerId_protocolVersionId: {
            customerId: 'customer-1',
            protocolVersionId: 'version-2',
          },
        },
      }),
    );
  });
});
