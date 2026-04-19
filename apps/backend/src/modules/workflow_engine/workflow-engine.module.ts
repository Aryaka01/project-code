import { Module } from '@nestjs/common';
import { PrismaModule } from '../database/prisma.module';
import { WfeDefinitionController } from './wfe-definition.controller';
import { WfeTrackingController } from './wfe-tracking.controller';
import { WfeDefinitionService } from './wfe-definition.service';
import { WfeTrackingService } from './wfe-tracking.service';

@Module({
  imports: [PrismaModule],
  controllers: [WfeDefinitionController, WfeTrackingController],
  providers: [WfeDefinitionService, WfeTrackingService],
  exports: [WfeDefinitionService, WfeTrackingService],
})
export class WorkflowEngineModule {}
