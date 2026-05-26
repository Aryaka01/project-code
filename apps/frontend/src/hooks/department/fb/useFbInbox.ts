import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import apiClient from '@/lib/api-client';

export type FbInboxItem = {
  id: number;
  submissionId: number;
  serviceId: string;
  serviceName: string;
  unitName: string;
  investorName: string;
  department: string;
  receivedDate: string;
  status: string;
  statusLabel: string;
  processName?: string | null;
  actionUrl: string;
  dueAt?: string | null;
  slaBreached?: boolean;
  dynamicFields?: Record<string, unknown>;
};

export type FbDynamicColumn = {
  fieldCode: string;
  originalFieldLabel: string;
  customDisplayLabel: string;
  inputType?: string;
  options?: Array<{ label: string; value: string }>;
};

export type FbServiceOption = {
  serviceId: string;
  serviceName: string;
};

export type FbInboxData = {
  items: FbInboxItem[];
  total: number;
  page: number;
  limit: number;
  counts: { pending: number; total: number };
  serviceOptions?: FbServiceOption[];
  dynamicColumnsByService?: Record<string, FbDynamicColumn[]>;
  staticColumnsByService?: Record<string, string[]>;
};

export type FbInboxParams = {
  tab?: string;
  serviceId?: string;
  page?: number;
  limit?: number;
  enabled?: boolean;
};

export const useFbInbox = (params?: FbInboxParams) =>
  useQuery<FbInboxData>({
    queryKey: ['fb-inbox', params?.tab || '', params?.serviceId || '', params?.page || 1, params?.limit || 20],
    enabled: params?.enabled ?? true,
    queryFn: async () => {
      const qs = new URLSearchParams();
      if (params?.tab) qs.set('tab', String(params.tab));
      if (params?.serviceId) qs.set('serviceId', String(params.serviceId));
      if (params?.page && params.page > 0) qs.set('page', String(params.page));
      if (params?.limit && params.limit > 0) qs.set('limit', String(params.limit));

      const res = await apiClient.get(`/fb-dashboard/inbox?${qs.toString()}`);
      const payload = res.data as FbInboxData;
      return {
        ...payload,
        items: Array.isArray(payload?.items)
          ? payload.items.map((item) => ({
            ...item,
            serviceId: String(item.serviceId || ''),
            serviceName: String(item.serviceName || ''),
            unitName: String(item.unitName || ''),
            investorName: String(item.investorName || ''),
            department: String(item.department || ''),
            receivedDate: String(item.receivedDate || ''),
            actionUrl: String(item.actionUrl || ''),
          }))
          : [],
      };
    },
  });

export type FbFieldSchema = {
  fieldCode: string;
  label: string;
  categoryCode: string | null;
  categoryName: string;
  inputType: string;
  gridSpan?: number;
  preference?: number;
  pageId?: number;
  pageName?: string;
};

export type FbApplicationView = {
  submissionId: number;
  status: string;
  statusLabel: string;
  serviceId: string;
  serviceName: string;
  unitName: string;
  formData: Record<string, unknown>;
  fieldSchema: FbFieldSchema[];
  createdDate: string | null;
  updatedDate: string | null;
};

export type FbTimelineRow = {
  sequence: number;
  actionTakenBy: string;
  actionTakenOn: string;
  actionType: string;
  comments: string;
  forwardedTo: string;
  timeTakenByApplicantSeconds: number;
  timeTakenByDepartmentSeconds: number;
  timeTakenByLineDepartmentSeconds: number;
};

export const useFbTimeline = (submissionId?: number) =>
  useQuery<FbTimelineRow[]>({
    queryKey: ['fb-timeline', submissionId],
    enabled: !!submissionId && submissionId > 0,
    queryFn: async () => {
      const res = await apiClient.get(`/fb-dashboard/timeline?submissionId=${submissionId}`);
      return res.data;
    },
  });

export type FbPrintData = FbApplicationView & { photoUrl: string | null };

export const useFbPrintData = (submissionId?: number) =>
  useQuery<FbPrintData>({
    queryKey: ['fb-print-data', submissionId],
    enabled: !!submissionId && submissionId > 0,
    queryFn: async () => {
      const res = await apiClient.get(`/fb-dashboard/print-data?submissionId=${submissionId}`);
      return res.data;
    },
  });

export const useFbApplicationView = (submissionId?: number) =>
  useQuery<FbApplicationView>({
    queryKey: ['fb-application-view', submissionId],
    enabled: !!submissionId && submissionId > 0,
    queryFn: async () => {
      const res = await apiClient.get(`/fb-dashboard/application-view?submissionId=${submissionId}`);
      return res.data;
    },
  });

