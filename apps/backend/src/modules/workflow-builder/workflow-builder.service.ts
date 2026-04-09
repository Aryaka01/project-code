import { Injectable, NotFoundException, BadRequestException, Logger } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { CreateWorkflowDefDto, UpdateWorkflowDefDto, BulkSaveCanvasDto } from './dto/workflow-builder.dto';

@Injectable()
export class WorkflowBuilderService {
  private readonly logger = new Logger(WorkflowBuilderService.name);

  constructor(private readonly prisma: PrismaService) {}

  async getHierarchy(tenantId: number) {
    // 1. Fetch departments for this tenant (or platform-level where tenant_id is null)
    const departments = await this.prisma.department.findMany({
      where: {
        isActive: true,
        OR: [
          { tenant_id: tenantId },
          { tenant_id: null }, // platform-level departments
        ],
      },
      select: { id: true, name: true, abbreviation: true, tenant_id: true },
    });

    const departmentIds = departments.map(d => d.id);

    // 2. Fetch sub departments linked to those departments
    const subDepartments = await this.prisma.subDepartment.findMany({
      where: {
        isActive: true,
        department_id: { in: departmentIds },
      },
      select: { id: true, name_en: true, name_hi: true, department_id: true },
    });

    // 3. Fetch services linked to those departments
    const services = await this.prisma.service.findMany({
      where: {
        isActive: true,
        department_id: { in: departmentIds },
      },
      select: { id: true, service_id: true, service_name: true, department_id: true, sub_department_id: true },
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
      select: { id: true, name: true, code: true, department_id: true, tenant_id: true },
    });

    return { departments, subDepartments, services, modules };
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
        serviceId: dto.serviceId,
        moduleId: dto.moduleId,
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

    return this.prisma.workflowDefinition.findMany({
      where,
      include: {
        department: true,
        service: true,
        module: true,
        processes: { select: { id: true } }, // just to count
      },
      orderBy: { updatedAt: 'desc' }
    });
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

  async publishDefinition(id: number, tenantId: number) {
    // Ensure valid nodes structure exists
    const def = await this.getDefinitionById(id, tenantId);
    if (!def.processes || def.processes.length === 0) {
       throw new BadRequestException('Cannot publish workflow without any valid processes');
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
      // 1. Delete existing transitions, actions, branches, fork-joins, and processes
      // Cascade rules in schema will delete actions and transitions if we delete processes
      await tx.workflowProcess.deleteMany({
        where: { workflowDefId }
      });

      await tx.workflowForkJoin.deleteMany({
        where: { workflowDefId }
      });

      // 2. Insert new processes
      const processMap = new Map(); // Keep track of old frontend ID to actual DB ID
      
      for (const node of nodes) {
        const createdProcess = await tx.workflowProcess.create({
          data: {
            workflowDefId,
            processCode: node.id.substring(0, 20), // using frontend ID as code placeholder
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
          }
        });
        
        processMap.set(node.id, createdProcess.id);

        // Insert Actions for this Process
        if (node.data?.actions && Array.isArray(node.data.actions)) {
           for (const act of node.data.actions) {
              await tx.workflowProcessAction.create({
                 data: {
                    processId: createdProcess.id,
                    actionCode: act.actionCode,
                    actionLabel: act.actionLabel || act.actionCode,
                    requiresComment: act.requiresComment || false,
                    requiresDocument: act.requiresDocument || false,
                    requiresReason: act.requiresReason || false,
                 }
              });
           }
        }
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
    return this.prisma.workflowInstanceV2.findMany({
      where: {
        tenantId,
        status: 'ORPHANED',
      },
      orderBy: { startedAt: 'desc' },
    });
  }

  async reassignOrphanedInstance(instanceId: bigint, newProcessId: number, tenantId: number, actorUserId: bigint) {
    return this.prisma.$transaction(async (tx) => {
      const instance = await tx.workflowInstanceV2.findFirst({
        where: { id: instanceId, tenantId, status: 'ORPHANED' },
      });
      if (!instance) throw new NotFoundException('Orphaned instance not found');

      await tx.workflowInstanceV2.update({
        where: { id: instanceId },
        data: {
          currentProcessId: newProcessId,
          status: 'ACTIVE',
          orphanReason: null,
        },
      });

      await tx.workflowAuditV2.create({
        data: {
          instanceId,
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
          await this.prisma.workflowInstanceV2.update({
            where: { id },
            data: { status: 'COMPLETED', completedAt: new Date() },
          });
          await this.prisma.workflowAuditV2.create({
            data: {
              instanceId: id,
              actionCode: 'FORCE_COMPLETE',
              actorUserId,
              remarks: 'Force-completed from orphaned state',
            },
          });
        } else if (action === 'CANCEL') {
          await this.prisma.workflowInstanceV2.update({
            where: { id },
            data: { status: 'CANCELLED' },
          });
          await this.prisma.workflowAuditV2.create({
            data: {
              instanceId: id,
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
  async getAuditTrail(instanceId: bigint) {
    return this.prisma.workflowAuditV2.findMany({
      where: { instanceId },
      orderBy: { createdAt: 'asc' },
    });
  }
}
