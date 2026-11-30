import {
  Controller,
  Get,
  Header,
  ServiceUnavailableException,
} from '@nestjs/common';
import { PrismaService } from '../../../shared/infrastructure/prisma/prisma.service';

@Controller('health')
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('live')
  @Header('Cache-Control', 'no-store, no-cache, must-revalidate')
  @Header('Pragma', 'no-cache')
  getLiveness(): { status: 'ok'; service: string; timestamp: string } {
    return {
      status: 'ok',
      service: 'treinador-ruan-business-api',
      timestamp: new Date().toISOString(),
    };
  }

  @Get()
  @Header('Cache-Control', 'no-store, no-cache, must-revalidate')
  @Header('Pragma', 'no-cache')
  getHealth(): { status: 'ok'; service: string; timestamp: string } {
    return {
      status: 'ok',
      service: 'treinador-ruan-business-api',
      timestamp: new Date().toISOString(),
    };
  }

  @Get('ready')
  @Header('Cache-Control', 'no-store, no-cache, must-revalidate')
  @Header('Pragma', 'no-cache')
  async getReadiness(): Promise<{
    status: 'ok';
    service: string;
    dependencies: { database: 'ok' };
    timestamp: string;
  }> {
    try {
      await this.prisma.$queryRawUnsafe('SELECT 1');
    } catch {
      throw new ServiceUnavailableException({
        status: 'error',
        service: 'treinador-ruan-business-api',
        dependencies: { database: 'unavailable' },
      });
    }

    return {
      status: 'ok',
      service: 'treinador-ruan-business-api',
      dependencies: { database: 'ok' },
      timestamp: new Date().toISOString(),
    };
  }
}
