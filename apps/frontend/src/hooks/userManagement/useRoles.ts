import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import apiClient from "@/lib/api-client";

/**
 * Role interface (matches backend response shape)
 */
export interface Role {
  id: number;
  name: string;
  description?: string;
  tenant_id?: number;
  is_system: boolean;
  created_at: string;
  updated_at: string;
  roleProjects?: {
    project: any;
  }[];
}

/**
 * Fetch all roles
 */
export const useRoles = () => {
  return useQuery({
    queryKey: ["roles"],
    queryFn: async () => {
      const response = await apiClient.get("/roles");
      return response.data;
    },
  });
};

/**
 * Fetch single role by ID
 */
export const useRole = (id: number) => {
  return useQuery({
    queryKey: ["roles", id],
    enabled: !!id,
    queryFn: async () => {
      const response = await apiClient.get(`/roles/${id}`);
      return response.data;
    },
  });
};

/**
 * Create role
 */
export const useCreateRole = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: {
      name: string;
      description?: string;
      tenant_id?: number;
      projectIds?: number[];
    }) => {
      const response = await apiClient.post("/roles", data);
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["roles"] });
    },
  });
};

/**
 * Update role
 */
export const useUpdateRole = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      id,
      data,
    }: {
      id: number;
      data: {
        name?: string;
        description?: string;
        tenant_id?: number;
        projectIds?: number[];
      };
    }) => {
      const response = await apiClient.patch(`/roles/${id}`, data);
      return response.data;
    },
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: ["roles"] });
      queryClient.invalidateQueries({ queryKey: ["roles", id] });
    },
  });
};

/**
 * Delete role (hard delete)
 */
export const useDeleteRole = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: number) => {
      await apiClient.delete(`/roles/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["roles"] });
    },
  });
};