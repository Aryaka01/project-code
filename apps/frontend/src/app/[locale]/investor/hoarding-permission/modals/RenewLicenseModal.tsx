'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import apiClient from '@/lib/api-client';
import styles from './RenewLicenseModal.module.css';

interface FieldSchema {
  fieldCode: string;
  label: string;
  [key: string]: any;
}

interface RenewLicenseModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  submissionId: number;
  applicationNumber: string;
  serviceId: string;
  formTypeId?: number;
  formData?: Record<string, any>;
  fieldSchema?: FieldSchema[];
}

export const RenewLicenseModal: React.FC<RenewLicenseModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  submissionId,
  applicationNumber,
  serviceId,
  formTypeId,
  formData = {},
  fieldSchema = [],
}) => {
  const router = useRouter();
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const getLocaleFromPath = (): string => {
    if (typeof window !== 'undefined') {
      const pathname = window.location.pathname;
      const match = pathname.match(/^\/([a-z]{2})(?:\/|$)/);
      return match ? match[1] : 'en';
    }
    return 'en';
  };

  const handleNoDecision = async () => {
    try {
      setError(null);
      setIsSubmitting(true);

      await apiClient.post('/investor/services/submissions/renew', {
        submissionId,
        serviceId,
        userDecision: 'no',
      });

      onClose();
      onSuccess();
    } catch (err: any) {
      const errorMessage = err?.response?.data?.message || 'Failed to submit renewal. Please try again.';
      setError(errorMessage);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleYesDecision = () => {
    const locale = getLocaleFromPath();
    const targetUrl = `/${locale}/investor/services/${serviceId}/apply/${formTypeId ?? 1}?submissionId=${submissionId}&mode=edit&originalSubmissionId=${submissionId}`;
    router.push(targetUrl);
  };

  // Yes: redirect into edit mode. No: submit renewal to backend without editing.

  if (!isOpen) return null;

  return (
    <div className={styles['modal-overlay']}>
      <div className={styles['modal-content']}>
        <div className={styles['modal-header']}>
          <div className={styles['modal-icon-wrapper']}>
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path d="M12 2L2 20h20L12 2z" fill="#facc15" />
              <path d="M12 8.5c.414 0 .75.336.75.75v4.5a.75.75 0 01-1.5 0V9.25c0-.414.336-.75.75-.75zm0 7.5a.85.85 0 100 1.7.85.85 0 000-1.7z" fill="#111827" />
            </svg>
          </div>
          <h3 className={styles['confirmation-title']}>Do you want to?</h3>
          <p className={styles['confirmation-subtitle']}>edit your application</p>
        </div>

        <div className={styles['modal-body']}>
          {error && <div className={styles['error-message']}>{error}</div>}
        </div>

        <div className={styles['modal-footer']}>
          <button
            onClick={handleNoDecision}
            disabled={isSubmitting}
            className={`${styles['button-base']} ${styles['button-danger']}`}
          >
            {isSubmitting ? 'Processing...' : 'No'}
          </button>
          <button
            onClick={handleYesDecision}
            disabled={isSubmitting}
            className={`${styles['button-base']} ${styles['button-primary']}`}
          >
            Yes
          </button>
        </div>
      </div>
    </div>
  );
};
