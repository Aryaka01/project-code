import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { CreateServiceDto, UpdateServiceDto } from './dto';
import { ServiceStatus } from '@prisma/client';

@Injectable()
export class ServiceService {

  constructor(private prisma: PrismaService) { }

  // ================= FIND ALL =================

  async findAll(filters?: {
    isActive?: boolean;
    search?: string;
    departmentIds?: number[];
  }) {

    const where: any = {};

    if (filters?.isActive !== undefined) {
      where.isActive = filters.isActive;
    }

    if (filters?.search) {
      where.OR = [

        {
          service_name: {
            contains: filters.search,
            mode: 'insensitive',
          },
        },

        {
          nameInHindi: {
            contains: filters.search,
            mode: 'insensitive',
          },
        },

        {
          module_name_bn: {
            contains: filters.search,
            mode: 'insensitive',
          },
        },

      ];
    }

    if (filters?.departmentIds?.length) {
      where.department_id = {
        in: filters.departmentIds,
      };
    }

    const services = await this.prisma.service.findMany({

      where,

      orderBy: {
        id: 'asc',
      },

      include: {

        issuer: {
          select: {
            id: true,
            name: true,
          },
        },

        subDepartment: {
          select: {
            id: true,
            name_en: true,
          },
        },

        act: {
          select: {
            id: true,
          },
        },

      },

    });

    // Fetch department names from master_definition (department_id now stores master_definition.id)
    const masterDefIds = [
      ...new Set(services.map((s) => s.department_id).filter((id): id is number => id != null)),
    ];
    const masterDefs = masterDefIds.length > 0
      ? await this.prisma.masterDefinition.findMany({
          where: { id: { in: masterDefIds } },
          select: { id: true, name: true },
        })
      : [];
    const masterDefNameMap = new Map<number, string>(masterDefs.map((d) => [d.id, d.name]));

    // Fetch tenant/project via raw SQL (stale Prisma client may not know these fields)
    const ids = services.map((s) => s.id);
    const tenantProjectMap: Record<number, { tenantId: number | null; projectId: number | null; tenantName: string | null; tenantCode: string | null; projectName: string | null; projectCode: string | null }> = {};
    if (ids.length) {
      // Inline IDs directly to avoid Prisma array-param limitations
      const idList = ids.map(Number).filter(Number.isFinite).join(',');
      const rows = await this.prisma.$queryRawUnsafe<any[]>(`
        SELECT s.id,
               s.tenant_id          AS "tenantId",
               s.project_id         AS "projectId",
               t.name               AS "tenantName",
               t.tenant_id_code     AS "tenantCode",
               p.name               AS "projectName",
               COALESCE(p.project_id_code, p.code) AS "projectCode"
        FROM m_service s
        LEFT JOIN tenants t ON t.id = s.tenant_id
        LEFT JOIN tenant_projects p ON p.id = s.project_id
        WHERE s.id IN (${idList})
      `);
      for (const r of rows) {
        tenantProjectMap[Number(r.id)] = r;
      }
    }

    return services.map((s) => {
      const tp = tenantProjectMap[s.id];
      return {

        ...s,

        // convert DB → old frontend structure

        service_name: s.service_name,

        nameInHindi: s.nameInHindi,

        sub_department: s.sub_department_id
          ? String(s.sub_department_id)
          : '',

        act_name: s.act_id
          ? String(s.act_id)
          : '',

        service_go_live_date: s.service_go_live_date,

        service_end_date: s.service_end_date,

        department_name: s.department_id ? (masterDefNameMap.get(s.department_id) ?? null) : null,

        issuer_name: s.issuer?.name ?? null,

        sub_department_name: s.subDepartment?.name_en ?? null,

        tenantId: tp?.tenantId ?? null,
        projectId: tp?.projectId ?? null,
        tenant: tp?.tenantName ? { id: tp.tenantId, name: tp.tenantName, tenant_ID: tp.tenantCode } : null,
        project: tp?.projectName ? { id: tp.projectId, name: tp.projectName, project_ID: tp.projectCode, code: tp.projectCode } : null,

      };
    });

  }


  // ================= FIND ONE =================

  async findOne(id: number) {

    const s = await this.prisma.service.findUnique({

      where: { id },

      include: {

        issuer: true,

        subDepartment: true,

        act: true,

      },

    });

    if (!s) return null;

    return {

      ...s,

      service_name: s.service_name,

      nameInHindi: s.nameInHindi,

      sub_department: s.sub_department_id
        ? String(s.sub_department_id)
        : '',

      act_name: s.act_id
        ? String(s.act_id)
        : '',

      service_go_live_date: s.service_go_live_date,

      service_end_date: s.service_end_date,

    };

  }


