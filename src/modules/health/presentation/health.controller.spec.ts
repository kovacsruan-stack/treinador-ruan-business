import { HealthController } from './health.controller';
import { PrismaService } from '../../../shared/infrastructure/prisma/prisma.service';
import { ServiceUnavailableException } from '@nestjs/common';

describe('HealthController', () => {
  it('returns liveness without querying dependencies', () => {
    const query = jest.fn();
    const controller = new HealthController({
      $queryRawUnsafe: query,
    } as unknown as PrismaService);

    expect(controller.getLiveness()).toMatchObject({ status: 'ok' });
    expect(query).not.toHaveBeenCalled();
  });

  it('returns readiness when database is reachable', async () => {
    const query = jest.fn().mockResolvedValue([{ value: 1 }]);
    const controller = new HealthController({
      $queryRawUnsafe: query,
    } as unknown as PrismaService);

    await expect(controller.getReadiness()).resolves.toMatchObject({
      status: 'ok',
      dependencies: { database: 'ok' },
    });
  });

  it('fails readiness when database is unreachable', async () => {
    const query = jest.fn().mockRejectedValue(new Error('Database offline'));
    const controller = new HealthController({
      $queryRawUnsafe: query,
    } as unknown as PrismaService);

    await expect(controller.getReadiness()).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });
});
