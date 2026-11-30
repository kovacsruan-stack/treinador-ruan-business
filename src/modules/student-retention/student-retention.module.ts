import { Global, Module } from '@nestjs/common';
import { PrismaModule } from '../../shared/infrastructure/prisma/prisma.module';
import { StudentRetentionService } from './application/student-retention.service';

@Global()
@Module({
  imports: [PrismaModule],
  providers: [StudentRetentionService],
  exports: [StudentRetentionService],
})
export class StudentRetentionModule {}
