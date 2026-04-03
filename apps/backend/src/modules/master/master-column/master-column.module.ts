import { Module } from '@nestjs/common';
import { PrismaModule } from '../../database/prisma.module';
import { MasterColumnController } from './master-column.controller';
import { MasterColumnService } from './master-column.service';

@Module({
  imports: [PrismaModule],
  controllers: [MasterColumnController],
  providers: [MasterColumnService],
  exports: [MasterColumnService],
})
export class MasterColumnModule {}
