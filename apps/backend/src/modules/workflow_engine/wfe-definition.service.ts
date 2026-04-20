import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { SaveDefinitionDto } from './dto/save-definition.dto';

// Remove duplicate node IDs — keep startNode over taskNode, else keep last
function deduplicateNodes(nodes: any[]): any[] {
  const map = new Map<string, any>();
  for (const n of nodes) {
    const existing = map.get(n.id);
    if (!existing || n.type === 'startNode' || n.type === 'endNode') {
      map.set(n.id, n);
    }
  }
  return Array.from(map.values());
}

function cleanConfig(cfg: any): any {
  if (!cfg || typeof cfg !== 'object') return cfg;
  const nodes = deduplicateNodes(cfg.nodes || []).map(({ selected, dragging, positionAbsolute, ...n }: any) => n);
  return { ...cfg, nodes };
}

@Injectable()
export class WfeDefinitionService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(service_id?: string) {
    return this.prisma.wfeDefinition.findMany({
      where: service_id ? { service_id } : undefined,
      orderBy: [{ service_id: 'asc' }, { version: 'desc' }],
    });
  }

  async findOne(id: number) {
    const def = await this.prisma.wfeDefinition.findUnique({ where: { id } });
    if (!def) throw new NotFoundException(`WfeDefinition #${id} not found`);
    return def;
  }

  async create(dto: SaveDefinitionDto) {
    const latest = await this.prisma.wfeDefinition.findFirst({
      where: { service_id: dto.service_id },
      orderBy: { version: 'desc' },
    });
    const version = latest ? latest.version + 1 : 1;
    return this.prisma.wfeDefinition.create({
      data: {
        service_id: dto.service_id,
        name: dto.name,
        version,
        config_json: cleanConfig(dto.config_json),
        is_active: dto.is_active ?? false,
      },
    });
  }

  async update(id: number, dto: Partial<SaveDefinitionDto>) {
    await this.findOne(id);
    return this.prisma.wfeDefinition.update({
      where: { id },
      data: {
        ...(dto.name && { name: dto.name }),
        ...(dto.config_json && { config_json: cleanConfig(dto.config_json) }),
        ...(dto.is_active !== undefined && { is_active: dto.is_active }),
      },
    });
  }

  async publish(id: number) {
    const def = await this.findOne(id);
    // deactivate others for same service
    await this.prisma.wfeDefinition.updateMany({
      where: { service_id: def.service_id, id: { not: id } },
      data: { is_active: false },
    });
    return this.prisma.wfeDefinition.update({
      where: { id },
      data: { is_active: true },
    });
  }

  async remove(id: number) {
    await this.findOne(id);
    return this.prisma.wfeDefinition.delete({ where: { id } });
  }

  async getActiveForService(service_id: string) {
    const def = await this.prisma.wfeDefinition.findFirst({
      where: { service_id, is_active: true },
      orderBy: { version: 'desc' },
    });
    if (!def) throw new NotFoundException(`No active workflow for service ${service_id}`);
    return def;
  }

  async getRoles() {
    return this.prisma.roles.findMany({
      where: { is_active: true },
      select: { id: true, name: true },
      orderBy: { name: 'asc' },
    });
  }

  async getTenants() {
    return this.prisma.tenant.findMany({
      where: { is_active: true },
      select: { id: true, name: true },
      orderBy: { name: 'asc' },
    });
  }

  async getProjects(tenant_id: number) {
    return this.prisma.tenantProject.findMany({
      where: { tenant_id, is_active: true },
      select: { id: true, name: true, code: true },
      orderBy: { name: 'asc' },
    });
  }

  async getServices(tenant_id: number, project_id: number) {
    return this.prisma.service.findMany({
      where: { tenantId: tenant_id, projectId: project_id },
      select: { id: true, service_id: true, service_name: true },
      orderBy: { service_name: 'asc' },
    });
  }
}
