import { Module } from '@nestjs/common';
import { InvestorServicesService } from './investor-services.service';
import { InvestorServicesController } from './investor-services.controller';
import { PrismaService } from '../../database/prisma.service';
import { CommonDocumentModule } from '../../common/document/document.module';
import { WorkflowBuilderModule } from '../../workflow-builder/workflow-builder.module';
import { WorkflowRuntimeModule } from '../../workflow-runtime/workflow-runtime.module';
import { RenewalService } from './renewal.service';
import { HoardingRenewalPlugin } from './plugins/hoarding-renewal.plugin';

@Module({
  imports: [CommonDocumentModule, WorkflowBuilderModule, WorkflowRuntimeModule],
  controllers: [InvestorServicesController],
  providers: [InvestorServicesService, PrismaService, RenewalService, HoardingRenewalPlugin],
})
export class InvestorServicesModule {}
