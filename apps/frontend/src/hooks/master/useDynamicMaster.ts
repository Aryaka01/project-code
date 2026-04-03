import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import apiClient from '@/lib/api-client';

// ─── Types ────────────────────────────────────────────────────────────────────

export interface MasterDefinition {
  id: number;
  tenant_id: number | null;
  name: string;
  code: string;
  description?: string;
  icon?: string;
  is_active: boolean;
  is_system: boolean;
  allow_import: boolean;
  display_order: number;
  created_at: string;
  updated_at: string;
  _count?: { columns: number; data: number };
}

export interface MasterColumnDefinition {
  id: number;
  master_id: number;
  column_key: string;
  column_label: string;
  data_type: 'TEXT' | 'NUMBER' | 'BOOLEAN' | 'DATE' | 'SELECT' | 'MULTI_SELECT' | 'FILE';
  is_required: boolean;
  is_unique: boolean;
  is_searchable: boolean;
  is_listable: boolean;
  is_filterable: boolean;
  display_order: number;
  options?: any;
  validation?: any;
  default_value?: string;
  placeholder?: string;
}

export interface MasterData {
  id: string;
  master_id: number;
  tenant_id: number | null;
  data: Record<string, any>;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface MasterDataPage {
  total: number;
  page: number;
  limit: number;
  data: MasterData[];
}

// ─── Master Definition Hooks ──────────────────────────────────────────────────

export const useMasterDefinitions = (tenantId?: number) =>
  useQuery<MasterDefinition[]>({
    queryKey: ['master-definitions', tenantId],
    queryFn: async () => {
      const params = tenantId ? `?tenant_id=${tenantId}` : '';
      const res = await apiClient.get(`/master/definitions${params}`);
      return res.data;
    },
  });

export const useMasterDefinition = (id: number) =>
  useQuery<MasterDefinition & { columns: MasterColumnDefinition[] }>({
    queryKey: ['master-definition', id],
    queryFn: async () => {
      const res = await apiClient.get(`/master/definitions/${id}`);
      return res.data;
    },
    enabled: !!id,
  });

export const useCreateMasterDefinition = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: any) => apiClient.post('/master/definitions', data).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['master-definitions'] }),
  });
};

export const useUpdateMasterDefinition = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: number; data: any }) =>
      apiClient.patch(`/master/definitions/${id}`, data).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['master-definitions'] }),
  });
};

export const useDeleteMasterDefinition = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => apiClient.delete(`/master/definitions/${id}`).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['master-definitions'] }),
  });
};

export const useToggleMasterDefinition = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) =>
      apiClient.patch(`/master/definitions/${id}/toggle-active`).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['master-definitions'] }),
  });
};

// ─── Master Column Hooks ──────────────────────────────────────────────────────

export const useMasterColumns = (masterId: number) =>
  useQuery<MasterColumnDefinition[]>({
    queryKey: ['master-columns', masterId],
    queryFn: async () => {
      const res = await apiClient.get(`/master/columns/by-master/${masterId}`);
      return res.data;
    },
    enabled: !!masterId,
  });

export const useCreateMasterColumn = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: any) => apiClient.post('/master/columns', data).then((r) => r.data),
    onSuccess: (_r, vars) => qc.invalidateQueries({ queryKey: ['master-columns', vars.master_id] }),
  });
};

export const useUpdateMasterColumn = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: number; data: any }) =>
      apiClient.patch(`/master/columns/${id}`, data).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['master-columns'] }),
  });
};

export const useDeleteMasterColumn = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => apiClient.delete(`/master/columns/${id}`).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['master-columns'] }),
  });
};

export const useReorderMasterColumns = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ masterId, orderedIds }: { masterId: number; orderedIds: number[] }) =>
      apiClient.patch(`/master/columns/reorder/${masterId}`, { orderedIds }).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['master-columns'] }),
  });
};

// ─── Master Data Hooks ────────────────────────────────────────────────────────

export const useMasterData = (
  masterId: number,
  options?: { tenantId?: number; search?: string; page?: number; limit?: number; isActive?: boolean }
) =>
  useQuery<MasterDataPage>({
    queryKey: ['master-data', masterId, options],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (options?.tenantId) params.append('tenant_id', String(options.tenantId));
      if (options?.search) params.append('search', options.search);
      if (options?.page) params.append('page', String(options.page));
      if (options?.limit) params.append('limit', String(options.limit));
      if (options?.isActive !== undefined) params.append('is_active', String(options.isActive));
      const res = await apiClient.get(`/master/data/${masterId}?${params}`);
      return res.data;
    },
    enabled: !!masterId,
  });

export const useCascadedMasterData = (
  masterId: number,
  parentColumnKey: string,
  parentDataId: string
) =>
  useQuery<MasterData[]>({
    queryKey: ['master-data-cascaded', masterId, parentColumnKey, parentDataId],
    queryFn: async () => {
      const res = await apiClient.get(
        `/master/data/${masterId}/cascaded?parent_column_key=${parentColumnKey}&parent_data_id=${parentDataId}`
      );
      return res.data;
    },
    enabled: !!masterId && !!parentColumnKey && !!parentDataId,
  });

export const useCreateMasterData = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: any) => apiClient.post('/master/data', data).then((r) => r.data),
    onSuccess: (_r, vars) => qc.invalidateQueries({ queryKey: ['master-data', vars.master_id] }),
  });
};

export const useUpdateMasterData = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: any }) =>
      apiClient.patch(`/master/data/${id}`, data).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['master-data'] }),
  });
};

export const useDeleteMasterData = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiClient.delete(`/master/data/${id}`).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['master-data'] }),
  });
};

export const useImportMasterData = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ masterId, file }: { masterId: number; file: File }) => {
      const form = new FormData();
      form.append('file', file);
      return apiClient.post(`/master/data/${masterId}/import`, form, {
        headers: { 'Content-Type': 'multipart/form-data' },
      }).then((r) => r.data);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['master-data'] }),
  });
};

// ─── Reference Hooks ──────────────────────────────────────────────────────────

export const useMasterReferenceStats = () =>
  useQuery({
    queryKey: ['master-ref-stats'],
    queryFn: () => apiClient.get('/master/references/stats').then((r) => r.data),
  });

export const useMasterOrphans = () =>
  useQuery({
    queryKey: ['master-ref-orphans'],
    queryFn: () => apiClient.get('/master/references/orphans').then((r) => r.data),
  });

export const useCleanupOrphans = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => apiClient.delete('/master/references/orphans/cleanup').then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['master-ref-orphans'] });
      qc.invalidateQueries({ queryKey: ['master-ref-stats'] });
    },
  });
};
