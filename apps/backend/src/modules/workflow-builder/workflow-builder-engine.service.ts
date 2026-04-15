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
   * Finds the published definition for the given service, creates a forward level row,
   * and auto-transitions from START to the first real process step.
   */
  async startInstance(params: {
    tenantId: number;
    departmentId: number;
    serviceId: string;
    applicationId: bigint;
    actorUserId?: bigint;
  }) {
    const { tenantId, departmentId, serviceId, applicationId, actorUserId } = params;

    // Find the PUBLISHED definition for this service (tenant-agnostic lookup)
    const definition = await this.prisma.workflowDefinition.findFirst({
      where: {
        departmentId,
        serviceId,
        status: 'PUBLISHED',
      },
      include: {
        processes: {
          orderBy: { stepOrder: 'asc' },
          include: {
            outgoingTransitions: true,
          },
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

    // Find the first real process to auto-transition to (from START's outgoing transition)
    const firstTransition = startProcess.outgoingTransitions?.[0];
    const firstProcess = firstTransition
      ? definition.processes.find((p) => p.id === firstTransition.targetProcessId)
      : null;

    const targetProcess = firstProcess || startProcess;

    // Create runtime forward level row
    const instance = await this.prisma.tWorkflowForwardLevel.create({
      data: {
        workflowDefId: definition.id,
        tenantId,
        departmentId,
        applicationId,
        currentProcessId: targetProcess.id,
        forwardLevel: 1,
        currentRoleId: targetProcess.roleId || null,
        activeProcessIds: [targetProcess.id],
        status: 'ACTIVE',
      },
    });

    // Create initial audit log
    await this.prisma.tWorkflowAudit.create({
      data: {
        forwardLevelId: instance.id,
        fromProcessId: startProcess.id,
        toProcessId: targetProcess.id,
        actionCode: 'START',
        actorUserId: actorUserId || BigInt(0),
        remarks: 'Application submitted. Workflow started.',
      },
    });

    // Also create a t_forward_application entry so the officer inbox can find this application
    const now = new Date();
    await this.prisma.forwardApplication.create({
      data: {
        appSubId:        Number(applicationId),
        nextRoleId:      targetProcess.roleId || null,
        forwardedDeptId: departmentId,
        actionStatus:    'P',
        approvStatus:    'P',
        createdOn:       now,
        userAgent:       'WorkflowEngineV2',
      },
    });

    this.logger.log(`Forward level ${instance.id} created for application ${applicationId} at step "${targetProcess.name}"`);
    return {
      id: instance.id.toString(),
      applicationId: instance.applicationId.toString(),
      status: instance.status,
      currentStep: targetProcess.name,
      forwardLevel: instance.forwardLevel,
    };
  }

  /**
   * Executes an action on a workflow instance (FORWARD, APPROVE, REJECT, REVERT, HOLD).
   * Evaluates conditional transitions and moves the instance to the next process.
   */
  async executeAction(params: {
    forwardLevelId: bigint;
    actionCode: string;
    actorUserId: bigint;
    actorRoleId?: number;
    remarks?: string;
    applicationData?: Record<string, any>;
    ipAddress?: string;
    userAgent?: string;
  }) {
    const { forwardLevelId, actionCode, actorUserId, actorRoleId, remarks, applicationData, ipAddress, userAgent } = params;

    const instance = await this.prisma.tWorkflowForwardLevel.findUnique({
      where: { id: forwardLevelId },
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
    const newForwardLevel = (instance as any).forwardLevel + 1;

    await this.prisma.tWorkflowForwardLevel.update({
      where: { id: forwardLevelId },
      data: {
        currentProcessId: targetProcess.id,
        forwardLevel: newForwardLevel,
        currentRoleId: targetProcess.roleId || null,
        activeProcessIds: [targetProcess.id],
        status: targetProcess.nodeType === 'END' ? 'COMPLETED' : 'ACTIVE',
        completedAt: targetProcess.nodeType === 'END' ? new Date() : undefined,
      },
    });

    // Create audit log
    await this.prisma.tWorkflowAudit.create({
      data: {
        forwardLevelId,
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

    // Sync t_forward_application: mark current row as actioned
    const now = new Date();
    await this.prisma.forwardApplication.updateMany({
      where: {
        appSubId: Number(instance.applicationId),
        nextRoleId: actorRoleId || null,
        approvStatus: 'P',
      },
      data: {
        verifierUserId:      Number(actorUserId),
        actionStatus:        actionCode,
        verifierUserComment: remarks || null,
        approvStatus:        'V',
        updatedDateTime:     now,
        commentDate:         now,
      },
    });

    // If not END, create a new forward row for the next step's role
    if (targetProcess.nodeType !== 'END') {
      await this.prisma.forwardApplication.create({
        data: {
          appSubId:        Number(instance.applicationId),
          nextRoleId:      targetProcess.roleId || null,
          forwardedDeptId: instance.departmentId,
          actionStatus:    actionCode,
          approvStatus:    'P',
          createdOn:       now,
          userAgent:       userAgent || 'WorkflowEngineV2',
        },
      });
    }

    // Sync t_application_submission status so investor dashboard reflects the correct state
    const V2_TO_SUB_STATUS: Record<string, string> = {
      FORWARD: 'F',
      APPROVE: 'A',
      REJECT: 'R',
      REVERT: 'H',
      RBI: 'H',
    };
    // If target is START node (reject/revert back to applicant), mark as 'H' (reverted)
    const subStatus = targetProcess.nodeType === 'START'
      ? 'H'
      : targetProcess.nodeType === 'END'
        ? (V2_TO_SUB_STATUS[actionCode.toUpperCase()] || 'A')
        : (V2_TO_SUB_STATUS[actionCode.toUpperCase()] || 'F');

    await this.prisma.applicationSubmission.update({
      where: { submissionId: Number(instance.applicationId) },
      data: {
        applicationStatus: subStatus,
        applicationUpdatedDateTime: now,
      },
    });

    this.logger.log(`Instance ${forwardLevelId}: ${actionCode} from "${currentProcess.name}" → "${targetProcess.name}"`);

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

    await this.prisma.tWorkflowForwardLevel.update({
      where: { id: instance.id },
      data: {
        currentProcessId: forkProcess.id,
        activeProcessIds: branchProcessIds,
        status: 'ACTIVE',
      },
    });

    await this.prisma.tWorkflowAudit.create({
      data: {
        forwardLevelId: instance.id,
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
      await this.prisma.tWorkflowForwardLevel.update({
        where: { id: instance.id },
        data: {
          activeProcessIds: remaining,
          status: 'WAITING_JOIN',
        },
      });

      await this.prisma.tWorkflowAudit.create({
        data: {
          forwardLevelId: instance.id,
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

    await this.prisma.tWorkflowForwardLevel.update({
      where: { id: instance.id },
      data: {
        currentProcessId: nextProcessId,
        activeProcessIds: [nextProcessId],
        status: 'ACTIVE',
      },
    });

    await this.prisma.tWorkflowAudit.create({
      data: {
        forwardLevelId: instance.id,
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
    const result = await this.prisma.tWorkflowForwardLevel.updateMany({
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

  // ─── TASK & QUERY METHODS ─────────────────────────────────

  /**
   * Find the PUBLISHED workflow definition for a given organizational context.
   */
  async findPublishedWorkflow(tenantId: number, departmentId: number, serviceId?: string, moduleId?: number) {
    const where: any = {
      tenantId,
      departmentId,
      status: 'PUBLISHED',
    };
    if (serviceId) where.serviceId = serviceId;
    if (moduleId) where.moduleId = moduleId;

    return this.prisma.workflowDefinition.findFirst({
      where,
      include: {
        processes: {
          orderBy: { stepOrder: 'asc' },
          include: {
            actions: true,
            role: { select: { id: true, name: true } },
          },
        },
      },
    });
  }

  /**
   * Get pending tasks (ACTIVE forward levels) for a specific role within a tenant.
   * This powers the Task Dashboard for department officers.
   */
  async getTasks(params: {
    tenantId: number;
    roleId?: number;
    userId?: bigint;
    departmentId?: number;
    status?: string;
    page?: number;
    limit?: number;
  }) {
    const { tenantId, roleId, userId, departmentId, status, page = 1, limit = 20 } = params;

    const where: any = {
      tenantId,
      status: status || 'ACTIVE',
    };

    if (departmentId) where.departmentId = departmentId;
    if (roleId) where.currentRoleId = roleId;

    const [items, total] = await Promise.all([
      this.prisma.tWorkflowForwardLevel.findMany({
        where,
        include: {
          workflowDef: {
            select: { id: true, name: true, code: true },
          },
          process: {
            select: {
              id: true,
              name: true,
              processCode: true,
              nodeType: true,
              slaHours: true,
              actions: {
                select: { id: true, actionCode: true, actionLabel: true },
              },
              role: { select: { id: true, name: true } },
            },
          },
          role: { select: { id: true, name: true } },
        },
        orderBy: { startedAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.tWorkflowForwardLevel.count({ where }),
    ]);

    return {
      items: items.map((item) => ({
        ...item,
        id: item.id.toString(),
        applicationId: item.applicationId.toString(),
      })),
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  /**
   * Get full detail of a single workflow instance (forward level).
   */
  async getInstanceDetail(forwardLevelId: bigint) {
    const instance = await this.prisma.tWorkflowForwardLevel.findUnique({
      where: { id: forwardLevelId },
      include: {
        workflowDef: {
          select: { id: true, name: true, code: true, version: true },
        },
        process: {
          include: {
            actions: true,
            outgoingTransitions: {
              include: {
                targetProcess: { select: { id: true, name: true, nodeType: true } },
                action: { select: { id: true, actionCode: true, actionLabel: true } },
              },
            },
            role: { select: { id: true, name: true } },
          },
        },
        role: { select: { id: true, name: true } },
        auditLogs: {
          orderBy: { createdAt: 'asc' },
        },
      },
    });

    if (!instance) {
      throw new NotFoundException('Workflow instance not found');
    }

    return {
      ...instance,
      id: instance.id.toString(),
      applicationId: instance.applicationId.toString(),
      auditLogs: instance.auditLogs.map((log) => ({
        ...log,
        id: log.id.toString(),
        forwardLevelId: log.forwardLevelId.toString(),
        actorUserId: log.actorUserId.toString(),
      })),
    };
  }

  /**
   * Get audit trail for a workflow instance.
   */
  async getAuditTrail(forwardLevelId: bigint) {
    const logs = await this.prisma.tWorkflowAudit.findMany({
      where: { forwardLevelId },
      orderBy: { createdAt: 'asc' },
    });

    return logs.map((log) => ({
      ...log,
      id: log.id.toString(),
      forwardLevelId: log.forwardLevelId.toString(),
      actorUserId: log.actorUserId.toString(),
    }));
  }

  /**
   * Get a summary of all workflow instances for a specific application.
   */
  async getInstancesByApplication(applicationId: bigint) {
    const instances = await this.prisma.tWorkflowForwardLevel.findMany({
      where: { applicationId },
      include: {
        workflowDef: { select: { id: true, name: true, code: true } },
        process: { select: { id: true, name: true, processCode: true, nodeType: true } },
        role: { select: { id: true, name: true } },
      },
      orderBy: { startedAt: 'desc' },
    });

    return instances.map((inst) => ({
      ...inst,
      id: inst.id.toString(),
      applicationId: inst.applicationId.toString(),
    }));
  }

  /**
   * Dashboard stats: count instances by status for a tenant.
   */
  async getDashboardStats(tenantId: number, departmentId?: number) {
    const where: any = { tenantId };
    if (departmentId) where.departmentId = departmentId;

    const [active, completed, orphaned, waitingJoin, total] = await Promise.all([
      this.prisma.tWorkflowForwardLevel.count({ where: { ...where, status: 'ACTIVE' } }),
      this.prisma.tWorkflowForwardLevel.count({ where: { ...where, status: 'COMPLETED' } }),
      this.prisma.tWorkflowForwardLevel.count({ where: { ...where, status: 'ORPHANED' } }),
      this.prisma.tWorkflowForwardLevel.count({ where: { ...where, status: 'WAITING_JOIN' } }),
      this.prisma.tWorkflowForwardLevel.count({ where }),
    ]);

    return { active, completed, orphaned, waitingJoin, total };
  }

  // ---------------------------------------------------------
  // FORM BINDING & SUBMISSION (PHASE 3)
  // ---------------------------------------------------------

  /**
   * Get the full form structure (pages, categories, fields) for a service and form type.
   */
  async getFormStructure(serviceId: string, formTypeId: number) {
    const mapping = await this.prisma.formMapping.findFirst({
      where: { service_id: serviceId, form_type_id: formTypeId },
      include: {
        service: { select: { service_name: true } },
      },
    });

    if (!mapping) {
      throw new NotFoundException(`No form mapping found for service ${serviceId} and form type ${formTypeId}`);
    }

    const pages = await this.prisma.formPageMaster.findMany({
      where: { service_id: serviceId, form_id: formTypeId, is_active: 'Y' },
      orderBy: { preference: 'asc' },
    });

    const pageCategoryMappings = await this.prisma.formPageCategoryMapping.findMany({
      where: { page_id: { in: pages.map((p) => p.id) }, is_active: 'Y' },
      orderBy: { preference: 'asc' },
    });

    const categories = await this.prisma.formCategory.findMany({
      where: { id: { in: pageCategoryMappings.map((m) => m.category_id) } },
    });

    const builderFields = await this.prisma.formBuilderField.findMany({
      where: {
        service_id: serviceId,
        form_id: formTypeId,
        is_active: 'Y',
      },
      include: {
        formField: { select: { name: true, formCheckId: true } },
        optionConfig: true,
      },
      orderBy: { preference: 'asc' },
    });

    return {
      serviceId,
      serviceName: mapping.service?.service_name,
      formTypeId,
      pages: pages.map((page) => {
        const pageMappings = pageCategoryMappings.filter((m) => m.page_id === page.id);
        return {
          id: page.id,
          pageName: page.page_name,
          preference: page.preference,
          categories: pageMappings.map((m) => {
            const cat = categories.find((c) => c.id === m.category_id);
            const fields = builderFields.filter(
              (f) => f.page_id === page.id && f.category_id === m.category_id
            );
            return {
              categoryId: m.category_id,
              categoryName: cat?.categoryName || cat?.nameAlt || `Category ${m.category_id}`,
              preference: m.preference,
              fields: fields.map((f) => ({
                id: f.id,
                field_code: f.formField?.formCheckId,
                builderFieldId: f.id,
                label: f.custom_label || f.formField?.name,
                input_type: f.input_type || 'TEXT',
                is_required: f.is_required === 'Y' ? 'Y' : 'N',
                is_readonly: f.is_readonly === 'Y' ? 'Y' : 'N',
                gridSpan: f.gridSpan,
                placeholder: f.placeholder,
                help_text: f.help_text,
                option_config: f.optionConfig,
                options: f.optionConfig?.static_options || null,
                validation_rule: f.validation_rule,
                component_props: f.component_props,
              })),
            };
          }),
        };
      }),
    };
  }

  /**
   * Helper to get the applicant form (FormType ID 1) for a workflow definition
   */
  async getApplicantForm(workflowDefId: number) {
    const wfDef = await this.prisma.workflowDefinition.findUnique({
      where: { id: workflowDefId },
      select: { serviceId: true },
    });

    if (!wfDef || !wfDef.serviceId) {
      throw new NotFoundException('Workflow definition does not have an associated service');
    }

    return this.getFormStructure(wfDef.serviceId, 1);
  }

  /**
   * Helper to get the processing form for a specific workflow instance step
   */
  async getProcessingForm(forwardLevelId: bigint) {
    const instance = await this.prisma.tWorkflowForwardLevel.findUnique({
      where: { id: forwardLevelId },
      include: {
        workflowDef: { select: { serviceId: true } },
        process: { select: { formTypeId: true } },
      },
    });

    if (!instance) throw new NotFoundException('Instance not found');
    if (!instance.workflowDef.serviceId) throw new Error('Workflow has no service mapped');

    // 1. Try to use the form override on the specific workflow process node
    if (instance.process.formTypeId) {
      return this.getFormStructure(instance.workflowDef.serviceId, instance.process.formTypeId);
    }

    // 2. Default to 'Processing Form' (ID 2)
    return this.getFormStructure(instance.workflowDef.serviceId, 2);
  }

  /**
   * Save submission data to the ApplicationSubmission table.
   */
  async saveSubmissionData(params: {
    applicationId: bigint;
    serviceId: string;
    departmentId: number;
    userId: bigint;
    formData: any;
    formTypeId?: number;
  }) {
    const appIdNum = Number(params.applicationId);

    const existing = await this.prisma.applicationSubmission.findFirst({
      where: { applicationId: appIdNum, serviceId: params.serviceId },
    });

    if (existing) {
      const currentData = (existing.fieldValue as Record<string, any>) || {};
      const mergedData = { ...currentData, ...params.formData };

      return this.prisma.applicationSubmission.update({
        where: { submissionId: existing.submissionId },
        data: {
          fieldValue: mergedData,
          formId: params.formTypeId || existing.formId,
        },
      });
    }

    return this.prisma.applicationSubmission.create({
      data: {
        applicationId: appIdNum,
        parentSubId: 0,
        serviceId: params.serviceId,
        deptId: params.departmentId,
        userId: params.userId,
        formId: params.formTypeId,
        fieldValue: params.formData,
        landrigionId: 0,
        ipAddress: '127.0.0.1',
        userAgent: 'WorkflowEngineV2',
      },
    });
  }
}
