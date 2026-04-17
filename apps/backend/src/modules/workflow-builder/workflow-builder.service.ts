import { Injectable, NotFoundException, BadRequestException, Logger } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { CreateWorkflowDefDto, UpdateWorkflowDefDto, BulkSaveCanvasDto } from './dto/workflow-builder.dto';

@Injectable()
export class WorkflowBuilderService {
  private readonly logger = new Logger(WorkflowBuilderService.name);

  constructor(private readonly prisma: PrismaService) { }

  async getHierarchy(tenantId: number) {
    // 1. Fetch departments from Dynamic Master system
    const deptDef = await this.prisma.masterDefinition.findFirst({
      where: {
        code: { contains: 'DEPARTMENT', mode: 'insensitive' },
        NOT: { code: { contains: 'SUB_DEPARTMENT', mode: 'insensitive' } },
        is_active: true
      }
    });

    let departments: any[] = [];
    let departmentMasterIds: bigint[] = [];
    if (deptDef) {
      const deptData = await this.prisma.masterData.findMany({
        where: { master_id: deptDef.id, is_active: true },
        select: { id: true, data: true }
      });
      departmentMasterIds = deptData.map(d => d.id);
      departments = deptData.map(d => ({
        id: Number(d.id),
        name: (d.data as any)?.name || (d.data as any)?.name_en || 'Unknown Department',
      }));
    }

    // 2. Fetch sub-departments from Dynamic Master system
    const subDeptDef = await this.prisma.masterDefinition.findFirst({
      where: { code: { contains: 'SUB_DEPARTMENT', mode: 'insensitive' }, is_active: true }
    });

    let subDepartments: any[] = [];
    if (subDeptDef) {
      const subDeptData = await this.prisma.masterData.findMany({
        where: { master_id: subDeptDef.id, is_active: true },
        select: { id: true, data: true, referencesTo: true }
      });

      // To get the linked department_id, check references (or if stored directly in data)
      subDepartments = subDeptData.map(sd => {
        const data = sd.data as any;
        // The frontend expects name_en and department_id
        return {
          id: Number(sd.id),
          name_en: data.name || data.name_en || 'Unknown Sub Dept',
          department_id: Number(data.department_id || sd.referencesTo?.[0]?.to_data_id || sd.id) // Fallback mapping
        };
      });
    }

    // 3. Fetch projects for this tenant
    const projects = await this.prisma.tenantProject.findMany({
      where: {
        is_active: true,
        tenant_id: tenantId
      },
      select: { id: true, name: true, code: true, department_id: true, sub_department_id: true }
    });

    // 4. Fetch modules for this tenant
    const modules = await this.prisma.module.findMany({
      where: {
        is_active: true,
        OR: [
          { tenant_id: tenantId },
          { tenant_id: null },
        ],
      },
      select: { id: true, name: true, code: true, department_id: true, tenant_project_id: true },
    });

    // 5. Fetch services
    const services = await this.prisma.service.findMany({
      where: { isActive: true },
      select: { id: true, service_id: true, service_name: true, department_id: true },
    });

    return { departments, subDepartments, projects, modules, services };
  }

  async getFormTypes() {
    return this.prisma.formType.findMany({
      where: { isActive: true },
      select: { id: true, name: true, abbr: true },
      orderBy: { id: 'asc' },
    });
  }

  async getRoles(tenantId: number) {
    return this.prisma.roles.findMany({
      where: { tenant_id: tenantId },
      select: { id: true, name: true, description: true }
    });
  }

  async createDefinition(tenantId: number, userId: bigint, dto: CreateWorkflowDefDto) {
    const existing = await this.prisma.workflowDefinition.findFirst({
      where: {
        tenantId,
        departmentId: dto.departmentId,
        code: dto.code,
      }
    });

    if (existing) {
      throw new BadRequestException('Workflow code already exists for this department');
    }

    return this.prisma.workflowDefinition.create({
      data: {
        tenantId,
        departmentId: dto.departmentId,
        subDepartmentId: dto.subDepartmentId,
        projectId: dto.projectId,
        moduleId: dto.moduleId,
        serviceId: dto.serviceId || null,
        code: dto.code,
        name: dto.name,
        description: dto.description,
        version: 1,
        status: 'DRAFT',
        createdBy: userId,
      }
    });
  }

