import { useQuery } from '@tanstack/react-query';
import apiClient from '@/lib/api-client';

export type CalendarEvent = {
  id: string;
  submissionId: number;
  unitName: string;
  serviceName: string;
  appointmentDate: string;
  followUpDate: string | null;
  venue: string;
  status: string;
  createdAt: string;
};

export const useAppointments = (month: string, enabled = true) =>
  useQuery<CalendarEvent[]>({
    queryKey: ['fb-appointments', month],
    enabled,
    queryFn: async () => {
      const res = await apiClient.get('/fb-dashboard/appointments', {
        params: { month },
      });
      return Array.isArray(res.data) ? res.data : [];
    },
    staleTime: 60_000,
  });
