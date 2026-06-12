'use client';

import React, { useState } from 'react';
import apiClient from '@/lib/api-client';
import styles from './CancelApplicationFormModal.module.css';

interface CancelApplicationFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  applicationId: number;
  applicationNumber: string;
  serviceId: string;
  workflowStep?: number;
}

export const CancelApplicationFormModal: React.FC<
  CancelApplicationFormModalProps
> = ({
  isOpen,
  onClose,
  onSuccess,
  applicationId,
  applicationNumber,
  serviceId,
  workflowStep,
}) => {
  const [cancellationDate, setCancellationDate] = useState<string>('');
  const [reason, setReason] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  // Format yyyy-MM-dd to dd/mm/yyyy for display only
  const formatDateForDisplay = (dateStr: string): string => {
    if (!dateStr) return '';
    const [year, month, day] = dateStr.split('-');
    return `${day}/${month}/${year}`;
  };

  const handleSubmit = async (): Promise<void> => {
    // RULE 4 & 5: Validate mandatory fields
    if (!cancellationDate || !reason.trim()) {
      setError('Please fill in all required fields.');
      return;
    }

    // RULE 5: Verify character limit
    if (reason.length > 200) {
      setError('Reason cannot exceed 200 characters.');
      return;
    }

    // Validate reason has minimum length (at least 10 characters)
    if (reason.trim().length < 10) {
      setError('Reason must be at least 10 characters long.');
      return;
    }

    try {
      setError(null);
      setIsSubmitting(true);

      // RULE 6 & 7: Submit cancellation request directly
      // Dedicated endpoint for cancellation (follows best practices)
      // Backend will: Create cancellation record, update application status, trigger workflow
      // RULE 8: Application moves to next processing stage (Document Verifier queue)
      const response = await apiClient.post('/investor/services/submissions/cancel', {
        submissionId: applicationId,
        serviceId,
        cancellationDate, // Send in ISO format (yyyy-MM-dd) as expected by backend
        reason: reason.trim(),
        applicationNumber,
      });

      // Notify parent component of successful submission
      onSuccess();
      onClose();
      setCancellationDate('');
      setReason('');
    } catch (err: any) {
      const errorMessage =
        err?.response?.data?.message ||
        err?.message ||
        'Failed to submit cancellation request. Please try again.';
      setError(errorMessage);
      console.error('Cancellation error:', err);
    } finally {
      setIsSubmitting(false);
    }
  };

  

  const handleClose = (): void => {
    if (!isSubmitting) {
      setError(null);
      setCancellationDate('');
      setReason('');
      onClose();
    }
  };

  if (!isOpen) return null;

  return (
    <div className={styles['modal-overlay']}>
      <div className={styles['modal-content']}>
        <div className={styles['modal-header']}>
          <h3 className={styles['modal-title']}>Cancel Application</h3>
          <button
            onClick={handleClose}
            disabled={isSubmitting}
            className={styles['close-button']}
            aria-label="Close"
          >
            ✕
          </button>
        </div>

        <div className={styles['modal-body']}>
          {error && <div className={styles['error-message']}>{error}</div>}

          <div className={styles['form-group']}>
            <label className={styles['form-label']} htmlFor="cancellationDate">
              Cancellation Date <span className={styles['required']}>*</span>
            </label>
            <div className={styles['date-input-wrapper']}>
              <input
                type="date"
                id="cancellationDate"
                value={cancellationDate}
                onChange={(e) => setCancellationDate(e.target.value)}
                disabled={isSubmitting}
                className={styles['form-input']}
                aria-label="Cancellation Date"
                min={new Date().toISOString().split('T')[0]}
              />
            </div>
            {cancellationDate && (
              <div className={styles['date-format-hint']}>
                Format: {formatDateForDisplay(cancellationDate)} (dd/mm/yyyy)
              </div>
            )}
          </div>

          <div className={styles['form-group']}>
            <label className={styles['form-label']}>
              Reason <span className={styles['required']}>*</span>
            </label>
            <textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              disabled={isSubmitting}
              placeholder="Enter your comments"
              className={styles['form-textarea']}
              maxLength={200}
            />
            <div className={styles['char-count']}>
              {reason.length}/200
            </div>
          </div>
        </div>

        <div className={styles['modal-footer']}>
          <button
            onClick={handleSubmit}
            disabled={isSubmitting}
            className={`${styles['button-base']} ${styles['button-danger']}`}
          >
            {isSubmitting ? 'Cancelling...' : 'Cancel'}
          </button>
        </div>
      </div>
    </div>
  );
};