  async getDefinitions(tenantId: number, departmentId?: number) {
    const where: any = { tenantId };
    if (departmentId) where.departmentId = Number(departmentId);

    const definitions = await this.prisma.workflowDefinition.findMany({
      where,
      include: {
        department: true,
        service: true,
        module: true,
        processes: {
          select: {
            id: true,
            name: true,
            formTypeId: true,
            roleId: true,
            role: { select: { name: true } }
          }
        },
      },
      orderBy: { updatedAt: 'desc' }
    });

    // Stitch department name from Dynamic Master system
    const deptDef = await this.prisma.masterDefinition.findFirst({
      where: {
        code: { contains: 'DEPARTMENT', mode: 'insensitive' },
        NOT: { code: { contains: 'SUB_DEPARTMENT', mode: 'insensitive' } },
        is_active: true
      }
    });

    let deptDataMap = new Map<number, string>();
    if (deptDef) {
      const deptData = await this.prisma.masterData.findMany({
        where: { master_id: deptDef.id, is_active: true },
        select: { id: true, data: true }
      });
      deptData.forEach(d => {
        const name = (d.data as any)?.name || (d.data as any)?.name_en || 'Unknown Department';
        deptDataMap.set(Number(d.id), name);
      });
    }

    return definitions.map(def => ({
      ...def,
      department: {
        ...(def.department || {}),
        name: deptDataMap.get(Number(def.departmentId)) || def.department?.name || 'Unknown Department'
      }
    }));
  }

  async getDefinitionById(id: number, tenantId: number) {
    const def = await this.prisma.workflowDefinition.findFirst({
      where: { id, tenantId },
      include: {
        processes: {
          include: {
            actions: true,
            outgoingTransitions: true,
            incomingTransitions: true,
            role: true,
          }
        },
        forkJoins: {
          include: { branches: true }
        }
      }
    });

    if (!def) throw new NotFoundException('Workflow definition not found');
    return def;
  }

  async updateDefinition(id: number, tenantId: number, dto: UpdateWorkflowDefDto) {
    return this.prisma.workflowDefinition.update({
      where: { id },
      data: dto
    });
  }

  async archiveDefinition(id: number, tenantId: number) {
    // Soft delete / Archive
    return this.prisma.workflowDefinition.update({
      where: { id },
      data: { status: 'ARCHIVED' }
    });
  }

