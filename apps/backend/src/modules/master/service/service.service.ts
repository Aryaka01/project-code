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

        department: {
          select: {
            id: true,
            name: true,
          },
        },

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

    return services.map((s) => ({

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

      department_name: s.department?.name ?? null,

      issuer_name: s.issuer?.name ?? null,

      sub_department_name: s.subDepartment?.name_en ?? null,

    }));

  }


  // ================= FIND ONE =================

  async findOne(id: number) {

    const s = await this.prisma.service.findUnique({

      where: { id },

      include: {

        department: true,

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

    return this.prisma.service.create({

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

  }


  // ================= UPDATE =================

  async update(id: number, dto: UpdateServiceDto) {

    return this.prisma.service.update({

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

    });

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
