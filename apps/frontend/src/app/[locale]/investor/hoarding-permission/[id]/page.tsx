'use client';

import React, { useState, use } from 'react';
import { useRouter } from 'next/navigation';
import styles from '../detail.module.css';
import { buildDocumentUrl } from '@/components/common/documentUtils';
import { CancelLicenseModal } from '../modals/CancelLicenseModal';
import { RenewLicenseModal } from '../modals/RenewLicenseModal';
import { useApplicationDetail, FieldSchema } from '../useApplicationDetail';

type FieldSchemaWithOptions = FieldSchema & {
  options?: Array<{ label: string; value: string | number | boolean }>;
};

interface ModalState {
  isOpen: boolean;
  applicationId?: number;
  applicationNumber?: string;
}

interface DetailPageProps {
  params: Promise<{
    id: string;
  }>;
}

export default function ApplicationDetailPage({ params }: DetailPageProps) {
  const router = useRouter();
  const resolvedParams = use(params);
  const { application, isLoading, error } = useApplicationDetail(resolvedParams.id);
  const [cancelModalState, setCancelModalState] = useState<ModalState>({
    isOpen: false,
  });
  const [renewModalState, setRenewModalState] = useState<ModalState>({
    isOpen: false,
  });

  const handleBack = (): void => {
    router.back();
  };

  /**
   * Find field code by label from fieldSchema with multiple fallback strategies
   * @param labelToFind - The label to search for
   * @returns The field code if found, null otherwise
   */
  const findFieldCodeByLabel = (labelToFind: string): string | null => {
    if (!application?.fieldSchema) return null;

    const searchTerm = labelToFind.toLowerCase().trim();

    const matchesLabel = (fieldLabel: string) => {
      const normalizedFieldLabel = fieldLabel.toLowerCase().trim();
      if (normalizedFieldLabel === searchTerm) return true;
      if (normalizedFieldLabel.includes(searchTerm)) return true;
      if (searchTerm.includes(normalizedFieldLabel)) return true;
      const strippedSearch = searchTerm.replace(/[^a-z0-9\s]/g, '').trim();
      const strippedLabel = normalizedFieldLabel.replace(/[^a-z0-9\s]/g, '').trim();
      return strippedLabel === strippedSearch || strippedLabel.includes(strippedSearch);
    };

    const field = application.fieldSchema.find((f) => {
      if (f.label && matchesLabel(f.label)) return true;
      if (f.fieldCode && f.fieldCode.toLowerCase().includes(searchTerm)) return true;
      return false;
    });

    if (field?.fieldCode) return field.fieldCode;

    // Log unmatched field for debugging
    console.warn(`[getFieldValueByLabel] No field code found for label: "${labelToFind}"`);
    console.debug('Available field labels:', application.fieldSchema.map(f => ({ label: f.label, code: f.fieldCode })));

    return null;
  };

  const resolveFieldValueByCode = (fieldCode: string, source: unknown): unknown => {
    if (source === null || source === undefined) return undefined;

    if (Array.isArray(source)) {
      for (const item of source) {
        const value = resolveFieldValueByCode(fieldCode, item);
        if (value !== undefined) return value;
      }
      return undefined;
    }

    if (typeof source !== 'object') return undefined;

    const record = source as Record<string, unknown>;
    if (Object.prototype.hasOwnProperty.call(record, fieldCode)) {
      return record[fieldCode];
    }

    const nestedKeys = ['fields', 'addMore', 'repeatablePages', 'value'];
    for (const key of nestedKeys) {
      if (Object.prototype.hasOwnProperty.call(record, key)) {
        const nestedValue = resolveFieldValueByCode(fieldCode, record[key]);
        if (nestedValue !== undefined) return nestedValue;
      }
    }

    for (const value of Object.values(record)) {
      if (typeof value === 'object' && value !== null) {
        const nestedValue = resolveFieldValueByCode(fieldCode, value);
        if (nestedValue !== undefined) return nestedValue;
      }
    }

    return undefined;
  };

  const formatNestedFieldValue = (
    value: unknown,
    fieldDef?: FieldSchemaWithOptions,
  ): string => {
    if (value === null || value === undefined || value === '') return 'N/A';
    if (Array.isArray(value)) {
      if (value.length === 0) return 'N/A';
      return value
        .map((item) => formatNestedFieldValue(item, fieldDef))
        .filter((item) => item !== 'N/A')
        .join(', ');
    }

    if (typeof value === 'object') {
      const obj = value as Record<string, unknown>;
      if ('fileName' in obj && obj.fileName) return String(obj.fileName);
      if ('name' in obj && obj.name) return String(obj.name);
      if ('label' in obj && obj.label) return String(obj.label);
      if ('value' in obj && obj.value !== null && obj.value !== undefined && obj.value !== '') {
        return formatNestedFieldValue(obj.value, fieldDef);
      }

      const feet = obj['feet'] ?? obj['ft'] ?? obj['Ft'] ?? obj['Feet'];
      const inches = obj['inches'] ?? obj['in'] ?? obj['In'] ?? obj['Inches'];
      if ((feet !== undefined && feet !== '') || (inches !== undefined && inches !== '')) {
        const parts: string[] = [];
        if (feet !== undefined && feet !== '') parts.push(`${feet} ft`);
        if (inches !== undefined && inches !== '') parts.push(`${inches} in`);
        return parts.join(' ').trim() || 'N/A';
      }

      const primitiveEntries = Object.entries(obj)
        .filter(([, nestedValue]) => typeof nestedValue !== 'object' || nestedValue === null)
        .map(([key, nestedValue]) => `${key}: ${String(nestedValue)}`);
      if (primitiveEntries.length > 0) {
        return primitiveEntries.join(', ');
      }

      const nestedEntries = Object.entries(obj).map(([key, nestedValue]) =>
        `${key}: ${formatNestedFieldValue(nestedValue, fieldDef)}`,
      );
      return nestedEntries.join(', ');
    }

    const stringValue = String(value).trim();
    if (fieldDef?.options && Array.isArray(fieldDef.options)) {
      const matchedOption = fieldDef.options.find(
        (opt) => String(opt.value) === stringValue,
      );
      if (matchedOption?.label) return String(matchedOption.label);
    }

    return stringValue;
  };

  /**
   * Get field value by label with fallback strategies
   * Handles various data types (strings, arrays, objects, files)
   * @param labelToFind - The label to search for
   * @returns The value as string or 'N/A' if not found
   */
  const getFieldValueByLabel = (labelToFind: string): string => {
    if (!application || !application.formData) return 'N/A';

    const fieldCode = findFieldCodeByLabel(labelToFind);
    if (!fieldCode) return 'N/A';

    const rawValue = resolveFieldValueByCode(fieldCode, application.formData);
    if (rawValue === null || rawValue === undefined || rawValue === '') return 'N/A';

    const fieldDef = application.fieldSchema?.find((f) => f.fieldCode === fieldCode);
    return formatNestedFieldValue(rawValue, fieldDef);
  };

  const handleOpenCancelModal = (): void => {
    if (application) {
      setCancelModalState({
        isOpen: true,
        applicationId: Number(application.submissionId),
        applicationNumber: application.submissionId,
      });
    }
  };

  const handleOpenRenewModal = (): void => {
    if (application) {
      setRenewModalState({
        isOpen: true,
        applicationId: Number(application.submissionId),
        applicationNumber: application.submissionId,
      });
    }
  };

  const handleOpenTransferModal = (): void => {
    // TODO: Integrate with transfer service
    if (application) {
      console.log('Transfer application:', application.submissionId);
    }
  };

  const handleActionSuccess = (): void => {
    // Refresh page or navigate back
    router.back();
  };

  if (isLoading) {
    return (
      <div className={styles['detail-container']}>
        <div className={styles['detail-header']}>
          <div>
            <p className="page-subtitle">Details for</p>
            <h2 className={styles['detail-title']}>Hoarding Permission</h2>
          </div>
        </div>
        <div className={styles['loading-container']}>
          <div className={styles['loading-spinner']} />
          <p className={styles['loading-text']}>Loading application details...</p>
        </div>
      </div>
    );
  }

  if (error || !application) {
    return (
      <div className={styles['detail-container']}>
        <div className={styles['detail-header']}>
          <div>
            <p className="page-subtitle">Details for</p>
            <h2 className={styles['detail-title']}>Hoarding Permission</h2>
          </div>
        </div>
        <div className={styles['error-container']}>
          <p className={styles['error-text']}>
            {error || 'Failed to load application details'}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className={styles['detail-container']}>
      <div className={styles['detail-header']}>
        <div>
          <p className="page-subtitle">Details for</p>
          <h2 className={styles['detail-title']}>Hoarding Permission</h2>
        </div>
      </div>

      <div className={styles['detail-content']}>
        <h3 className={styles['section-title']}>Application Details</h3>

        <div className={styles['details-grid']}>
          {/* Application Number */}
          <div className={styles['detail-row']}>
            <span className={styles['detail-label']}>Application Number</span>
            <span className={styles['detail-value']}>
              {application.submissionId || 'N/A'}
            </span>
          </div>

          {/* Owner's Name */}
          <div className={styles['detail-row']}>
            <span className={styles['detail-label']}>Owner&apos;s Name</span>
            <span className={styles['detail-value']}>
              {application.applicantName || 'N/A'}
            </span>
          </div>

          {/* Service Type */}
          <div className={styles['detail-row']}>
            <span className={styles['detail-label']}>Service Type</span>
            <span className={styles['detail-value']}>
              {application.serviceName || 'N/A'}
            </span>
          </div>

          {/* Locality */}
          <div className={styles['detail-row']}>
            <span className={styles['detail-label']}>Locality</span>
            <span className={styles['detail-value']}>
              {getFieldValueByLabel('Locality') || getFieldValueByLabel('City') || getFieldValueByLabel('locality')}
            </span>
          </div>

          {/* Division */}
          <div className={styles['detail-row']}>
            <span className={styles['detail-label']}>Division</span>
            <span className={styles['detail-value']}>
              {getFieldValueByLabel('Select Division') || getFieldValueByLabel('Division') || getFieldValueByLabel('division')}
            </span>
          </div>

          {/* Hoarding Height */}
          <div className={styles['detail-row']}>
            <span className={styles['detail-label']}>Hoarding Height (Feet and Inches)</span>
            <span className={styles['detail-value']}>
              {getFieldValueByLabel('Hoarding Height') || getFieldValueByLabel('Height') || getFieldValueByLabel('height')}
            </span>
          </div>

          {/* Hoarding Width */}
          <div className={styles['detail-row']}>
            <span className={styles['detail-label']}>Hoarding Width (Feet and Inches)</span>
            <span className={styles['detail-value']}>
              {getFieldValueByLabel('Hoarding Width') || getFieldValueByLabel('Width') || getFieldValueByLabel('width')}
            </span>
          </div>

          {/* Start Date */}
          <div className={styles['detail-row']}>
            <span className={styles['detail-label']}>Start Date</span>
            <span className={styles['detail-value']}>
              {getFieldValueByLabel('Start Date')}
            </span>
          </div>

          {/* End Date */}
          <div className={styles['detail-row']}>
            <span className={styles['detail-label']}>End Date</span>
            <span className={styles['detail-value']}>
              {getFieldValueByLabel('End Date')}
            </span>
          </div>
        </div>

        <div className={styles['documents-section']}>
          <h3 className={styles['documents-title']}>Uploaded Documents</h3>
          <div className={styles['documents-container']}>
            {application.attachments && application.attachments.length > 0 ? (
              <div className={styles['documents-grid']}>
                {application.attachments.map((doc: any, index: number) => {
                  const fileName = String(doc.fileName || doc.checklistDocumentName || `Document ${index + 1}`);
                  const filePath = typeof doc.filePath === 'string' ? doc.filePath : '';
                  const documentUrl = filePath ? buildDocumentUrl(filePath, process.env.NEXT_PUBLIC_API_URL || '') : '';

                  return (
                    <div key={index} className={styles['document-item']}>
                      <div className={styles['document-thumbnail']}>
                        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
                        </svg>
                      </div>
                      {documentUrl ? (
                        <a
                          className={styles['document-name']}
                          href={documentUrl}
                          target="_blank"
                          rel="noreferrer"
                        >
                          {fileName}
                        </a>
                      ) : (
                        <span className={styles['document-name']}>{fileName}</span>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className={styles['documents-placeholder']}>
                <span>No documents uploaded</span>
              </div>
            )}
          </div>
        </div>

        <div className={styles['action-footer']}>
          <div className={styles['action-footer-left']}>
            <button
              className={`${styles['action-button']} ${styles['back-button']}`}
              onClick={handleBack}
            >
              Back
            </button>
          </div>
          <div className={styles['action-footer-right']}>
            <button
              className={`${styles['action-button']} ${styles['transfer-button']}`}
              onClick={handleOpenTransferModal}
            >
              Transfer
            </button>
            <button
              className={`${styles['action-button']} ${styles['approve-button']}`}
              onClick={handleOpenRenewModal}
            >
              Renew
            </button>
            <button
              className={`${styles['action-button']} ${styles['cancel-button']}`}
              onClick={handleOpenCancelModal}
            >
              Cancel
            </button>
          </div>
        </div>
      </div>

      {/* Modals */}
      <CancelLicenseModal
        isOpen={cancelModalState.isOpen}
        onClose={() => setCancelModalState({ isOpen: false })}
        onSuccess={handleActionSuccess}
        applicationId={cancelModalState.applicationId || 0}
        applicationNumber={cancelModalState.applicationNumber || ''}
        serviceId={application?.serviceCode ?? '12224.0'}
      />

      <RenewLicenseModal
        isOpen={renewModalState.isOpen}
        onClose={() => setRenewModalState({ isOpen: false })}
        onSuccess={handleActionSuccess}
        submissionId={renewModalState.applicationId || 0}
        applicationNumber={renewModalState.applicationNumber || ''}
        serviceId={application?.serviceCode ?? '12224.0'}
        formTypeId={application?.formId ?? 1}
        formData={application?.formData || {}}
        fieldSchema={application?.fieldSchema || []}
      />
    </div>
  );
}
