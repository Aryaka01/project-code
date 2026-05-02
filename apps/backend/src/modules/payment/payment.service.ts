import { Injectable, NotFoundException, Inject, forwardRef } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { WorkflowRuntimeService } from '../workflow-runtime/workflow-runtime.service';

@Injectable()
export class PaymentService {
  constructor(
    private prisma: PrismaService,
    @Inject(forwardRef(() => WorkflowRuntimeService))
    private workflowRuntimeService: WorkflowRuntimeService,
  ) {}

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
        appId: BigInt(applicationId),
        actionStatus: 'PAYMENT_SUCCESS',
        comments: 'Payment completed successfully by Investor',
        roleId: pendingPayment.userId ? Number(pendingPayment.userId) : 2,
        createdOn: now,
      }
    });

    try {
      // Auto-submit back to the workflow engine to unlock the application
      const submission = await this.prisma.applicationSubmission.findUnique({
        where: { submissionId: applicationId },
      });
      if (submission) {
        await this.workflowRuntimeService.processAction({
          submissionId: applicationId,
          userId: Number(pendingPayment.userId) || 2,
          userRoleId: 2, // Assuming investor role
          action: 'F', // Forward back to officer
          comments: 'Payment completed successfully',
        });
      }
    } catch (e: any) {
      console.error('Workflow auto-forward failed after payment:', e?.message);
      // We don't fail the payment if workflow forward fails (e.g., if it needs compliance docs instead)
    }

    return {
      success: true,
      message: 'Payment simulated successfully',
      paymentId: Number(updated.paymentId),
    };
  }

  async getPaymentDetails(applicationId: number) {
    const payment = await this.prisma.paymentDetail.findFirst({
      where: { applicationId },
      orderBy: { created: 'desc' },
    });
    
    if (payment) {
        return {
            ...payment,
            id: Number(payment.paymentId),
            amount: Number(payment.amount),
            totalAmount: Number(payment.totalAmount),
            paymentId: Number(payment.paymentId),
            bifurcationDetails: payment.bifurcationDetails || [],
        };
    }
    return null;
  }
}