  private async validateGraph(def: any): Promise<string[]> {
    const errors: string[] = [];
    if (!def.processes || def.processes.length === 0) {
      errors.push('Workflow has no processes.');
      return errors;
    }

    const startNodes = def.processes.filter((p: any) => p.nodeType === 'START');
    const endNodes = def.processes.filter((p: any) => p.nodeType === 'END');

    if (startNodes.length === 0) {
      errors.push('Workflow must have exactly one START process.');
    } else if (startNodes.length > 1) {
      errors.push('Workflow cannot have more than one START process.');
    }

    if (endNodes.length === 0) {
      errors.push('Workflow must have at least one END process.');
    }

    // Process-level validations
    for (const process of def.processes) {
      // Role validation
      if (['STANDARD', 'CONDITIONAL'].includes(process.nodeType)) {
        if (!process.roleId && !process.userId && process.assigneeType !== 'APPLICANT') {
          errors.push(`Process "${process.name}" must have an assigned role or user.`);
        }

        if (!process.actions || process.actions.length === 0) {
          errors.push(`Process "${process.name}" must have at least one permitted action.`);
        } else {
          // Action-to-transition mapping validation
          for (const action of process.actions) {
            const hasTransition = process.outgoingTransitions?.some((t: any) => t.actionId === action.id);
            if (!hasTransition) {
              errors.push(`Action "${action.actionLabel}" in process "${process.name}" does not connect to any target process.`);
            }
          }
        }
      }
    }

    // Reachability graph validation
    // Adjacency list: processId -> array of targetProcessIds
    const adj = new Map<number, number[]>();
    for (const process of def.processes) {
      adj.set(process.id, process.outgoingTransitions?.map((t: any) => t.targetProcessId) || []);
    }

    // Reachability from START
    const reachableFromStart = new Set<number>();
    if (startNodes.length > 0) {
      const queue = [startNodes[0].id];
      reachableFromStart.add(startNodes[0].id);

      while (queue.length > 0) {
        const curr = queue.shift()!;
        const neighbors = adj.get(curr) || [];
        for (const neighbor of neighbors) {
          if (!reachableFromStart.has(neighbor)) {
            reachableFromStart.add(neighbor);
            queue.push(neighbor);
          }
        }
      }
    }

    for (const process of def.processes) {
      if (!reachableFromStart.has(process.id)) {
        errors.push(`Process "${process.name}" is unreachable from the START process.`);
      }
    }

    // Reachability to END (from every node)
    const canReachEnd = new Set<number>();

    // Reverse adjacency list
    const revAdj = new Map<number, number[]>();
    for (const process of def.processes) {
      revAdj.set(process.id, []);
    }
    for (const process of def.processes) {
      const neighbors = adj.get(process.id) || [];
      for (const neighbor of neighbors) {
        revAdj.get(neighbor)?.push(process.id);
      }
    }

    const endQueue = endNodes.map((e: any) => e.id);
    endQueue.forEach((id: number) => canReachEnd.add(id));

    while (endQueue.length > 0) {
      const curr = endQueue.shift()!;
      const predecessors = revAdj.get(curr) || [];
      for (const pred of predecessors) {
        if (!canReachEnd.has(pred)) {
          canReachEnd.add(pred);
          endQueue.push(pred);
        }
      }
    }

    for (const process of def.processes) {
      if (reachableFromStart.has(process.id) && !canReachEnd.has(process.id)) {
        errors.push(`Process "${process.name}" is a dead end (cannot reach any END process).`);
      }
    }

    return errors;
  }

  async publishDefinition(id: number, tenantId: number) {
    const def = await this.getDefinitionById(id, tenantId);

    const errors = await this.validateGraph(def);
    if (errors.length > 0) {
      throw new BadRequestException({
        message: 'Workflow validation failed',
        errors: errors
      });
    }

    // Optional: mark old versions as ARCHIVED
    await this.prisma.workflowDefinition.updateMany({
      where: { tenantId, code: def.code, id: { not: id }, status: 'PUBLISHED' },
      data: { status: 'ARCHIVED' }
    });

    return this.prisma.workflowDefinition.update({
      where: { id },
      data: { status: 'PUBLISHED' }
    });
  }

