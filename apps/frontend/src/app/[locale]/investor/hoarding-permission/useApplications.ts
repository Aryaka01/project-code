import { useState, useEffect } from 'react';
import { Application } from './types';
import apiClient from '@/lib/api-client';

export const useApplications = () => {
  const [applications, setApplications] = useState<Application[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | undefined>();

  useEffect(() => {
    const fetchApplications = async () => {
      try {
        setIsLoading(true);
        const response = await apiClient.get('/investor/services/submissions');
        
        const rawData = response.data;
        console.log('Raw API response:', rawData);
        console.log('Response type:', typeof rawData, Array.isArray(rawData));
        
        const data = Array.isArray(rawData) ? rawData : (rawData?.data ?? []);
        
        console.log('Total items from API:', data.length);
        console.log('First item sample:', data[0]);
        
        // Filter for hoarding permission services only. Normalize codes (allow both "12224" and "12224.0").
        const hoardingSubmissions = data.filter((item: any) => {
          const raw = String(item.serviceCode ?? item.serviceId ?? '');
          const normalized = raw.replace(/\.0$/, '');
          console.log(`Checking service code: raw='${raw}', normalized='${normalized}'`);
          return (
            normalized === '12224' ||
            normalized === '12225' ||
            normalized === '12226' ||
            normalized === '12238'
          );
        });

        console.log('Filtered hoarding submissions:', hoardingSubmissions.length);
        console.log('Hoarding submissions data:', hoardingSubmissions);

        // Transform backend data to match Application interface
        let transformedApplications: Application[] = hoardingSubmissions
          .map((item: any) => {
            let serviceType = 'Hoarding Permission';
            const rawCode = String(item.serviceCode ?? item.serviceId ?? '');
            const serviceCode = rawCode.replace(/\.0$/, '');

            // Prefer serviceName from backend if present
            if (item.serviceName) {
              serviceType = item.serviceName;
            } else {
              // Map normalized service codes to readable names
              if (serviceCode === '12224') serviceType = 'Long Term Hoarding Permission';
              else if (serviceCode === '12225') serviceType = 'Temporary Hoarding Permission';
              else if (serviceCode === '12226') serviceType = 'NMC Advertisement Boards';
              else if (serviceCode === '12238') serviceType = 'Long Term Hoarding - Renew';
            }

            console.log('Transforming item:', {
              submissionId: item.submissionId,
              applicantName: item.applicantName,
              ownerName: item.ownerName,
              locality: item.locality,
              division: item.division,
              serviceCode: item.serviceCode,
            });

            const rawForm = item.formData || item.fieldValue || {};
            let formData: any = rawForm;
            if (typeof rawForm === 'string') {
              try { formData = JSON.parse(rawForm); } catch (e) { formData = {}; }
            }

            const ownerName = item.applicantName || item.ownerName || formData?.unitName || formData?.applicant_name || formData?.companyName || 'N/A';
            const locality = item.locality || formData?.locality || formData?.city || 'N/A';
            const division = item.division || formData?.division || formData?.Division || 'N/A';

            return {
              id: item.submissionId?.toString() || '',
              applicationNumber: item.submissionId || '',
              ownerName,
              serviceType: item.serviceName || serviceType,
              locality,
              division,
              status: item.statusLabel || item.status || 'Pending',
              createdDate: item.submittedOn || item.applicationCreatedDate,
            };
          });
        
        console.log('Hoarding Applications Count:', transformedApplications.length);
        console.log('Hoarding Applications:', transformedApplications);

        setApplications(transformedApplications);
        setError(undefined);
      } catch (err) {
        console.error('Error fetching applications:', err);
        setError(err instanceof Error ? err.message : 'Failed to fetch applications');
        setApplications([]);
      } finally {
        setIsLoading(false);
      }
    };

    fetchApplications();
  }, []);

  return { applications, isLoading, error };
};
