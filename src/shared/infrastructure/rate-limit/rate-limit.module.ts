import { Global, Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { DistributedRateLimitGuard } from '../../presentation/guards/distributed-rate-limit.guard';

@Global()
@Module({
  imports: [PrismaModule],
  providers: [DistributedRateLimitGuard],
  exports: [DistributedRateLimitGuard],
})
export class RateLimitModule {}
