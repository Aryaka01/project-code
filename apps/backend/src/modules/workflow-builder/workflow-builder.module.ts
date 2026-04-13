import { Module } from '@nestjs/common';
import { WorkflowBuilderController } from './workflow-builder.controller';
import { WorkflowEngineController } from './workflow-engine.controller';
import { WorkflowBuilderService } from './workflow-builder.service';
import { WorkflowBuilderEngineService } from './workflow-builder-engine.service';
import { WorkflowBuilderConditionService } from './workflow-builder-condition.service';
import { PrismaModule } from '../database/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [WorkflowBuilderController, WorkflowEngineController],
  providers: [
    WorkflowBuilderService,
    WorkflowBuilderEngineService,
    WorkflowBuilderConditionService,
  ],
  exports: [
    WorkflowBuilderService,
    WorkflowBuilderEngineService,
    WorkflowBuilderConditionService,
  ],
})
export class WorkflowBuilderModule {}