  async bulkSaveCanvas(tenantId: number, dto: BulkSaveCanvasDto) {
    const { workflowDefId, nodes, edges } = dto;

    // Begin transaction to replace the entire graph for this version
    return this.prisma.$transaction(async (tx) => {
      // User specifically requested to forcibly wipe runtime data if it blocks save.
      // This immediately clears any foreign key dependencies from active submissions.
      const activeLevels = await tx.tWorkflowForwardLevel.findMany({
        where: { workflowDefId },
        select: { id: true }
      });
      const levelIds = activeLevels.map(l => l.id);

      if (levelIds.length > 0) {
        await tx.tWorkflowAudit.deleteMany({
          where: { forwardLevelId: { in: levelIds } }
        });
        await tx.tWorkflowForwardLevel.deleteMany({
          where: { workflowDefId }
        });
      }

      // 1. We will NOT delete processes indiscriminately, as we upsert them.
      // We will only delete transitions and fork-joins, which are safe to recreate.
      await tx.workflowTransition.deleteMany({
        where: { sourceProcess: { workflowDefId } }
      });

      await tx.workflowForkJoin.deleteMany({
        where: { workflowDefId }
      });

      // 2. Upsert processes and their actions
      const processMap = new Map(); // Keep track of old frontend ID to actual DB ID

      for (const node of nodes) {
        const processCode = node.id.substring(0, 20);

        const processDataToSave = {
          stepOrder: node.data?.stepOrder || 0,
          name: node.data?.label || node.id,
          description: node.data?.description,
          nodeType: node.data?.nodeType || 'STANDARD',
          assigneeType: node.data?.assigneeType || 'ROLE',
          roleId: node.data?.roleId,
          userId: node.data?.userId,
          slaHours: node.data?.slaHours || 0,
          slaBreachAction: node.data?.slaBreachAction || 'NONE',
          positionX: node.position?.x || 0,
          positionY: node.position?.y || 0,
          canVerifyDocument: node.data?.canVerifyDocument || false,
          canRevertToApplicant: node.data?.canRevertToApplicant || false,
          formTypeId: node.data?.formTypeId,
        };

        let currentProcess = await tx.workflowProcess.findFirst({
          where: { workflowDefId, processCode }
        });

        if (currentProcess) {
          currentProcess = await tx.workflowProcess.update({
            where: { id: currentProcess.id },
            data: processDataToSave
          });
        } else {
          currentProcess = await tx.workflowProcess.create({
            data: {
              workflowDefId,
              processCode,
              ...processDataToSave
            }
          });
        }

        processMap.set(node.id, currentProcess.id);

        // Upsert Actions for this Process
        if (node.data?.actions && Array.isArray(node.data.actions)) {
          const existingActions = await tx.workflowProcessAction.findMany({
            where: { processId: currentProcess.id }
          });
          const incomingActionCodes = node.data.actions.map((a: any) => a.actionCode);

          // Delete actions that are removed
          const actionsToDelete = existingActions.filter(a => !incomingActionCodes.includes(a.actionCode));
          for (const a of actionsToDelete) {
            await tx.workflowProcessAction.delete({ where: { id: a.id } });
          }

          for (const act of node.data.actions) {
            const existingAct = existingActions.find(a => a.actionCode === act.actionCode);
            const actionData = {
              actionLabel: act.actionLabel || act.actionCode,
              requiresComment: act.requiresComment || false,
              requiresDocument: act.requiresDocument || false,
              requiresReason: act.requiresReason || false,
            };

            if (existingAct) {
              await tx.workflowProcessAction.update({
                where: { id: existingAct.id },
                data: actionData
              });
            } else {
              await tx.workflowProcessAction.create({
                data: {
                  processId: currentProcess.id,
                  actionCode: act.actionCode,
                  ...actionData
                }
              });
            }
          }
        }
      }

      // Cleanup: Delete processes that are in DB but missing from incoming nodes
      const incomingProcessCodes = nodes.map((n: any) => n.id.substring(0, 20));
      const allExistingProcesses = await tx.workflowProcess.findMany({ where: { workflowDefId } });
      const processesToDelete = allExistingProcesses.filter(p => !incomingProcessCodes.includes(p.processCode));
      for (const p of processesToDelete) {
        await tx.workflowProcess.delete({ where: { id: p.id } });
      }

      // 3. Insert transitions (edges)
      for (const edge of edges) {
        const sourceProcessId = processMap.get(edge.source);
        const targetProcessId = processMap.get(edge.target);

        if (!sourceProcessId || !targetProcessId) continue;

        // Find the corresponding action from the source process (if edge came from a handle)
        let actionId: number | null = null;
        if (edge.sourceHandle) {
          const dbAction = await tx.workflowProcessAction.findFirst({
            where: { processId: sourceProcessId, actionCode: edge.sourceHandle }
          });
          if (dbAction) actionId = dbAction.id;
        }

        // If no explicit action handle, grab the default or first one for unconditional progression
        if (!actionId) {
          const fallbackAction = await tx.workflowProcessAction.findFirst({
            where: { processId: sourceProcessId }
          });
          if (fallbackAction) actionId = fallbackAction.id;
        }

        if (actionId) {
          await tx.workflowTransition.create({
            data: {
              sourceProcessId,
              targetProcessId,
              actionId,
              conditionJson: edge.data?.conditionJson,
              conditionLabel: edge.data?.conditionLabel,
              priority: edge.data?.priority || 0,
              label: edge.label,
            }
          });
        }
      }

      // TODO: Handle fork/joins structure here using dto.forkJoins

      return { success: true, count: nodes.length };
    });
  }