export type OfficerFormField = {
  fieldCode: string;
  label: string;
  inputType: string;
  isRequired: boolean;
  isReadonly: boolean;
  placeholder: string | null;
  helpText: string | null;
  gridSpan: number;
  preference: number;
  addMoreGroups?: any[];
  payload?: any;
  requiresComment?: boolean;
  requiresDocument?: boolean;
  requiresReason?: boolean;
  options?: Array<{ label: string; value: string }>;
  isAppointmentOnly?: boolean;
};

export type OfficerFormCategory = {
  categoryCode: string;
  categoryName: string;
  fields: OfficerFormField[];
};

export type AppointmentConfig = {
  startTime: string;
  endTime: string;
  slotDurationMinutes: number;
  maxPerSlot: number;
  workingDays: number[];
  defaultVenue?: string;
  appointmentFields?: string[];
  popupMessage?: string;
};

export type ExistingAppointment = {
  id: number;
  appointmentDate: string;
  startTime: string;
  endTime: string;
  venue: string | null;
  remarks: string | null;
  status: string;
};

export type OfficerFormData = {
  formName: string | null;
  formTypeId: number | null;
  step: number | null;
  allowPaymentDemand?: boolean;
  requiresAppointment?: boolean;
  appointmentConfig?: AppointmentConfig | null;
  existingAppointment?: ExistingAppointment | null;
  serviceId?: string;
  processCode?: string | null;
  applicationData?: any;
  categories: OfficerFormCategory[];
  paymentDetails?: {
    paymentId: number;
    amount: number;
    statusCode: string;
    txnStatus: string;
    created: string;
    bifurcationDetails?: unknown[];
  } | null;
  previousSnapshots?: {
    fromProcessName: string;
    createdAt: string;
    payload: any;
    schemaCategories: OfficerFormCategory[];
    formTypeId: number;
  }[];
};

export const useOfficerForm = (submissionId?: number) =>
  useQuery<OfficerFormData>({
    queryKey: ['officer-form', submissionId],
    enabled: !!submissionId && submissionId > 0,
    queryFn: async () => {
      const res = await apiClient.get(`/fb-dashboard/officer-form?submissionId=${submissionId}`);
      return res.data;
    },
  });

export type DocVerificationItem = {
  mappingId: number;
  documentName: string;
  fileName: string;
  status: string;
  statusLabel: string;
  comments: string;
  fileUrl: string | null;
  isRepeatablePage?: boolean; // Flag from backend indicating document is from a repeatable page
  fieldCode?: string; // Field code for identifying form attachments
  rowIndex?: number; // Row index for repeatable page documents (0-based)
};

export type DocVerificationData = {
  enabled: boolean;
  documents: DocVerificationItem[];
};

export const useDocumentVerification = (submissionId?: number) =>
  useQuery<DocVerificationData>({
    queryKey: ['doc-verification', submissionId],
    enabled: !!submissionId && submissionId > 0,
    queryFn: async () => {
      const res = await apiClient.get(`/fb-dashboard/document-verification?submissionId=${submissionId}`);
      return res.data;
    },
  });

export const useFbCounts = (enabled = true) =>
  useQuery<{ byTab: Record<string, number>; total: number }>({
    queryKey: ['fb-counts'],
    enabled,
    queryFn: async () => {
      const res = await apiClient.get('/fb-dashboard/counts');
      return res.data;
    },
  });

export type UserDashboardPreference = {
  id?: string;
  tenantId?: number | null;
  roleId?: number | null;
  serviceId?: string | null;
  dashboardKey: string;
  columnOrder: string[];
  visibleColumns: string[];
  sortOrder: 'fifo' | 'lifo' | null;
  createdAt: string | null;
  updatedAt: string | null;
};

export type SaveUserDashboardPreferencePayload = {
  dashboardKey?: string;
  serviceId: string;
  columnOrder: string[];
  visibleColumns: string[];
  sortOrder?: 'fifo' | 'lifo' | null;
};

export const useUserDashboardPreference = (
  serviceId?: string,
  dashboardKey = 'fb-dashboard',
  enabled = true,
) =>
  useQuery<UserDashboardPreference>({
    queryKey: ['user-dashboard-preference', dashboardKey, serviceId || ''],
    enabled: enabled && !!serviceId,
    queryFn: async () => {
      const qs = new URLSearchParams();
      qs.set('dashboardKey', dashboardKey);
      qs.set('serviceId', String(serviceId || ''));
      const res = await apiClient.get(`/fb-dashboard/user-dashboard-preference?${qs.toString()}`);
      return res.data;
    },
  });

export const useSaveUserDashboardPreference = () => {
  const queryClient = useQueryClient();

  return useMutation<UserDashboardPreference, Error, SaveUserDashboardPreferencePayload>({
    mutationFn: async (payload) => {
      const res = await apiClient.post('/fb-dashboard/user-dashboard-preference', payload);
      return res.data;
    },
    onSuccess: (data) => {
      queryClient.setQueryData(
        ['user-dashboard-preference', data.dashboardKey, data.serviceId || ''],
        data,
      );
    },
  });
};
