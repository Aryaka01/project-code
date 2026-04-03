import { Module } from '@nestjs/common';
import { PrismaModule } from '../../database/prisma.module';
import { MasterReferenceController } from './master-reference.controller';
import { MasterReferenceService } from './master-reference.service';

@Module({
  imports: [PrismaModule],
  controllers: [MasterReferenceController],
  providers: [MasterReferenceService],
  exports: [MasterReferenceService],
})
export class MasterReferenceModule {}
