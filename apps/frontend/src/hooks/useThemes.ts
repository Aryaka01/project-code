'use client';
import { useQuery } from '@tanstack/react-query';
import apiClient from '@/lib/api-client';

export interface ThemeOption {
  id: string;
  name: string;
  label: string;
}

export function useThemes(tenantId: number = 1) {
  return useQuery<ThemeOption[]>({
    queryKey: ['themes', tenantId],
    queryFn: async () => {
      try {
        const response = await apiClient.get(`/tenants/${tenantId}/themes`);
        return response.data || [];
      } catch (error) {
        console.error('Failed to fetch themes:', error);
        // Return default themes on error
        return [
          { id: 'light', name: 'Light', label: '☀️ Light' },
          { id: 'dark', name: 'Dark', label: '🌙 Dark' },
          { id: 'brand', name: 'Brand', label: '🎨 Brand' },
        ];
      }
    },
    staleTime: 60 * 60 * 1000, // 1 hour cache
  });
}
