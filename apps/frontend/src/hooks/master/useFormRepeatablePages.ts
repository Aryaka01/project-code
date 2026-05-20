import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import apiClient from '@/lib/api-client';

export function useFormRepeatablePages(params?: {
    serviceId?: string;
    formTypeId?: number;
    pageId?: number;
    triggerBuilderFieldId?: number;
}) {
    const enabled = !!params?.serviceId && !!params?.formTypeId && !!params?.pageId;

    return useQuery({
        queryKey: ['fb-repeatable-pages', params],
        enabled,
        queryFn: async () => {
            const res = await apiClient.get('/master/form-builder/repeatable-pages', { params });
            return res.data;
        },
    });
}

export function useGetRepeatablePageById(pageId?: number) {
    return useQuery({
        queryKey: ['fb-repeatable-page', pageId],
        enabled: !!pageId,
        queryFn: async () => {
            const res = await apiClient.get(`/master/form-builder/repeatable-pages/${pageId}`);
            return res.data;
        },
    });
}

export function useCreateFormRepeatablePage() {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: async (dto: any) =>
            (await apiClient.post('/master/form-builder/repeatable-pages', dto)).data,
        onSuccess: () => qc.invalidateQueries({ queryKey: ['fb-repeatable-pages'] }),
    });
}

export function useSetRepeatablePageCategories() {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: async (payload: { pageId: number; categoryIds: number[] }) =>
            (await apiClient.put(`/master/form-builder/repeatable-pages/${payload.pageId}/categories`, {
                categoryIds: payload.categoryIds,
            })).data,
        onSuccess: () => qc.invalidateQueries({ queryKey: ['fb-repeatable-pages'] }),
    });
}

export function useUpdateFormRepeatablePage() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async ({ pageId, ...data }: any) => {
            const res = await apiClient.patch(`/master/form-builder/repeatable-pages/${pageId}`, data);
            return res.data;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['fb-repeatable-pages'] });
            queryClient.invalidateQueries({ queryKey: ['fb-form-preview'] });
        },
    });
}

export function useDeleteRepeatablePage() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async (pageId: number) => {
            const res = await apiClient.delete(`/master/form-builder/repeatable-pages/${pageId}`);
            return res.data;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['fb-repeatable-pages'] });
            queryClient.invalidateQueries({ queryKey: ['fb-form-preview'] });
        },
    });
}
