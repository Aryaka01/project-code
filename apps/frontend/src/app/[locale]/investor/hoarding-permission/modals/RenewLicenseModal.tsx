'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { format, addDays } from 'date-fns';
import { Calendar } from 'primereact/calendar';
import apiClient from '@/lib/api-client';
import styles from './RenewLicenseModal.module.css';

type RenewalStep = 'confirmation' | 'dates' | 'submitting';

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

interface LicenseDetails {
  licenseEndDate: string | null;
  isExpired: boolean;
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
  const [step, setStep] = useState<RenewalStep>('confirmation');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [allowEdit, setAllowEdit] = useState<boolean>(false);
  const [renewalStartDate, setRenewalStartDate] = useState<string>('');
  const [renewalEndDate, setRenewalEndDate] = useState<string>('');
  const [licenseDetails, setLicenseDetails] = useState<LicenseDetails | null>(null);
  const [isLoadingLicense, setIsLoadingLicense] = useState<boolean>(false);

  /**
   * Convert date from DD/MM/YYYY to YYYY-MM-DD (ISO format)
   */
  const convertToISOFormat = (dateStr: string): string | null => {
    if (!dateStr) return null;
    // If already in ISO format, return as-is
    if (dateStr.includes('-') && !dateStr.includes('/')) {
      return dateStr;
    }
    // Convert DD/MM/YYYY to YYYY-MM-DD
    if (dateStr.includes('/')) {
      const parts = dateStr.split('/');
      if (parts.length === 3) {
        const [day, month, year] = parts;
        return `${year}-${month}-${day}`;
      }
    }
    return null;
  };

  /**
   * Convert date from YYYY-MM-DD to dd/MM/yyyy format for display with leading zeros
   */
  const formatDateDisplay = (dateStr: string): string => {
    if (!dateStr) return '';
    const [year, month, day] = dateStr.split('-');
    return `${String(day).padStart(2, '0')}/${String(month).padStart(2, '0')}/${year}`;
  };

  const formatISOToDisplay = (dateStr: string): string => {
    if (!dateStr) return '';
    const [year, month, day] = dateStr.split('-');
    if (!year || !month || !day) return dateStr;
    return `${String(day).padStart(2, '0')}/${String(month).padStart(2, '0')}/${year}`;
  };

  /**
   * Convert date from DD/MM/YYYY to YYYY-MM-DD format for API/storage
   */
  const formatDateForAPI = (dateStr: string): string => {
    if (!dateStr) return '';
    const parts = dateStr.split('/');
    if (parts.length === 3) {
      const [day, month, year] = parts;
      return `${year}-${month}-${day}`;
    }
    return dateStr;
  };

  const cloneEditableDraft = async (): Promise<{ draftId: number; originalId: number }> => {
    const draftPayload = {
      serviceId,
      formTypeId: formTypeId ?? 1,
      formData: typeof formData === 'object' && formData ? formData : { fields: {}, addMore: {}, repeatablePages: {} },
      cafId: String(submissionId), // Use cafId to link draft to original submission (must be string)
      currentStep: 0,
    };

    const response = await apiClient.post('/investor/services/save-progress', draftPayload);
    const draftId = Number(response?.data?.submissionId || 0);
    return { draftId, originalId: submissionId };
  };

  /**
   * Get current locale from URL pathname
   */
  const getLocaleFromPath = (): string => {
    if (typeof window !== 'undefined') {
      const pathname = window.location.pathname;
      const match = pathname.match(/^\/([a-z]{2})(?:\/|$)/);
      return match ? match[1] : 'en';
    }
    return 'en';
  };

  const findFieldCodeByLabel = (labelToFind: string): string | null => {
    if (!fieldSchema || fieldSchema.length === 0) return null;
    const searchTerm = labelToFind.toLowerCase().trim();
    const matchesLabel = (fieldLabel: string) => {
      const normalized = fieldLabel.toLowerCase().trim();
      if (normalized === searchTerm) return true;
      if (normalized.includes(searchTerm)) return true;
      return false;
    };
    const field = fieldSchema.find((f) => f.label && matchesLabel(f.label));
    return field?.fieldCode || null;
  };

