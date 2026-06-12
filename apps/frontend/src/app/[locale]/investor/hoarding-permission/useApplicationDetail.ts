import { useState, useEffect } from 'react';
import apiClient from '@/lib/api-client';

export interface FieldOption {
  label: string;
  value: string | number | boolean;
}

export interface FieldSchema {
  fieldCode: string;
  label: string;
  categoryCode: string | null;
  categoryName: string;
  inputType: string;
  gridSpan?: number;
  preference?: number;
  pageId?: number;
  pageName?: string;
  globalOrder?: number;
  options?: FieldOption[];
}

export interface AttachmentEntry {
  fileName: string;
  filePath?: string | null;
  documentTypeName?: string | null;
  documentStatus?: string | null;
  mappingStatus?: string | null;
  createdOn?: string | null;
  [key: string]: any;
}

export interface ApplicationDetailData {
  submissionId: string;
  serviceCode: string;
  serviceName: string;
  applicantName?: string;
  applicationStatus: string;
  applicationStatusLabel?: string;
  submittedOn?: Date;
  formData?: Record<string, any>;
  fieldSchema?: FieldSchema[];
  appointmentInfo?: any;
  attachments?: AttachmentEntry[];
  [key: string]: any;
}

export const useApplicationDetail = (submissionId: string | undefined) => {
  const [application, setApplication] = useState<ApplicationDetailData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | undefined>();

  useEffect(() => {
    if (!submissionId) {
      setError('No submission ID provided');
      setIsLoading(false);
      return;
    }

    const fetchApplicationDetail = async () => {
      try {
        setIsLoading(true);
        setError(undefined);

        const response = await apiClient.get(`/investor/services/submissions/${submissionId}`);
        const data = response.data;

        // Comprehensive logging for debugging
        console.log('%c=== Application Detail Response ===', 'color: blue; font-weight: bold;');
        console.log('Submission ID:', data?.submissionId);
        console.log('Service Code:', data?.serviceCode);
        console.log('Service Name:', data?.serviceName);
        console.log('Applicant Name:', data?.applicantName);
        console.log('Status:', data?.applicationStatus);
        
        console.log('%cForm Data:', 'color: green; font-weight: bold;');
        console.log('Keys:', Object.keys(data?.formData || {}));
        console.table(Object.entries(data?.formData || {}).slice(0, 10)); // Show first 10 entries
        
        console.log('%cField Schema:', 'color: purple; font-weight: bold;');
        console.log('Total fields:', data?.fieldSchema?.length || 0);
        if (data?.fieldSchema) {
          const fieldMap = data.fieldSchema.map((f: any) => ({
            code: f.fieldCode,
            label: f.label,
            type: f.inputType,
            category: f.categoryName,
          }));
          console.table(fieldMap.slice(0, 15)); // Show first 15 fields
        }
        
        console.log('%cField Mapping Check:', 'color: orange; font-weight: bold;');
        if (data?.fieldSchema && data?.formData) {
          const unmatchedFields = (data.fieldSchema || [])
            .filter((f: any) => !(f.fieldCode in (data.formData || {})))
            .slice(0, 10);
          console.log('Fields in schema but NOT in formData:', unmatchedFields.map((f: any) => f.fieldCode));
        }
        
        console.log('%c===================================', 'color: blue; font-weight: bold;');

        setApplication(data);
      } catch (err: any) {
        const errorMessage =
          err?.response?.data?.message ||
          err?.message ||
          'Failed to fetch application details';
        setError(errorMessage);
        console.error('Error fetching application detail:', {
          message: errorMessage,
          status: err?.response?.status,
          data: err?.response?.data,
          fullError: err,
        });
      } finally {
        setIsLoading(false);
      }
    };

    fetchApplicationDetail();
  }, [submissionId]);

  return { application, isLoading, error };
};
