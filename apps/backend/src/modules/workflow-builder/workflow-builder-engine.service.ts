import { Injectable, Logger, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { WorkflowBuilderConditionService } from './workflow-builder-condition.service';

@Injectable()
export class WorkflowBuilderEngineService {
  private readonly logger = new Logger(WorkflowBuilderEngineService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly conditionService: WorkflowBuilderConditionService,
  ) {}

  /**
   * Start a new workflow instance when an application is submitted.
   * Finds the published definition for the given service, creates a wf_instance,
   * and places the application at the START node.
   */
  async startInstance(params: {
    tenantId: number;
    departmentId: number;
    serviceId: string;
    applicationId: bigint;
  }) {
    const { tenantId, departmentId, serviceId, applicationId } = params;

    // Find the PUBLISHED definition for this service
    const definition = await this.prisma.workflowDefinition.findFirst({
      where: {
        tenantId,
        departmentId,
        serviceId,
        status: 'PUBLISHED',
      },
      include: {
        processes: {
          orderBy: { stepOrder: 'asc' },
        },
      },
    });

    if (!definition) {
      throw new NotFoundException('No published workflow found for this service');
    }

    // Find the START node
    const startProcess = definition.processes.find((p) => p.nodeType === 'START');
    if (!startProcess) {
      throw new BadRequestException('Workflow has no START node');
    }

    // Create instance
    const instance = await this.prisma.workflowInstanceV2.create({
      data: {
        workflowDefId: definition.id,
        tenantId,
        departmentId,
        applicationId,
        currentProcessId: startProcess.id,
        activeProcessIds: [startProcess.id],
        status: 'ACTIVE',
      },
    });

    // Create initial audit log
    await this.prisma.workflowAuditV2.create({
      data: {
        instanceId: instance.id,
        toProcessId: startProcess.id,
        actionCode: 'START',
        actorUserId: BigInt(0), // system-initiated
        remarks: 'Application submitted. Workflow started.',
      },
    });

    this.logger.log(`Workflow instance ${instance.id} started for application ${applicationId}`);
    return instance;
  }

  /**
   * Executes an action on a workflow instance (FORWARD, APPROVE, REJECT, REVERT, HOLD).
   * Evaluates conditional transitions and moves the instance to the next process.
   */
  async executeAction(params: {
    instanceId: bigint;
    actionCode: string;
    actorUserId: bigint;
    actorRoleId?: number;
    remarks?: string;
    applicationData?: Record<string, any>;
    ipAddress?: string;
    userAgent?: string;
  }) {
    const { instanceId, actionCode, actorUserId, actorRoleId, remarks, applicationData, ipAddress, userAgent } = params;

    const instance = await this.prisma.workflowInstanceV2.findUnique({
      where: { id: instanceId },
    });

    if (!instance) throw new NotFoundException('Workflow instance not found');
    if (instance.status !== 'ACTIVE' && instance.status !== 'WAITING_JOIN') {
      throw new BadRequestException(`Cannot execute action on instance with status ${instance.status}`);
    }

    const currentProcess = await this.prisma.workflowProcess.findUnique({
      where: { id: instance.currentProcessId },
      include: {
        actions: true,
        outgoingTransitions: {
          include: { action: true, targetProcess: true },
          orderBy: { priority: 'desc' },
        },
      },
    });

    if (!currentProcess) throw new NotFoundException('Current process not found');

    // Verify the action is available at this step
    const processAction = currentProcess.actions.find((a) => a.actionCode === actionCode);
    if (!processAction) {
      throw new BadRequestException(`Action "${actionCode}" is not available at step "${currentProcess.name}"`);
    }

    // Find matching transitions for this action
    const transitions = currentProcess.outgoingTransitions.filter((t) => t.actionId === processAction.id);

    if (transitions.length === 0) {
      throw new BadRequestException(`No transition defined for action "${actionCode}" from step "${currentProcess.name}"`);
    }

    // Evaluate conditions to find the right transition
    let matchedTransition: any = null;
    let conditionMatchedLabel = '';

    for (const transition of transitions) {
      if (!transition.conditionJson) {
        // Unconditional fallback (priority 0)
        if (!matchedTransition) {
          matchedTransition = transition;
          conditionMatchedLabel = 'Default (unconditional)';
        }
      } else {
        // Evaluate condition against application data
        const matches = this.conditionService.evaluateCondition(
          transition.conditionJson,
          applicationData || {},
        );
        if (matches) {
          matchedTransition = transition;
          conditionMatchedLabel = transition.conditionLabel || JSON.stringify(transition.conditionJson);
          break; // First matching condition wins (sorted by priority desc)
        }
      }
    }

    if (!matchedTransition) {
      throw new BadRequestException('No matching transition found. Check conditions.');
    }

    const targetProcess = matchedTransition.targetProcess;

    // ─── Handle FORK node ─────────────────────────
    if (targetProcess.nodeType === 'FORK') {
      return this.handleFork(instance, currentProcess, targetProcess, actorUserId, actorRoleId, remarks, conditionMatchedLabel, ipAddress, userAgent);
    }

    // ─── Handle JOIN node ─────────────────────────
    if (targetProcess.nodeType === 'JOIN') {
      return this.handleJoin(instance, currentProcess, targetProcess, actorUserId, actorRoleId, remarks, conditionMatchedLabel, ipAddress, userAgent);
    }

    // ─── Standard transition ─────────────────────
    await this.prisma.workflowInstanceV2.update({
      where: { id: instanceId },
      data: {
        currentProcessId: targetProcess.id,
        activeProcessIds: [targetProcess.id],
        status: targetProcess.nodeType === 'END' ? 'COMPLETED' : 'ACTIVE',
        completedAt: targetProcess.nodeType === 'END' ? new Date() : undefined,
      },
    });

    // Create audit log
    await this.prisma.workflowAuditV2.create({
      data: {
        instanceId,
        fromProcessId: currentProcess.id,
        toProcessId: targetProcess.id,
        actionCode,
        actorUserId,
        actorRoleId,
        remarks,
        conditionMatched: conditionMatchedLabel || undefined,
        ipAddress,
        userAgent,
      },
    });

    this.logger.log(`Instance ${instanceId}: ${actionCode} from "${currentProcess.name}" → "${targetProcess.name}"`);

    return {
      success: true,
      fromStep: currentProcess.name,
      toStep: targetProcess.name,
      status: targetProcess.nodeType === 'END' ? 'COMPLETED' : 'ACTIVE',
      conditionMatched: conditionMatchedLabel,
    };
  }

  /**
   * Handle FORK: split into parallel branches
   */
  private async handleFork(
    instance: any,
    fromProcess: any,
    forkProcess: any,
    actorUserId: bigint,
    actorRoleId?: number,
    remarks?: string,
    conditionMatchedLabel?: string,
    ipAddress?: string,
    userAgent?: string,
  ) {
    const forkJoin = await this.prisma.workflowForkJoin.findFirst({
      where: { forkProcessId: forkProcess.id },
      include: { branches: true },
    });

    if (!forkJoin || forkJoin.branches.length === 0) {
      throw new BadRequestException('Fork node has no branches defined');
    }

    const branchProcessIds = forkJoin.branches.map((b) => b.branchProcessId);

    await this.prisma.workflowInstanceV2.update({
      where: { id: instance.id },
      data: {
        currentProcessId: forkProcess.id,
        activeProcessIds: branchProcessIds,
        status: 'ACTIVE',
      },
    });

    await this.prisma.workflowAuditV2.create({
      data: {
        instanceId: instance.id,
        fromProcessId: fromProcess.id,
        toProcessId: forkProcess.id,
        actionCode: 'FORK',
        actorUserId,
        actorRoleId,
        remarks: remarks || `Forked into ${branchProcessIds.length} parallel branches`,
        conditionMatched: conditionMatchedLabel,
        ipAddress,
        userAgent,
      },
    });

    return {
      success: true,
      action: 'FORK',
      branches: branchProcessIds,
    };
  }

  /**
   * Handle JOIN: wait for all parallel branches to complete
   */
  private async handleJoin(
    instance: any,
    fromProcess: any,
    joinProcess: any,
    actorUserId: bigint,
    actorRoleId?: number,
    remarks?: string,
    conditionMatchedLabel?: string,
    ipAddress?: string,
    userAgent?: string,
  ) {
    const forkJoin = await this.prisma.workflowForkJoin.findFirst({
      where: { joinProcessId: joinProcess.id },
      include: { branches: true },
    });

    if (!forkJoin) {
      throw new BadRequestException('Join node has no corresponding fork');
    }

    // Remove fromProcess from active list
    const activeIds: number[] = (instance.activeProcessIds as number[]) || [];
    const remaining = activeIds.filter((id) => id !== fromProcess.id);

    if (remaining.length > 0 && forkJoin.joinStrategy === 'ALL') {
      // Still waiting for other branches
      await this.prisma.workflowInstanceV2.update({
        where: { id: instance.id },
        data: {
          activeProcessIds: remaining,
          status: 'WAITING_JOIN',
        },
      });

      await this.prisma.workflowAuditV2.create({
        data: {
          instanceId: instance.id,
          fromProcessId: fromProcess.id,
          toProcessId: joinProcess.id,
          actionCode: 'JOIN_WAIT',
          actorUserId,
          actorRoleId,
          remarks: `Branch completed. Waiting for ${remaining.length} more branch(es).`,
          ipAddress,
          userAgent,
        },
      });

      return {
        success: true,
        action: 'JOIN_WAIT',
        remaining: remaining.length,
      };
    }

    // All branches done (or ANY strategy) → proceed past JOIN
    const outgoing = await this.prisma.workflowTransition.findFirst({
      where: { sourceProcessId: joinProcess.id },
      include: { targetProcess: true },
    });

    const nextProcessId = outgoing?.targetProcessId || joinProcess.id;

    await this.prisma.workflowInstanceV2.update({
      where: { id: instance.id },
      data: {
        currentProcessId: nextProcessId,
        activeProcessIds: [nextProcessId],
        status: 'ACTIVE',
      },
    });

    await this.prisma.workflowAuditV2.create({
      data: {
        instanceId: instance.id,
        fromProcessId: fromProcess.id,
        toProcessId: nextProcessId,
        actionCode: 'JOIN_COMPLETE',
        actorUserId,
        actorRoleId,
        remarks: remarks || 'All branches completed. Join resolved.',
        conditionMatched: conditionMatchedLabel,
        ipAddress,
        userAgent,
      },
    });

    return {
      success: true,
      action: 'JOIN_COMPLETE',
      nextProcess: nextProcessId,
    };
  }

  /**
   * Mark instances as ORPHANED when a role is removed from a workflow.
   */
  async orphanInstancesByRole(workflowDefId: number, roleId: number) {
    // Find all processes that used this role
    const processes = await this.prisma.workflowProcess.findMany({
      where: { workflowDefId, roleId },
    });

    const processIds = processes.map((p) => p.id);

    // Find active instances at those processes
    const result = await this.prisma.workflowInstanceV2.updateMany({
      where: {
        workflowDefId,
        currentProcessId: { in: processIds },
        status: 'ACTIVE',
      },
      data: {
        status: 'ORPHANED',
        orphanReason: 'ROLE_REMOVED',
      },
    });

    this.logger.warn(`Orphaned ${result.count} instances for workflow ${workflowDefId} due to role ${roleId} removal`);
    return { orphanedCount: result.count };
  }
}