  const extractEndDateFromFormData = (): string | null => {
    if (!formData || typeof formData !== 'object') return null;
    const endDateFieldCode = findFieldCodeByLabel('End Date');
    if (endDateFieldCode) {
      const value = (formData as any)[endDateFieldCode];
      if (value) return String(value).trim();
    }
    const endDateCandidates = ['endDate', 'end_date', 'permissionEndDate', 'permission_end_date', 'validity_end', 'validityEnd'];
    for (const key of endDateCandidates) {
      const value = (formData as any)[key];
      if (value) return String(value).trim();
    }
    return null;
  };

  const parseDate = (dateStr: string): Date | null => {
    if (!dateStr) return null;
    let parsed: Date | null = null;
    if (dateStr.includes('/')) {
      const parts = dateStr.split('/');
      if (parts.length === 3) {
        const [day, month, year] = parts;
        parsed = new Date(`${year}-${month}-${day}`);
      }
    } else if (dateStr.includes('-')) {
      parsed = new Date(dateStr);
    }
    if (!parsed || isNaN(parsed.getTime())) {
      return null;
    }
    return parsed;
  };

  const licenseHasExpired = (licenseEndDate: Date): boolean => {
    const endOfLicenseDay = new Date(licenseEndDate);
    endOfLicenseDay.setHours(23, 59, 59, 999);
    return Date.now() > endOfLicenseDay.getTime();
  };

  const fetchLicenseDetails = async (): Promise<void> => {
    try {
      setIsLoadingLicense(true);
      const endDateStr = extractEndDateFromFormData();
      // Convert DD/MM/YYYY to YYYY-MM-DD immediately
      const endDateISO = convertToISOFormat(endDateStr || '');
      const licenseEndDate = parseDate(endDateISO || '');
      const isExpired = licenseEndDate ? licenseHasExpired(licenseEndDate) : false;
      // Store only ISO format in state
      setLicenseDetails({ licenseEndDate: endDateISO || null, isExpired });
      
      // RULE 32: Always suggest renewal start as next day after license end date
      if (licenseEndDate) {
        // Use addDays from date-fns to correctly add 1 day, avoiding timezone issues
        const nextDay = addDays(licenseEndDate, 1);
        const isoDate = format(nextDay, 'yyyy-MM-dd');
        setRenewalStartDate(formatISOToDisplay(isoDate));
      } else {
        // RULE 33: If no end date found, suggest today
        const today = new Date();
        const isoDate = format(today, 'yyyy-MM-dd');
        setRenewalStartDate(formatISOToDisplay(isoDate));
      }
    } catch (err) {
      console.warn('Could not fetch license details; date validation will be basic', err);
      const today = new Date();
      const isoDate = format(today, 'yyyy-MM-dd');
      setRenewalStartDate(formatISOToDisplay(isoDate));
    } finally {
      setIsLoadingLicense(false);
    }
  };

  /**
   * RULE 3: Handle "Yes" - User wants to edit form before renewal
   * Collects dates, then redirects to form edit page with renewal context
   */
  const handleEditClick = (): void => {
    setAllowEdit(true);
    setStep('dates');
    setError(null);
    fetchLicenseDetails();
  };

  /**
   * RULE 2: Handle "No" - User doesn't want to edit form
   * Collects dates, then submits renewal with existing data
   */
  const handleNoEditClick = (): void => {
    setAllowEdit(false);
    setStep('dates');
    setError(null);
    fetchLicenseDetails();
  };

