import { Injectable, NotFoundException, Inject, forwardRef } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { WorkflowRuntimeService } from '../workflow-runtime/workflow-runtime.service';

@Injectable()
export class PaymentService {
  constructor(
    private prisma: PrismaService,
    @Inject(forwardRef(() => WorkflowRuntimeService))
    private workflowRuntimeService: WorkflowRuntimeService,
  ) { }

  async simulatePayment(applicationId: number) {
    const pendingPayment = await this.prisma.paymentDetail.findFirst({
      where: {
        applicationId,
        statusCode: 'P',
      },
    });

    if (!pendingPayment) {
      throw new NotFoundException('No pending payment found for this application');
    }

    const updated = await this.prisma.paymentDetail.update({
      where: { paymentId: pendingPayment.paymentId },
      data: {
        statusCode: 'S',
        txnStatus: 'SUCCESS',
        txnMsg: 'Payment completed successfully',
        statusDescription: 'Payment simulated successfully',
        updated: new Date(),
      },
    });

    const now = new Date();
    await this.prisma.applicationHistory.create({
      data: {
        spTag: 'PAYMENT',
        appId: String(applicationId),
        applicationStatus: 'PAYMENT_SUCCESS',
        comments: 'Payment completed successfully by Investor',
        roleId: String(pendingPayment.userId ?? 2),
        addedDateTime: now,
      }
    });

    // After payment success, set application status back to 'F' (processing)
    // so the officer who generated the challan sees it back in their inbox.
    // Do NOT auto-forward — the officer decides the next action.
    try {
      await this.prisma.applicationSubmission.update({
        where: { submissionId: applicationId },
        data: { applicationStatus: 'F', applicationUpdatedDateTime: now },
      });

      // Also update t_sp_applications
      await this.prisma.spApplication.updateMany({
        where: { appId: BigInt(applicationId) },
        data: { appStatus: 'F', updatedOn: now, lastUpdatedDateTime: now },
      });
    } catch (e: any) {
      console.error('Failed to update application status after payment:', e?.message);
    }

    return {
      success: true,
      message: 'Payment simulated successfully',
      paymentId: Number(updated.paymentId),
    };
  }

  async getPaymentDetails(applicationId: number) {
    const payment = await this.prisma.paymentDetail.findFirst({
      where: { 
        OR: [
          { appSubId: applicationId },
          { applicationId: applicationId }
        ]
      },
      orderBy: { created: 'desc' },
    });

    if (payment) {
      const submission = await this.prisma.applicationSubmission.findUnique({
        where: { submissionId: applicationId },
        select: { submissionId: true, serviceId: true }
      });

      let serviceName = 'N/A';
      if (submission?.serviceId) {
        const service = await this.prisma.service.findUnique({
          where: { service_id: submission.serviceId },
          select: { service_name: true }
        });
        serviceName = service?.service_name || 'N/A';
      }

      // Fetch the latest officer data for the CHALLAN action
      const challanAudit = await this.prisma.tWorkflowAudit.findFirst({
        where: {
          forwardLevel: { applicationId: BigInt(applicationId) },
          actionCode: 'CHALLAN',
        },
        orderBy: { createdAt: 'desc' },
        select: { payload: true },
      });

      // Resolve raw formCheckId keys → human-readable labels
      const rawPayload = (challanAudit?.payload || {}) as Record<string, any>;
      const fieldCodes = Object.keys(rawPayload).filter(k => k && !k.startsWith('_'));

      let officerData: Record<string, any> = {};
      if (fieldCodes.length > 0 && submission?.serviceId) {
        // Fetch builder fields that match these formCheckIds for this service
        const builderFields = await this.prisma.formBuilderField.findMany({
          where: {
            service_id: submission.serviceId,
            formField: { formCheckId: { in: fieldCodes } },
          },
          select: {
            custom_label: true,
            formField: { select: { formCheckId: true, name: true } },
          },
        });

        // Build lookup: formCheckId → label
        const labelMap: Record<string, string> = {};
        for (const bf of builderFields) {
          const code = (bf.formField as any)?.formCheckId;
          if (code) labelMap[code] = bf.custom_label || (bf.formField as any)?.name || code;
        }

        // Replace keys with labels (fall back to original key if not found)
        for (const [key, value] of Object.entries(rawPayload)) {
          if (key.startsWith('_') || key === 'officer_comment') continue;
          const label = labelMap[key] || key;
          officerData[label] = value;
        }
      } else {
        officerData = rawPayload;
      }

      return {
        ...payment,
        id: Number(payment.paymentId),
        amount: Number(payment.amount),
        totalAmount: Number(payment.totalAmount),
        paymentId: Number(payment.paymentId),
        bifurcationDetails: (payment.bifurcationDetails as any) || [],
        serviceName: serviceName,
        applicationNumber: submission?.submissionId ? String(submission.submissionId) : String(applicationId),
        officerData,
      };
    }
    return null;
  }
}