  // ================= CREATE =================

  async create(dto: CreateServiceDto) {

    const created = await this.prisma.service.create({

      data: {

        // service_id: dto.service_id,

        department_id: dto.department_id,

        sub_department_id:
          dto.sub_department
            ? Number(dto.sub_department)
            : null,

        issuer_id: dto.issuer_id,

        service_level: dto.service_level,

        comments: dto.comments,


        // module name multilingual
        service_name:
          dto.module_name?.en
          || dto.service_name
          || null,

        nameInHindi:
          dto.module_name?.hi
          || dto.nameInHindi
          || null,

        module_name_bn:
          dto.module_name?.bn
          || null,


        service_status:
          dto.service_status?.toUpperCase() as any,


        service_go_live_date:
          dto.module_go_live_date
            ? new Date(dto.module_go_live_date)
            : null,

        service_end_date:
          dto.module_valid_till
            ? new Date(dto.module_valid_till)
            : null,


        act_id:
          dto.act_name && !isNaN(Number(dto.act_name))
            ? Number(dto.act_name)
            : null,


        srs_module_id:
          dto.srs_module_id || null,


        isActive:
          dto.isActive ?? true,

      },

    });

    // Raw SQL for tenant/project (Prisma client may not have regenerated yet)
    const tenantId = dto.tenantId ?? null;
    const projectId = dto.projectId ?? null;
    await this.prisma.$executeRawUnsafe(
      `UPDATE m_service SET tenant_id = $1, project_id = $2 WHERE id = $3`,
      tenantId, projectId, created.id,
    );

    return created;

  }


  // ================= UPDATE =================

  async update(id: number, dto: UpdateServiceDto) {

    await this.prisma.service.update({

      where: { id },

      data: {

        service_id: dto.service_id,

        department_id: dto.department_id,

        sub_department_id:
          dto.sub_department
            ? Number(dto.sub_department)
            : undefined,

        issuer_id: dto.issuer_id,

        service_level: dto.service_level,

        comments: dto.comments,


        service_name:
          dto.module_name?.en
          || dto.service_name
          || undefined,

        nameInHindi:
          dto.module_name?.hi
          || dto.nameInHindi
          || undefined,

        module_name_bn:
          dto.module_name?.bn
          || undefined,


        service_status:
          dto.service_status?.toUpperCase() as any,


        service_go_live_date:
          dto.module_go_live_date
            ? new Date(dto.module_go_live_date)
            : undefined,

        service_end_date:
          dto.module_valid_till
            ? new Date(dto.module_valid_till)
            : undefined,


        act_id:
          dto.act_name && !isNaN(Number(dto.act_name))
            ? Number(dto.act_name)
            : undefined,

        srs_module_id:
          dto.srs_module_id,


        isActive:
          dto.isActive,

      },

      // Select only stable columns — excludes tenantId/projectId which may differ
      // between the stale Prisma client and the current DB schema
      select: { id: true },

    });

    const updated = { id };

    // Raw SQL for tenant/project (Prisma client may not have regenerated yet)
    if (dto.tenantId !== undefined || dto.projectId !== undefined) {
      await this.prisma.$executeRawUnsafe(
        `UPDATE m_service SET tenant_id = $1, project_id = $2 WHERE id = $3`,
        dto.tenantId ?? null, dto.projectId ?? null, id,
      );
    }

    return updated;

  }

  // ================= DMS =================

  async getDms(serviceId: number) {

    const service = await this.prisma.service.findUnique({

      where: { id: serviceId },

      select: {

        id: true,

        service_id: true,

        service_name: true,

        service_status: true,

        dms: true,

        document_checklist_mapping: true,

        document_type_mapping: true,

        document_checkpoint_mapping: true,

      },

    });

    if (!service) return null;

    return {

      serviceId: service.id,

      serviceName: service.service_name,

      serviceStatus: service.service_status,

      dms: service.dms,

      document_checklist_mapping: service.document_checklist_mapping,

      document_type_mapping: service.document_type_mapping,

      document_checkpoint_mapping: service.document_checkpoint_mapping,

    };

  }



  async saveDms(serviceId: number, dmsData: any) {

    return this.prisma.service.update({

      where: { id: serviceId },

      data: {

        dms: dmsData,

        updatedAt: new Date(),

      },

    });

  }


  // ================= DELETE =================

  async delete(id: number) {

    return this.prisma.service.delete({

      where: { id },

    });

  }


  // ================= TOGGLE =================

  async toggle(id: number) {

    const s = await this.prisma.service.findUnique({

      where: { id },

    });

    return this.prisma.service.update({

      where: { id },

      data: {

        isActive: !s?.isActive,

      },

    });

  }

}