  const handleSubmitRenewal = async (): Promise<void> => {
    try {
      setError(null);

      // Validate dates
      if (!renewalStartDate) {
        setError('Renewal start date is required');
        return;
      }

      // Dates are entered as dd/MM/yyyy display strings
      const startDate = parseDate(renewalStartDate);
      if (!startDate) {
        setError('Renewal start date must be in dd/mm/yyyy format');
        return;
      }
      const today = new Date();
      today.setHours(0, 0, 0, 0);

      // RULE 28-29: Renewal start date must be >= today
      if (startDate < today) {
        setError('Renewal start date cannot be in the past');
        return;
      }

      const startDateISO = convertToISOFormat(renewalStartDate);
      if (!startDateISO) {
        setError('Renewal start date must be a valid date in dd/mm/yyyy format');
        return;
      }

      setIsSubmitting(true);

      // RULE 30: End date must be greater than start date (if provided)
      if (renewalEndDate) {
        const endDate = parseDate(renewalEndDate);
        if (!endDate) {
          setError('Renewal end date must be in dd/mm/yyyy format');
          return;
        }
        if (endDate <= startDate) {
          setError('Renewal end date must be after start date');
          return;
        }
      }

      // RULE 31: Check for overlapping validity with existing license
      if (licenseDetails?.licenseEndDate && !licenseDetails.isExpired) {
        const licenseEndDate = parseDate(licenseDetails.licenseEndDate);
        if (licenseEndDate) {
          // RULE 32: If license not expired, renewal should start after license end
          if (startDate <= licenseEndDate) {
            const nextDay = new Date(licenseEndDate);
            nextDay.setDate(nextDay.getDate() + 1);
            const suggestedISO = nextDay.toISOString().split('T')[0];
            const licenseEndISO = licenseEndDate.toISOString().split('T')[0];
            const licenseEndFormatted = formatDateDisplay(licenseEndISO);
            setError(`To avoid overlapping, renewal start date must be after ${licenseEndFormatted}. Suggested: ${formatDateDisplay(suggestedISO)}`);
            return;
          }
        }
      }

      /**
       * RULE 3: If user wants to edit (allowEdit = true), redirect to form edit page
       * Otherwise (RULE 2), submit renewal directly with existing data
       */
      if (allowEdit) {
        // RULE 3: Clone the existing submission as an editable draft and then redirect
        const locale = getLocaleFromPath();
        const endDateISOForRedirect = renewalEndDate
          ? (renewalEndDate.includes('/') ? formatDateForAPI(renewalEndDate) : renewalEndDate)
          : '';

        if (!submissionId) {
          console.warn('Renew redirect cancelled: missing submissionId', { submissionId, serviceId });
          setError('Unable to open form for editing: missing application id');
          return;
        }

        const { draftId, originalId } = await cloneEditableDraft();
        if (!draftId) {
          setError('Unable to create editable renewal draft. Please try again.');
          return;
        }

        const resolvedFormTypeId = formTypeId ?? 1;
        const editUrl = `/${locale}/investor/services/${serviceId}/apply/${resolvedFormTypeId}?submissionId=${draftId}&mode=edit&originalSubmissionId=${originalId}&renewalStartDate=${encodeURIComponent(startDateISO)}${endDateISOForRedirect ? `&renewalEndDate=${encodeURIComponent(endDateISOForRedirect)}` : ''}`;
        router.push(editUrl);
        onClose();
        return;
      }

      // RULE 2: Submit renewal without editing (with existing form data)
      setStep('submitting');
      setIsSubmitting(true);

      // Convert dates to ISO format for API
      const endDateISO = renewalEndDate
        ? (renewalEndDate.includes('/') ? formatDateForAPI(renewalEndDate) : renewalEndDate)
        : undefined;

      // Call backend renewal endpoint (RULE 1: Submit on Yes/No popup trigger)
      await apiClient.post('/investor/services/submissions/renew', {
        submissionId,
        serviceId,
        renewalStartDate: startDateISO,
        renewalEndDate: endDateISO,
        allowEditAfterSubmit: false,
      });

      onSuccess();
      onClose();
    } catch (err: any) {
      const errorMessage =
        err?.response?.data?.message ||
        'Failed to submit renewal. Please try again.';
      setError(errorMessage);
      setStep('dates');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleBackToDates = (): void => {
    setStep('dates');
    setError(null);
  };

  const handleClose = (): void => {
    if (!isSubmitting) {
      setError(null);
      setStep('confirmation');
      setAllowEdit(false);
      setRenewalStartDate('');
      setRenewalEndDate('');
      onClose();
    }
  };

  if (!isOpen) return null;

  // Step 1: Confirmation - Ask if user wants to edit form
  if (step === 'confirmation') {
    return (
      <div className={styles['modal-overlay']}>
        <div className={styles['modal-content']}>
          <div className={styles['modal-header']}>
            <div className={styles['modal-icon-wrapper']}>
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M12 2C6.477 2 2 6.477 2 12s4.477 10 10 10 10-4.477 10-10S17.523 2 12 2zm.75 11.25h-1.5v-6h1.5v6zm0-7.5h-1.5V7.5h1.5V8.75z" fill="#0f172a" />
              </svg>
            </div>
            <h3 className={styles['confirmation-title']}>Do you want to?</h3>
            <p className={styles['confirmation-subtitle']}>edit your application</p>
          </div>

          <div className={styles['modal-footer']}>
            <button
              onClick={handleNoEditClick}
              className={`${styles['button-base']} ${styles['button-danger']}`}
            >
              No
            </button>
            <button
              onClick={handleEditClick}
              className={`${styles['button-base']} ${styles['button-primary']}`}
            >
              Yes
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Step 2: Dates - Enter renewal dates
  if (step === 'dates') {
    return (
      <div className={styles['modal-overlay']}>
        <div className={styles['modal-content']}>
          <div className={styles['modal-header']}>
            <h3 className={styles['modal-title']}>Renewal Details</h3>
          </div>

          <div className={styles['modal-body']}>
            {error && (
              <div className={styles['error-message']}>{error}</div>
            )}

            <div className={styles['form-group']}>
              <label htmlFor="renewalStartDate" className={styles['form-label']}>
                Renewal Start Date <span className={styles['required']}>*</span>
              </label>
              {licenseDetails && !licenseDetails.isExpired ? (
                // Active license: disabled/read-only text input
                <input
                  id="renewalStartDate"
                  type="text"
                  value={renewalStartDate}
                  disabled={true}
                  readOnly={true}
                  placeholder="dd/mm/yyyy"
                  className={styles['form-input']}
                  aria-label="Renewal Start Date (read-only for active license)"
                />
              ) : licenseDetails && licenseDetails.isExpired ? (
                // Expired license: editable date picker
                <Calendar
                  id="renewalStartDate"
                  value={renewalStartDate ? parseDate(renewalStartDate) : null}
                  onChange={(e) => {
                    if (e.value) {
                      const formatted = format(e.value, 'dd/MM/yyyy');
                      setRenewalStartDate(formatted);
                    }
                  }}
                  disabled={isSubmitting}
                  placeholder="dd/mm/yyyy"
                  dateFormat="dd/mm/yy"
                  showIcon
                  className={styles['form-input']}
                />
              ) : (
                // Loading state: show placeholder input
                <input
                  id="renewalStartDate"
                  type="text"
                  value={renewalStartDate}
                  placeholder="Loading..."
                  disabled={true}
                  className={styles['form-input']}
                  aria-label="Renewal Start Date (loading)"
                />
              )}
            </div>

            <div className={styles['form-group']}>
              <label htmlFor="renewalEndDate" className={styles['form-label']}>
                Renewal End Date <span className={styles['optional']}>(optional)</span>
              </label>
              <input
                id="renewalEndDate"
                type="text"
                value={renewalEndDate}
                onChange={(e) => setRenewalEndDate(e.target.value)}
                disabled={isSubmitting}
                placeholder="dd/mm/yyyy"
                className={styles['form-input']}
              />
            </div>

            <div className={styles['info-box']}>
              {allowEdit ? (
                <p>You can edit the renewal form after selecting dates.</p>
              ) : (
                <p>✓ Renewal will be submitted with current form data.</p>
              )}
              {licenseDetails && licenseDetails.licenseEndDate && (
                <p className={styles['license-info']}>
                  {licenseDetails.isExpired ? (
                    <>License expired on {formatDateDisplay(licenseDetails.licenseEndDate)}. Renewal allowed from any date.</>
                  ) : (
                    <>Current license expires {formatDateDisplay(licenseDetails.licenseEndDate)}. Renewal starts {renewalStartDate}.</>
                  )}
                </p>
              )}
            </div>
          </div>

          <div className={styles['modal-footer']}>
            <button
              onClick={handleClose}
              disabled={isSubmitting}
              className={`${styles['button-base']} ${styles['button-secondary']}`}
            >
              Cancel
            </button>
            <button
              onClick={handleSubmitRenewal}
              disabled={isSubmitting || !renewalStartDate}
              className={`${styles['button-base']} ${styles['button-primary']}`}
            >
              {isSubmitting ? (allowEdit ? 'Opening form...' : 'Submitting...') : (allowEdit ? 'Continue to Edit Form' : 'Submit Renewal')}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Step 3: Submitting - Show progress
  if (step === 'submitting') {
    return (
      <div className={styles['modal-overlay']}>
        <div className={styles['modal-content']}>
          <div className={styles['modal-header']}>
            <h3 className={styles['modal-title']}>Submitting Renewal</h3>
          </div>

          <div className={styles['modal-body']}>
            <div className={styles['spinner']}></div>
            <p className={styles['modal-description']}>
              Please wait while your renewal request is being submitted...
            </p>
          </div>
        </div>
      </div>
    );
  }

  return null;
};
