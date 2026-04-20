import { Injectable, BadRequestException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { StartWorkflowDto, ExecuteActionDto } from './dto/execute-action.dto';

const STATUS_MAP: Record<string, string> = {
  Submit:            'P',
  Forward:           'F',
  Revert:            'RB',
  'Revert to Citizen': 'RBI',
  'Payment Request': 'PD',
  'Document Pending': 'DP',
  Approve:           'A',
  Reject:            'R',
};

@Injectable()
export class WfeTrackingService {
  constructor(private readonly prisma: PrismaService) {}

  async startWorkflow(dto: StartWorkflowDto) {
    const def = await this.prisma.wfeDefinition.findUnique({ where: { id: dto.definition_id } });
    if (!def) throw new NotFoundException('Workflow definition not found');

    const cfg: any = def.config_json;
    const startNode = cfg.nodes?.find((n: any) => n.type === 'startNode');
    if (!startNode) throw new BadRequestException('No startNode found in workflow config');

    const tracking = await this.prisma.wfeTracking.create({
      data: {
        application_id: dto.application_id,
        definition_id: dto.definition_id,
        node_id: startNode.id,
        role_id: dto.role_id ?? null,
        assigned_user_id: dto.assigned_user_id ?? null,
        status: 'PENDING',
        action_status: 'P',
      },
    });

    return tracking;
  }

  async executeAction(dto: ExecuteActionDto) {
    const current = await this.prisma.wfeTracking.findUnique({ where: { id: dto.tracking_id } });
    if (!current) throw new NotFoundException('Tracking entry not found');
    if (current.status === 'COMPLETED') throw new BadRequestException('Action already taken on this step');

    const def = await this.prisma.wfeDefinition.findUnique({ where: { id: current.definition_id! } });
    if (!def) throw new NotFoundException('Workflow definition not found');

    const cfg: any = def.config_json;
    const edge = cfg.edges?.find(
      (e: any) => e.source === current.node_id && e.label === dto.action,
    );
    if (!edge) throw new BadRequestException(`No edge for action "${dto.action}" from node "${current.node_id}"`);

    const nextNode = cfg.nodes?.find((n: any) => n.id === edge.target);
    const actionStatus = STATUS_MAP[dto.action] ?? 'F';
    const isEnd = nextNode?.type === 'endNode';

    // mark current as completed
    await this.prisma.wfeTracking.update({
      where: { id: current.id },
      data: {
        status: 'COMPLETED',
        action_taken: dto.action,
        action_status: actionStatus,
        remarks: dto.remarks ?? null,
        completed_at: new Date(),
      },
    });

    let nextTracking: any = null;
    if (!isEnd) {
      nextTracking = await this.prisma.wfeTracking.create({
        data: {
          application_id: current.application_id,
          definition_id: current.definition_id,
          node_id: edge.target,
          role_id: nextNode?.data?.role_id ?? null,
          assigned_user_id: dto.next_user_id ?? null,
          status: 'PENDING',
          action_status: actionStatus,
        },
      });
    }

    // write to t_forward_application
    await this.prisma.forwardApplication.create({
      data: {
        appSubId: current.application_id,
        nextRoleId: nextNode?.data?.role_id ?? null,
        nextUserId: dto.next_user_id ?? null,
        verifierUserId: dto.actor_user_id ?? 0,
        actionTaken: dto.action,
        actionStatus: actionStatus,
        approvStatus: actionStatus,
        verifierUserComment: dto.remarks ?? null,
        createdOn: new Date(),
        userAgent: 'wfe-engine',
      },
    });

    // write to t_application_history
    await this.prisma.applicationHistory.create({
      data: {
        serviceId: def.service_id,
        spTag: String(current.application_id),
        appId: String(current.application_id),
        applicationStatus: actionStatus,
        comments: dto.remarks ?? null,
        approverId: dto.actor_user_id ? String(dto.actor_user_id) : null,
        roleId: dto.actor_role_id ? String(dto.actor_role_id) : null,
        nextRoleId: nextNode?.data?.role_id ? String(nextNode.data.role_id) : null,
        addedDateTime: new Date(),
      },
    });

    return {
      completed: current,
      next: nextTracking,
      is_end: isEnd,
      end_node_name: isEnd ? nextNode?.data?.name : null,
    };
  }

  async getHistory(application_id: number) {
    return this.prisma.wfeTracking.findMany({
      where: { application_id },
      orderBy: { created_at: 'asc' },
    });
  }

  async getCurrent(application_id: number) {
    return this.prisma.wfeTracking.findFirst({
      where: { application_id, status: 'PENDING' },
      orderBy: { created_at: 'desc' },
    });
  }
}
