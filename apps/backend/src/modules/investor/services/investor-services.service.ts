import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { YnFlag, OptionSourceType } from '@prisma/client';
import { DraftApplicationDto } from './dto/submit-application.dto';
import { CommonDocumentService } from '../../common/document/document.service';

// Configuration Constants
const CAF_SERVICE_ID = '591.0';
const APP_STATUS_APPROVED = 'A';

@Injectable()
export class InvestorServicesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly commonDocumentService: CommonDocumentService,
  ) { }

  private normalizeLocale(locale?: string): 'en' | 'hi' {
    const normalized = String(locale ?? 'en').trim().toLowerCase();
    return normalized.startsWith('hi') ? 'hi' : 'en';
  }

  private resolveServiceNameByLocale(
    locale: 'en' | 'hi',
    service: { service_name?: string | null; nameInHindi?: string | null } | null | undefined,
  ): string {
    const en = String(service?.service_name ?? '').trim();
    const hi = String(service?.nameInHindi ?? '').trim();
    if (locale === 'hi') return hi || en || 'Unknown Service';
    return en || hi || 'Unknown Service';
  }

  private pickLocalizedText(
    componentProps: any,
    key: string,
    locale: 'en' | 'hi',
    fallback?: string | null,
  ): string {
    const fallbackText = fallback == null ? '' : String(fallback);
    if (!componentProps || typeof componentProps !== 'object') return fallbackText;
    const i18n = (componentProps as any).i18n;
    if (!i18n || typeof i18n !== 'object') return fallbackText;
    const bucket = (i18n as any)[key];
    if (!bucket || typeof bucket !== 'object') return fallbackText;

    const direct = bucket[locale];
    if (typeof direct === 'string' && direct.trim() !== '') return direct;
    const english = bucket.en;
    if (typeof english === 'string' && english.trim() !== '') return english;
    return fallbackText;
  }

  private resolveFieldLabel(
    locale: 'en' | 'hi',
    customLabel: string | null | undefined,
    nameEn: string | null | undefined,
    nameHi: string | null | undefined,
    componentProps?: any,
  ): string {
    const custom = String(customLabel ?? '').trim();
    const en = String(nameEn ?? '').trim();
    const hi = String(nameHi ?? '').trim();

    // Explicit localized label from component props (if present)
    const localized = this.pickLocalizedText(componentProps, 'label', locale, '');
    if (localized.trim() !== '') return localized;

    if (locale === 'hi') {
      // If custom label is absent or just same as EN master, prefer Hindi master label.
      if (!custom || (en && custom === en)) {
        return hi || en || custom;
      }
      return custom;
    }

    return custom || en || hi;
  }

  private async ensureSpApplication(options: {
    submissionId: number;
    serviceId: string;
    formTypeId: number;
    userId: number;
    parentSubId?: number;
    unitName?: string | null;
    ipAddress?: string;
    userAgent?: string;
  }) {
    const existing = await this.prisma.spApplication.findFirst({
      where: { appId: BigInt(options.submissionId) },
      select: { sno: true },
    });
    if (existing?.sno) {
      return existing.sno;
    }

    const service = await this.prisma.service.findFirst({
      where: { service_id: options.serviceId },
      select: { service_name: true, swcs_service_id: true, department_id: true },
    });

    const department = service?.department_id
      ? await this.prisma.department.findUnique({
        where: { id: service.department_id },
        select: { uniqueTag: true },
      })
      : null;

    const now = new Date();
    const created = await this.prisma.spApplication.create({
      data: {
        spTag: department?.uniqueTag || '',
        spAppId: service?.swcs_service_id ? String(service.swcs_service_id) : options.serviceId,
        appId: BigInt(options.submissionId),
        appName: service?.service_name || 'Service Application',
        appFields: {},
        appStatus: 'P',
        appComments: 'Application submitted',
        appDistt: '0',
        appDisttName: '',
        appLocation: '',
        isAppliedByCaf: null,
        cafId: options.parentSubId || 0,
        cafType: null,
        unitName: options.unitName || '',
        revertedCallBackUrl: `/investor/services/${options.serviceId}/apply/${options.formTypeId}?submissionId=${options.submissionId}`,
        printAppCallBackUrl: `/investor/applications/${options.submissionId}`,
        downloadCertificateCallBackUrl: '',
        userId: BigInt(options.userId),
        createdOn: now,
        updatedOn: now,
        isActive: 'Y',
        remoteServer: options.ipAddress || '',
        userAgent: options.userAgent || '',
        param1: BigInt(0),
        param2: '',
        param3: '',
        param4: '',
        param5: '',
        isOfflineApplication: 'N',
        isUploadedSignedCertificate: 'N',
        deemedApproved: '0',
      },
      select: { sno: true },
    });

    return created.sno;
  }

  private async loadMasterTableOptionsById(
    masterTableId: number,
    parentValue?: any,
    query?: { q?: string; take?: number; includeInactive?: boolean },
  ): Promise<Array<{ label: string; value: string | number }>> {
    const mt = await this.prisma.master_tables.findUnique({
      where: { id: masterTableId },
      select: {
        id: true,
        master_code: true,
        table_name: true,
        schema_name: true,
        value_column: true,
        label_column: true,
        secondary_label: true,
        default_filter: true,
        default_order_by: true,
        parent_column: true,
        is_active_column: true,
        is_active_value: true,
      },
    });

    if (!mt) return [];

    const cleanIdent = (v: string) => String(v ?? '').replace(/"/g, '').trim();
    const isSafeIdent = (v: string) => /^[a-zA-Z_][a-zA-Z0-9_]*$/.test(v);

    const schema = cleanIdent(mt.schema_name ?? 'public');
    const table = cleanIdent(mt.table_name ?? '');
    const valueCol = cleanIdent(mt.value_column ?? '');
    const labelCol = cleanIdent(mt.label_column ?? '');
    const secondaryLabel = mt.secondary_label ? cleanIdent(mt.secondary_label) : null;
    const activeCol = mt.is_active_column ? cleanIdent(mt.is_active_column) : null;
    const activeVal = mt.is_active_value ? String(mt.is_active_value) : null;
    const parentCol = mt.parent_column ? cleanIdent(mt.parent_column) : null;

    if (!schema || !table || !valueCol || !labelCol) return [];
    if (![schema, table, valueCol, labelCol].every(isSafeIdent)) return [];

    const whereClauses: string[] = [];
    const params: any[] = [];

    const masterCode = String(mt.master_code ?? '').toUpperCase();
    const includeInactive = query?.includeInactive === true || masterCode === 'COUNTRY' || masterCode === 'STATE';

    if (!includeInactive && activeCol && activeVal) {
      params.push(activeVal);
      whereClauses.push(`"${activeCol}"::text = $${params.length}`);
    }

    if (mt.default_filter && typeof mt.default_filter === 'object') {
      const df = mt.default_filter as any;
      for (const [k, v] of Object.entries(df)) {
        const col = cleanIdent(k);
        if (!isSafeIdent(col)) continue;
        params.push(v);
        whereClauses.push(`"${col}" = $${params.length}`);
      }
    }

    if (parentCol && parentValue !== undefined && parentValue !== null && parentValue !== '') {
      if (Array.isArray(parentValue)) {
        const vals = parentValue
          .flatMap((x) => (typeof x === 'string' ? x.split(',') : [x]))
          .map((x) => (typeof x === 'string' ? x.trim() : x))
          .filter((x) => x !== '' && x !== null && x !== undefined);
        if (vals.length) {
          const placeholders: string[] = [];
          for (const v of vals) {
            params.push(String(v));
            placeholders.push(`$${params.length}`);
          }
          whereClauses.push(`"${parentCol}"::text IN (${placeholders.join(', ')})`);
        }
      } else {
        params.push(String(parentValue));
        whereClauses.push(`"${parentCol}"::text = $${params.length}`);
      }
    }

    const q = query?.q?.trim();
    if (q) {
      params.push(`%${q}%`);
      const p = `$${params.length}`;
      if (secondaryLabel) {
        whereClauses.push(`("${labelCol}"::text ILIKE ${p} OR "${secondaryLabel}"::text ILIKE ${p})`);
      } else {
        whereClauses.push(`"${labelCol}"::text ILIKE ${p}`);
      }
    }

    const whereSql = whereClauses.length ? `WHERE ${whereClauses.join(' AND ')}` : '';
    const orderBy = mt.default_order_by && mt.default_order_by.trim() ? mt.default_order_by : `"${labelCol}" ASC`;
    const labelExpr = secondaryLabel
      ? `(COALESCE("${labelCol}"::text, '') || ' (' || COALESCE("${secondaryLabel}"::text, '') || ')') AS label`
      : `"${labelCol}"::text AS label`;
    const take = typeof query?.take === 'number' && query.take > 0 ? Math.min(query.take, 20000) : 5000;

    const sql = `
      SELECT "${valueCol}"::text AS value, ${labelExpr}
      FROM "${schema}"."${table}"
      ${whereSql}
      ORDER BY ${orderBy}
      LIMIT ${take}
    `;

    try {
      const rows = await this.prisma.$queryRawUnsafe<any[]>(sql, ...params);
      return (rows ?? []).map((r) => ({ label: r?.label ?? String(r?.value ?? ''), value: r?.value }));
    } catch {
      return [];
    }
  }

  // ✅ RESTORED: Helper to map UI category to DB values
  private getCategoryLabel(type: string): string {
    switch (type) {
      case 'pre-establishment': return 'Pre-Establishment';
      case 'pre-operation': return 'Pre-Operation';
      case 'post-operation': return 'Post-Operation';
      default: return 'Pre-Establishment';
    }
  }

  private normalizeCategoryToken(value: string) {
    return String(value || '').toLowerCase().replace(/[\s_-]+/g, '');
  }

  private isLifecycleCategory(value: string) {
    const v = this.normalizeCategoryToken(value);
    return v.includes('preestablishment') || v.includes('preoperation') || v.includes('postoperation');
  }

  private categoryMatchesRequested(rawCategory: string, requestedCategory: string) {
    const category = this.normalizeCategoryToken(rawCategory);
    const requested = this.normalizeCategoryToken(requestedCategory);
    if (!category) return true;
    if (!this.isLifecycleCategory(category)) return true;
    return category.includes(requested);
  }

  async getDepartments() {
    return this.prisma.department.findMany({
      where: { isActive: true },
      orderBy: { name: 'asc' },
      select: { id: true, name: true }
    });
  }

  async getServices(departmentId: number, categoryType: string, locale?: string) {
    const normalizedLocale = this.normalizeLocale(locale);
    const normalizeServiceId = (id: string | null | undefined) => String(id ?? '').trim().replace(/\.0$/, '');

    // 1) Base list from department services (same source as admin page)
    const services = await this.prisma.service.findMany({
      where: { department_id: departmentId, isActive: true },
      orderBy: { id: 'asc' },
      select: {
        id: true,
        service_id: true,
        service_name: true,
        nameInHindi: true,
        is_caf_required: true,
        service_level: true,
      },
    });

    if (services.length === 0) return [];

    const serviceIdCandidates = Array.from(
      new Set(
        services.flatMap((service) => {
          const raw = String(service.service_id ?? '').trim();
          const base = normalizeServiceId(raw);
          return [raw, base, `${base}.0`].filter(Boolean);
        }),
      ),
    );

    // 2) Fetch mappings for these services (department-specific first, then shared)
    const formMappings = await this.prisma.formMapping.findMany({
      where: {
        OR: [{ department_id: departmentId }, { department_id: 0 }],
        is_active: YnFlag.Y,
        service_id: { in: serviceIdCandidates },
      },
      orderBy: [{ department_id: 'desc' }, { form_type_id: 'asc' }, { id: 'desc' }],
      select: { service_id: true, form_type_id: true, form_name: true } // ✅ Also fetch form_name
    });

    // Pick one preferred mapping per service (avoid repeated service rows)
    const preferredMappings = new Map<string, { form_type_id: number; form_name: string | null }>();
    for (const mapping of formMappings) {
      const normalizedId = normalizeServiceId(mapping.service_id);
      if (!preferredMappings.has(normalizedId)) {
        preferredMappings.set(normalizedId, {
          form_type_id: mapping.form_type_id,
          form_name: mapping.form_name ?? null,
        });
      }
    }

    // 3. Fetch Service Details (Timeline, Fee, etc.)
    const serviceDetails = await this.prisma.serviceDetail.findMany({
      where: { serviceId: { in: serviceIdCandidates } },
      select: { serviceId: true, timeline: true, feeStructureDocument: true, serviceCategory: true }
    });

    // 4. Create Maps for instant lookup
    const detailsMapByNormalizedId = new Map<string, (typeof serviceDetails)[number]>();
    serviceDetails.forEach((detail) => {
      const key = normalizeServiceId(detail.serviceId);
      if (!detailsMapByNormalizedId.has(key)) {
        detailsMapByNormalizedId.set(key, detail);
      }
    });

    // 5. Merge Data - iterate department services (one row per service)
    let mappedServices = services.map((s) => {
      const normalizedId = normalizeServiceId(s.service_id);
      const mapping = preferredMappings.get(normalizedId);
      const details = detailsMapByNormalizedId.get(normalizedId);
      const localizedServiceName = this.resolveServiceNameByLocale(
        normalizedLocale,
        { service_name: s.service_name, nameInHindi: (s as any).nameInHindi },
      );

      // Combine Service Name and Form Name for clarity
      const displayName = mapping?.form_name
        ? `${localizedServiceName} (${mapping.form_name})`
        : localizedServiceName;

      return {
        id: `${s.id}_${mapping?.form_type_id ?? 0}`,
        serviceCode: s.service_id ?? '',
        name: displayName,
        fee: details?.feeStructureDocument ?? 'As per rules',
        timeline: details?.timeline ? `${details.timeline} Days` : 'Not Specified',
        formTypeId: mapping?.form_type_id ?? 0,
        isCafRequired: s.is_caf_required ?? false,
        category: details?.serviceCategory || ''
      };
    });

    return mappedServices;
  }

  async getApprovedCAFs(userId: number) {
    if (!userId || isNaN(userId)) return [];

    const cafs = await this.prisma.applicationSubmission.findMany({
      where: {
        userId: BigInt(userId),
        serviceId: { in: ['591.0', '943.0'] }, // Both old and new CAF service IDs
        applicationStatus: 'A' // Approved
      },
      select: { submissionId: true, unitName: true }
    });

    return cafs.map(c => ({
      cafId: c.submissionId.toString(),
      label: c.unitName ? `${c.unitName} (CAF ID: ${c.submissionId})` : `CAF ID - ${c.submissionId}`
    }));
  }

  async submitApplication(userId: number, dto: any, ipAddress: string = '127.0.0.1', userAgent: string = 'System') {
    const service = await this.prisma.service.findFirst({
      where: { service_id: dto.serviceId },
      select: { department_id: true, service_name: true },
    });

    let submission: any = null;
    const requestedSubmissionId = Number(dto.submissionId || 0);

    if (requestedSubmissionId > 0) {
      const existing = await this.prisma.applicationSubmission.findFirst({
        where: {
          submissionId: requestedSubmissionId,
          userId: BigInt(userId),
          serviceId: dto.serviceId,
        },
        select: { submissionId: true },
      });
      if (!existing) {
        throw new BadRequestException('Draft submission not found.');
      }

      submission = await this.prisma.applicationSubmission.update({
        where: { submissionId: requestedSubmissionId },
        data: {
          applicationStatus: 'P',
          fieldValue: dto.formData,
          formId: dto.formTypeId,
          deptId: service?.department_id ?? 0,
          parentSubId: dto.cafId ? Number(dto.cafId) : 0,
          landrigionId: 0,
          ipAddress: ipAddress,
          userAgent: userAgent,
        },
      });
    } else {
      submission = await this.prisma.applicationSubmission.create({
        data: {
          serviceId: dto.serviceId,
          userId: BigInt(userId),
          applicationStatus: 'P',
          fieldValue: dto.formData,
          formId: dto.formTypeId,
          deptId: service?.department_id ?? 0,
          parentSubId: dto.cafId ? Number(dto.cafId) : 0,
          landrigionId: 0,
          ipAddress: ipAddress,
          userAgent: userAgent,
        }
      });
    }

    await this.ensureSpApplication({
      submissionId: Number(submission.submissionId),
      serviceId: String(dto.serviceId),
      formTypeId: Number(dto.formTypeId || 1),
      userId: Number(userId),
      parentSubId: dto.cafId ? Number(dto.cafId) : 0,
      unitName: submission?.unitName || service?.service_name || '',
      ipAddress,
      userAgent,
    });

    await this.commonDocumentService.syncDocumentMappings({
      submissionId: Number(submission.submissionId),
      userId: BigInt(userId),
      serviceId: String(dto.serviceId),
      deptId: Number(service?.department_id || 0),
      ipAddress,
      userAgent,
    });

    return {
      success: true,
      submissionId: submission.submissionId.toString(),
      message: 'Application submitted successfully'
    };
  }

  async createOrGetDraft(
    userId: number,
    dto: DraftApplicationDto,
    ipAddress: string = '127.0.0.1',
    userAgent: string = 'System',
  ) {
    const service = await this.prisma.service.findFirst({
      where: { service_id: dto.serviceId },
      select: { department_id: true },
    });

    const existing = await this.prisma.applicationSubmission.findFirst({
      where: {
        userId: BigInt(userId),
        serviceId: dto.serviceId,
        formId: dto.formTypeId,
        applicationStatus: 'I',
        parentSubId: dto.cafId ? Number(dto.cafId) : 0,
      },
      orderBy: { submissionId: 'desc' },
      select: { submissionId: true },
    });

    if (existing?.submissionId) {
      return {
        success: true,
        submissionId: Number(existing.submissionId),
        status: 'I',
      };
    }

    const created = await this.prisma.applicationSubmission.create({
      data: {
        serviceId: dto.serviceId,
        userId: BigInt(userId),
        applicationStatus: 'I',
        fieldValue: { fields: {}, addMore: {} },
        formId: dto.formTypeId,
        deptId: service?.department_id ?? 0,
        parentSubId: dto.cafId ? Number(dto.cafId) : 0,
        landrigionId: 0,
        ipAddress: ipAddress,
        userAgent: userAgent,
      },
      select: { submissionId: true, applicationStatus: true },
    });

    return {
      success: true,
      submissionId: Number(created.submissionId),
      status: created.applicationStatus,
    };
  }

  private async loadMasterOptions(masterTableId: number) {
    const mt = await this.prisma.master_tables.findUnique({ where: { id: masterTableId } });
    if (!mt) return [];
    const schema = mt.schema_name || 'public';
    const table = mt.table_name;
    const valueCol = mt.value_column;
    const labelCol = mt.label_column;
    const sql = `SELECT "${valueCol}"::text as value, "${labelCol}"::text as label FROM "${schema}"."${table}" WHERE is_active = true LIMIT 5000`;
    try {
      const rows = await this.prisma.$queryRawUnsafe<any[]>(sql);
      return rows.map(r => ({ label: r.label, value: r.value }));
    } catch { return []; }
  }

  async getMasterTableOptions(
    masterTableId: number,
    parentValue?: string | string[],
    query?: { q?: string; take?: number; includeInactive?: boolean },
  ) {
    let normalized: any = parentValue;
    if (typeof parentValue === 'string' && parentValue.includes(',')) {
      normalized = parentValue.split(',').map((x) => x.trim()).filter(Boolean);
    }
    return this.loadMasterTableOptionsById(masterTableId, normalized, query);
  }

  async getFormConfig(serviceId: string, formTypeId: number, locale?: string) {
    const normalizedLocale = this.normalizeLocale(locale);
    const mapping = await this.prisma.formMapping.findFirst({
      where: { service_id: serviceId, form_type_id: formTypeId, is_active: YnFlag.Y }
    });

    if (!mapping) throw new NotFoundException('Form not found for this service.');

    const service = await this.prisma.service.findFirst({
      where: { service_id: serviceId },
      select: { service_name: true, nameInHindi: true, service_id: true, dms: true },
    });

    const pages = await this.prisma.formPageMaster.findMany({
      where: { service_id: serviceId, form_id: formTypeId, is_active: YnFlag.Y },
      orderBy: { preference: 'asc' }
    });
    const pageIds = pages.map(p => p.id);

    const pageCats = await this.prisma.formPageCategoryMapping.findMany({
      where: { page_id: { in: pageIds }, is_active: YnFlag.Y },
      orderBy: [{ page_id: 'asc' }, { preference: 'asc' }]
    });
    const catIds = [...new Set(pageCats.map(c => c.category_id))];
    const cats = await this.prisma.formCategory.findMany({ where: { id: { in: catIds } } });
    const catMap = new Map(
      cats.map((c: any) => [
        c.id,
        normalizedLocale === 'hi'
          ? (c.nameInHindi || c.categoryName || c.nameAlt || 'Category')
          : (c.categoryName || c.nameAlt || 'Category'),
      ]),
    );

    const fields = await this.prisma.formBuilderField.findMany({
      where: { service_id: serviceId, form_id: formTypeId, is_active: YnFlag.Y },
      orderBy: [{ page_id: 'asc' }, { category_id: 'asc' }, { preference: 'asc' }],
      include: { formField: true, optionConfig: true }
    });

    const addMoreGroups = await this.prisma.formAddMoreGroup.findMany({
      where: { service_id: serviceId, form_id: formTypeId, is_active: YnFlag.Y },
      include: { columns: { orderBy: { col_order: 'asc' }, include: { builderField: { include: { formField: true, optionConfig: true } } } } }
    });

    const rules = await this.prisma.formRule.findMany({
      where: {
        service_id: serviceId,
        form_id: formTypeId,
        is_active: YnFlag.Y,
      },
      orderBy: { id: 'asc' },
      select: {
        id: true,
        scope: true,
        when_json: true,
        then_json: true,
        is_active: true,
      },
    });

    const pagesOut: any[] = [];
    for (const p of pages) {
      const pCats = pageCats.filter(pc => pc.page_id === p.id);
      const catsOut: any[] = [];

      for (const pc of pCats) {
        const cFields = fields.filter(f => f.page_id === p.id && f.category_id === pc.category_id);
        const fieldsOut: any[] = [];

        for (const f of cFields) {
          let options: any = [];
          let masterCode: string | null = null;
          let parentFieldCode: string | null = null;

          if (f.optionConfig) {
            if (f.optionConfig.source_type === OptionSourceType.STATIC && f.optionConfig.static_options) {
              try {
                // Handle JSON safely (Prisma might return string or object)
                const parsedOpts = typeof f.optionConfig.static_options === 'string'
                  ? JSON.parse(f.optionConfig.static_options)
                  : f.optionConfig.static_options;

                options = Array.isArray(parsedOpts) ? parsedOpts.map((o: any) => ({
                  label: o.label || o.name || String(o.value),
                  value: String(o.value) // Ensure value is a string for Radio/Dropdown matching
                })) : [];
              } catch { options = []; }
            } else if (f.optionConfig.source_type === OptionSourceType.MASTER && f.optionConfig.master_table_id) {

              // 1. Fetch the master code (e.g. "DISTRICT", "STATE")
              const mt = await this.prisma.master_tables.findUnique({ where: { id: f.optionConfig.master_table_id } });
              masterCode = mt?.master_code || null;

              // 2. Resolve cascading parent
              if (f.optionConfig.parent_builder_field_id) {
                const pField = await this.prisma.formBuilderField.findUnique({
                  where: { id: f.optionConfig.parent_builder_field_id },
                  include: { formField: true }
                });
                parentFieldCode = pField?.formField?.formCheckId || null;
              } else {
                // No parent, safe to preload options
                options = await this.loadMasterOptions(f.optionConfig.master_table_id);
              }
            }
          }

          const amGroups = await Promise.all(
            addMoreGroups
              .filter(g => g.trigger_builder_field_id === f.id)
              .map(async (g) => ({
                id: g.id,
                label: g.label,
                min_rows: g.min_rows,
                max_rows: g.max_rows,
                columns: await Promise.all(g.columns.map(async (col) => {
                  const bf = col.builderField;

                  let colOptions: any[] = [];
                  let colMasterCode: string | null = null;
                  let colParentFieldCode: string | null = null;

                  if (bf?.optionConfig) {
                    if (bf.optionConfig.source_type === OptionSourceType.STATIC && bf.optionConfig.static_options) {
                      try {
                        const parsed = typeof bf.optionConfig.static_options === 'string'
                          ? JSON.parse(bf.optionConfig.static_options)
                          : bf.optionConfig.static_options;
                        colOptions = Array.isArray(parsed)
                          ? parsed.map((o: any) => ({
                            label: o.label || o.name || String(o.value),
                            value: String(o.value),
                          }))
                          : [];
                      } catch { colOptions = []; }
                    } else if (bf.optionConfig.source_type === OptionSourceType.MASTER && bf.optionConfig.master_table_id) {
                      const mt = await this.prisma.master_tables.findUnique({ where: { id: bf.optionConfig.master_table_id } });
                      colMasterCode = mt?.master_code || null;

                      if (bf.optionConfig.parent_builder_field_id) {
                        const pField = await this.prisma.formBuilderField.findUnique({
                          where: { id: bf.optionConfig.parent_builder_field_id },
                          include: { formField: true }
                        });
                        colParentFieldCode = pField?.formField?.formCheckId || null;
                      } else {
                        colOptions = await this.loadMasterOptions(bf.optionConfig.master_table_id);
                      }
                    }
                  }

                  return {
                    id: col.id,
                    builder_field_id: bf?.id,
                    field_code: bf?.formField?.formCheckId,
                    label: this.resolveFieldLabel(
                      normalizedLocale,
                      bf?.custom_label,
                      bf?.formField?.name,
                      bf?.formField?.nameInHindi,
                      bf?.component_props,
                    ),
                    input_type: bf?.input_type,
                    placeholder: this.pickLocalizedText(
                      bf?.component_props,
                      'placeholder',
                      normalizedLocale,
                      bf?.placeholder,
                    ),
                    is_required: bf?.is_required,
                    is_readonly: bf?.is_readonly,
                    grid_span: bf?.gridSpan,
                    validation_rule: bf?.validation_rule,
                    component_props: bf?.component_props,
                    options: colOptions,
                    option_config: bf?.optionConfig ? {
                      source_type: bf.optionConfig.source_type,
                      master_table_id: bf.optionConfig.master_table_id,
                      parent_builder_field_id: bf.optionConfig.parent_builder_field_id,
                    } : null,
                    master_code: colMasterCode,
                    parent_field_code: colParentFieldCode,
                  };
                })),
              }))
          );

          fieldsOut.push({
            id: f.id,
            field_code: f.formField?.formCheckId,
            label: this.resolveFieldLabel(
              normalizedLocale,
              f.custom_label,
              f.formField?.name,
              f.formField?.nameInHindi,
              f.component_props,
            ),
            help_text: this.pickLocalizedText(
              f.component_props,
              'help_text',
              normalizedLocale,
              f.help_text,
            ),
            input_type: f.input_type,
            placeholder: this.pickLocalizedText(
              f.component_props,
              'placeholder',
              normalizedLocale,
              f.placeholder,
            ),
            is_required: f.is_required,
            is_readonly: f.is_readonly,
            grid_span: f.gridSpan,
            validation_rule: f.validation_rule,
            component_props: f.component_props,
            options,
            option_config: f.optionConfig ? {
              source_type: f.optionConfig.source_type,
              master_table_id: f.optionConfig.master_table_id,
              parent_builder_field_id: f.optionConfig.parent_builder_field_id,
            } : null,
            master_code: masterCode, // ✅ Pass for frontend hooks
            parent_field_code: parentFieldCode, // ✅ Pass for frontend hooks
            add_more_groups: amGroups
          });
        }
        catsOut.push({ id: pc.category_id, name: catMap.get(pc.category_id), fields: fieldsOut });
      }
      const pageName =
        normalizedLocale === 'hi'
          ? ((p as any).name_in_hindi || p.page_name)
          : p.page_name;
      pagesOut.push({ id: p.id, name: pageName, categories: catsOut });
    }

    return {
      serviceId,
      formTypeId,
      serviceName: service
        ? this.resolveServiceNameByLocale(normalizedLocale, service as any)
        : null,
      formName: mapping.form_name,
      dms: service?.dms ? (typeof service.dms === 'string' ? JSON.parse(service.dms) : service.dms) : null,
      pages: pagesOut,
      rules,
    };
  }

  async getUserSubmissions(userId: number) {
    if (!userId || isNaN(userId)) return [];

    const submissions = await this.prisma.applicationSubmission.findMany({
      where: { userId: BigInt(userId) },
      orderBy: { applicationCreatedDate: 'desc' },
      select: {
        submissionId: true,
        serviceId: true,
        applicationStatus: true,
        applicationCreatedDate: true,
      }
    });

    if (submissions.length === 0) return [];

    const serviceIds = [...new Set(submissions.map(s => s.serviceId))];
    const services = await this.prisma.service.findMany({
      where: { service_id: { in: serviceIds } },
      select: { service_id: true, service_name: true }
    });

    const serviceMap = new Map();
    services.forEach(s => serviceMap.set(s.service_id, s.service_name));

    return submissions.map(sub => ({
      submissionId: sub.submissionId.toString(),
      serviceCode: sub.serviceId,
      serviceName: serviceMap.get(sub.serviceId) || 'Unknown Service',
      status: sub.applicationStatus,
      submittedOn: sub.applicationCreatedDate,
    }));
  }

  async getSubmissionDetails(submissionId: number, userId: number) {
    if (!submissionId || !userId) throw new BadRequestException('Invalid IDs provided');

    const submission = await this.prisma.applicationSubmission.findFirst({
      where: {
        submissionId: submissionId,
        userId: BigInt(userId)
      }
    });

    if (!submission) throw new NotFoundException('Application submission not found');

    let config: any = null;
    if (submission.formId) {
      config = await this.getFormConfig(submission.serviceId, submission.formId);
    }

    return {
      submissionId: submission.submissionId.toString(),
      status: submission.applicationStatus,
      submittedOn: submission.applicationCreatedDate,
      formData: submission.fieldValue,
      config
    };
  }
}