  // ─── ORPHANED INSTANCES ──────────────────────────────
  async getOrphanedInstances(tenantId: number) {
    return this.prisma.tWorkflowForwardLevel.findMany({
      where: {
        tenantId,
        status: 'ORPHANED',
      },
      orderBy: { startedAt: 'desc' },
    });
  }

  async reassignOrphanedInstance(instanceId: bigint, newProcessId: number, tenantId: number, actorUserId: bigint) {
    return this.prisma.$transaction(async (tx) => {
      const instance = await tx.tWorkflowForwardLevel.findFirst({
        where: { id: instanceId, tenantId, status: 'ORPHANED' },
      });
      if (!instance) throw new NotFoundException('Orphaned instance not found');

      await tx.tWorkflowForwardLevel.update({
        where: { id: instanceId },
        data: {
          currentProcessId: newProcessId,
          status: 'ACTIVE',
          orphanReason: null,
        },
      });

      await tx.tWorkflowAudit.create({
        data: {
          forwardLevelId: instanceId,
          fromProcessId: instance.currentProcessId,
          toProcessId: newProcessId,
          actionCode: 'REASSIGN',
          actorUserId,
          remarks: 'Reassigned from orphaned state by Tenant Admin',
        },
      });

      return { success: true };
    });
  }

  async bulkActionOrphaned(tenantId: number, instanceIds: bigint[], action: 'REASSIGN' | 'FORCE_COMPLETE' | 'CANCEL', targetProcessId: number | null, actorUserId: bigint) {
    const results: any[] = [];

    for (const id of instanceIds) {
      try {
        if (action === 'REASSIGN' && targetProcessId) {
          await this.reassignOrphanedInstance(id, targetProcessId, tenantId, actorUserId);
        } else if (action === 'FORCE_COMPLETE') {
          await this.prisma.tWorkflowForwardLevel.update({
            where: { id },
            data: { status: 'COMPLETED', completedAt: new Date() },
          });
          await this.prisma.tWorkflowAudit.create({
            data: {
              forwardLevelId: id,
              actionCode: 'FORCE_COMPLETE',
              actorUserId,
              remarks: 'Force-completed from orphaned state',
            },
          });
        } else if (action === 'CANCEL') {
          await this.prisma.tWorkflowForwardLevel.update({
            where: { id },
            data: { status: 'CANCELLED' },
          });
          await this.prisma.tWorkflowAudit.create({
            data: {
              forwardLevelId: id,
              actionCode: 'CANCEL',
              actorUserId,
              remarks: 'Cancelled from orphaned state',
            },
          });
        }
        results.push({ id: id.toString(), success: true });
      } catch (err: any) {
        results.push({ id: id.toString(), success: false, error: err.message });
      }
    }

    return { results };
  }

  // ─── AUDIT TRAIL ────────────────────────────────────
  async getAuditTrail(forwardLevelId: bigint) {
    return this.prisma.tWorkflowAudit.findMany({
      where: { forwardLevelId },
      orderBy: { createdAt: 'asc' },
    });
  }
}
