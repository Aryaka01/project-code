'use client';

import React, { useRef, useEffect, useState } from 'react';
import { Dialog } from 'primereact/dialog';

type ImportType = 'doctor' | 'nurse';

type Props = {
    visible: boolean;
    importType: ImportType;
    onClose: () => void;
    onImport: (csvData: any[]) => void;
    isSubmitting?: boolean;
};

const SAMPLE_DOCTOR_CSV = `S.No,Doctor Name,Date of Birth,Current Phone Number,Email Address,Education,Full Residential Address,Permanent Address,Medical Council Number,Medical Council Name,Registration Date,Profession Type
1,Dr. John Smith,01-01-1980,9876543210,john@example.com,MBBS,123 Main St,456 Secondary St,MC123456,Medical Council of India,01-06-2015,General Practitioner`;

const SAMPLE_NURSE_CSV = `S.No,Nurse Name,Designation,Education,Full Residential Address,Permanent Address,Nursing Council Number,Nursing Council Name,Validity Upto
1,Jane Doe,Senior Nurse,B.Sc. Nursing,789 Park Ave,321 Oak St,NC654321,Nursing Council,31-12-2026`;

const DOCTOR_EDUCATION_OPTIONS = ['MBBS', 'MD', 'MS', 'DGO', 'DCH', 'BAMS', 'BHMS', 'BUMS', 'BDS', 'MDS', 'GNM', 'B.Sc. Nursing', 'M.Sc. Nursing', 'AYUSH Degree', 'Paramedical Degree', 'Other'];

const NURSE_EDUCATION_OPTIONS = ['MBBS', 'MD', 'MS', 'DGO', 'DCH', 'BAMS', 'BHMS', 'BUMS', 'BDS', 'MDS', 'GNM', 'B.Sc. Nursing', 'M.Sc. Nursing', 'AYUSH Degree', 'Paramedical Degree', 'Other'];

export const ImportDoctorNurseModal: React.FC<Props> = ({
    visible,
    importType,
    onClose,
    onImport,
    isSubmitting,
}) => {
    const fileInputRef = useRef<HTMLInputElement>(null);
    const [csvFile, setCsvFile] = useState<File | null>(null);
    const [error, setError] = useState<string>('');
    const [successMessage, setSuccessMessage] = useState<string>('');
    const [hasDraft, setHasDraft] = useState<boolean>(false);

    // Check for draft on mount and when modal opens
    useEffect(() => {
        if (visible) {
            const draftKey = `csv_draft_${importType}`;
            const draftExists = localStorage.getItem(draftKey) !== null;
            setHasDraft(draftExists);
        }
    }, [visible, importType]);

    // Reset state when modal closes
    useEffect(() => {
        if (!visible) {
            setCsvFile(null);
            setError('');
            setSuccessMessage('');
            if (fileInputRef.current) {
                fileInputRef.current.value = '';
            }
        }
    }, [visible]);

    // Inject CSS styles for modal visibility - Enhanced version
    useEffect(() => {
        const styleId = 'import-modal-styles';

        // Remove old style if exists
        const existingStyle = document.getElementById(styleId);
        if (existingStyle) {
            existingStyle.remove();
        }

        const style = document.createElement('style');
        style.id = styleId;
        style.textContent = `
            /* Force modal visibility */
            .import-modal-dialog {
                z-index: 10000 !important;
                visibility: visible !important;
                display: block !important;
                opacity: 1 !important;
            }
            
            .import-modal-dialog.p-dialog {
                z-index: 10000 !important;
                visibility: visible !important;
                display: block !important;
                opacity: 1 !important;
            }
            
            /* Dialog mask - backdrop */
            .p-dialog-mask {
                z-index: 9999 !important;
                visibility: visible !important;
                display: flex !important;
                opacity: 1 !important;
                background: rgba(0, 0, 0, 0.5) !important;
            }
            
            .p-dialog-mask.ng-trig {
                z-index: 9999 !important;
                visibility: visible !important;
                display: flex !important;
                opacity: 1 !important;
            }
            
            /* Dialog header styling */
            .import-modal-dialog .p-dialog-header {
                background: white !important;
                border: none !important;
                border-bottom: 1px solid #e5e7eb !important;
                padding: 24px 24px 20px 24px !important;
                display: flex !important;
                visibility: visible !important;
            }
            
            .import-modal-dialog .p-dialog-title {
                font-size: 1.25rem !important;
                font-weight: 600 !important;
                color: #8B2020 !important;
                visibility: visible !important;
            }
            
            /* Dialog content */
            .import-modal-dialog .p-dialog-content {
                padding: 24px !important;
                background: white !important;
                visibility: visible !important;
                display: block !important;
            }
            
            /* Dialog wrapper */
            .p-dialog {
                z-index: 10000 !important;
                visibility: visible !important;
                display: block !important;
                opacity: 1 !important;
            }
            
            /* Ensure button visibility */
            .import-modal-dialog button {
                z-index: auto !important;
                visibility: visible !important;
                display: inline-block !important;
                opacity: 1 !important;
            }
            
            /* Modal content ensure visibility */
            .modal-content {
                visibility: visible !important;
                display: block !important;
                opacity: 1 !important;
            }
            
            /* Close button styling */
            .import-modal-dialog .p-dialog-header-icons {
                visibility: visible !important;
            }
            
            /* Remove any potential overflow hidden */
            .import-modal-dialog .p-dialog-header,
            .import-modal-dialog .p-dialog-content {
                overflow: visible !important;
            }
        `;
        document.head.appendChild(style);

        // Force reflow to ensure styles are applied
        void document.body.offsetHeight;

        return () => {
            if (style && style.parentNode) {
                style.parentNode.removeChild(style);
            }
        };
    }, []);

    const title = importType === 'doctor' ? 'Import Doctor' : 'Import Nurse';
    const sampleCSV = importType === 'doctor' ? SAMPLE_DOCTOR_CSV : SAMPLE_NURSE_CSV;

    const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        // Validate file type
        if (!file.name.endsWith('.csv')) {
            setError('Please select a valid CSV file');
            setCsvFile(null);
            return;
        }

        // Validate file size (Max 2MB as per requirements)
        const maxSize = 2 * 1024 * 1024; // 2MB
        if (file.size > maxSize) {
            setError('File size must not exceed 2MB');
            setCsvFile(null);
            return;
        }

        setError('');
        setCsvFile(file);
    };

    const parseCSV = (csvContent: string): any[] => {
        const lines = csvContent.trim().split('\n');
        if (lines.length < 2) {
            throw new Error('CSV must contain at least a header and one data row');
        }

        const headers = lines[0].split(',').map((h: string) => h.trim());
        const data: any[] = [];

        for (let i = 1; i < lines.length; i++) {
            const values = lines[i].split(',').map((v: string) => v.trim());
            const row: any = {};
            headers.forEach((header: string, index: number) => {
                row[header] = values[index] || '';
            });
            // Skip if S.No is empty or only contains S.No
            if (row['S.No']) {
                data.push(row);
            }
        }

        return data;
    };

    const handleDownloadSample = () => {
        const element = document.createElement('a');
        const file = new Blob([sampleCSV], { type: 'text/csv' });
        element.href = URL.createObjectURL(file);
        element.download = `${importType}_sample.csv`;
        document.body.appendChild(element);
        element.click();
        document.body.removeChild(element);
    };

    const handleSaveDraft = async () => {
        if (!csvFile) {
            setError('Please select a CSV file to save as draft');
            return;
        }

        try {
            const csvContent = await csvFile.text();
            const draftKey = `csv_draft_${importType}`;

            // Save draft to localStorage
            localStorage.setItem(draftKey, csvContent);
            localStorage.setItem(`${draftKey}_filename`, csvFile.name);
            localStorage.setItem(`${draftKey}_timestamp`, new Date().toISOString());

            setSuccessMessage('CSV saved as draft successfully! You can restore it next time.');
            setError('');

            // Clear success message after 3 seconds
            setTimeout(() => {
                setSuccessMessage('');
            }, 3000);
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Failed to save draft');
        }
    };

    const handleLoadDraft = async () => {
        try {
            const draftKey = `csv_draft_${importType}`;
            const csvContent = localStorage.getItem(draftKey);
            const filename = localStorage.getItem(`${draftKey}_filename`) || `${importType}_draft.csv`;

            if (!csvContent) {
                setError('No draft found');
                return;
            }

            // Create a File object from the draft content
            const file = new File([csvContent], filename, { type: 'text/csv' });
            setCsvFile(file);

            // Update file input
            if (fileInputRef.current) {
                const dataTransfer = new DataTransfer();
                dataTransfer.items.add(file);
                fileInputRef.current.files = dataTransfer.files;
            }

            setSuccessMessage('Draft loaded successfully!');
            setError('');

            setTimeout(() => {
                setSuccessMessage('');
            }, 2000);
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Failed to load draft');
        }
    };

    const handleProceed = async () => {
        if (!csvFile) {
            setError('Please select a CSV file');
            return;
        }

        try {
            const csvContent = await csvFile.text();
            const csvData = parseCSV(csvContent);

            if (csvData.length === 0) {
                setError('No valid data found in CSV file');
                return;
            }

            // Pass data to parent
            onImport(csvData);

            // Clear draft after successful import
            const draftKey = `csv_draft_${importType}`;
            localStorage.removeItem(draftKey);
            localStorage.removeItem(`${draftKey}_filename`);
            localStorage.removeItem(`${draftKey}_timestamp`);

            // Reset state
            setCsvFile(null);
            setError('');
            if (fileInputRef.current) {
                fileInputRef.current.value = '';
            }
            onClose();
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Failed to parse CSV file');
        }
    };

    return (
        <>
            <Dialog
                visible={visible}
                onHide={onClose}
                header={title}
                modal={true}
                className="import-modal-dialog"
                style={{
                    width: '100%',
                    maxWidth: '550px',
                    zIndex: 10000,
                    visibility: 'visible',
                    display: 'block',
                }}
                headerStyle={{
                    backgroundColor: 'white',
                    borderBottom: '1px solid #e5e7eb',
                    zIndex: 10000,
                    visibility: 'visible',
                }}
                contentStyle={{
                    backgroundColor: 'white',
                    zIndex: 10000,
                    visibility: 'visible',
                }}
                maskStyle={{
                    zIndex: 9999,
                    visibility: 'visible',
                }}
                blockScroll={true}
                resizable={false}
                draggable={true}
                focusOnShow={true}
            >
                <div className="modal-content">
                    {/* Upload Instructions */}
                    <div className="mb-4">
                        <h6 style={{ fontSize: '0.95rem', fontWeight: '600', color: '#1f2937', marginBottom: '12px' }}>
                            Upload Instructions / Notes
                        </h6>
                        <ul style={{ fontSize: '0.9rem', color: '#4b5563', lineHeight: '1.6', paddingLeft: '20px', margin: 0 }}>
                            <li>Files to be uploaded manually: {importType === 'doctor' ? 'Doctor Photo, Degree Certificate, Additional Degree / Council Registration Certificate, Council Renewal Certificate' : 'Nurse credentials and certifications'}</li>
                            <li>
                                <strong>Education Field (in csv):</strong> Use only these approved values:
                                <div style={{
                                    marginTop: '6px',
                                    paddingLeft: '16px',
                                    background: '#f0fdf4',
                                    padding: '8px 12px',
                                    borderRadius: '4px',
                                    fontSize: '0.85rem',
                                    color: '#166534',
                                    fontFamily: 'monospace'
                                }}>
                                    {importType === 'doctor'
                                        ? DOCTOR_EDUCATION_OPTIONS.join(', ')
                                        : NURSE_EDUCATION_OPTIONS.join(', ')
                                    }
                                </div>
                            </li>
                        </ul>
                    </div>

                    {/* Upload CSV File */}
                    <div className="mb-4">
                        <label style={{ display: 'block', fontSize: '0.95rem', fontWeight: '600', color: '#1f2937', marginBottom: '8px' }}>
                            Upload CSV File <span style={{ color: '#dc2626' }}>*</span>
                        </label>
                        <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                            <input
                                ref={fileInputRef}
                                type="file"
                                style={{ display: 'none' }}
                                accept=".csv"
                                onChange={handleFileSelect}
                            />
                            <div
                                style={{
                                    width: '100%',
                                    padding: '12px 16px',
                                    border: '1px solid #d9dee7',
                                    borderRadius: '6px',
                                    background: '#f9fafb',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'space-between',
                                    cursor: 'pointer',
                                }}
                                onClick={() => fileInputRef.current?.click()}
                            >
                                <span style={{ fontSize: '0.9rem', color: csvFile ? '#1f2937' : '#9ca3af' }}>
                                    {csvFile ? csvFile.name : 'JPEG, PNG, PDF. (Max 2MB)'}
                                </span>
                                <i style={{ fontSize: '1.1rem', color: '#6b7280' }} className="pi pi-upload" />
                            </div>
                        </div>
                    </div>

                    {/* Error Message */}
                    {error && (
                        <div style={{
                            padding: '12px 14px',
                            backgroundColor: '#fee2e2',
                            border: '1px solid #fecaca',
                            borderRadius: '6px',
                            fontSize: '0.9rem',
                            color: '#dc2626',
                            marginBottom: '16px',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '8px',
                        }}>
                            <i className="pi pi-exclamation-circle" style={{ fontSize: '0.9rem' }} />
                            {error}
                        </div>
                    )}

                    {/* Success Message */}
                    {successMessage && (
                        <div style={{
                            padding: '12px 14px',
                            backgroundColor: '#dcfce7',
                            border: '1px solid #bbf7d0',
                            borderRadius: '6px',
                            fontSize: '0.9rem',
                            color: '#166534',
                            marginBottom: '16px',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '8px',
                        }}>
                            <i className="pi pi-check-circle" style={{ fontSize: '0.9rem' }} />
                            {successMessage}
                        </div>
                    )}

                    {/* Draft Restoration Option */}
                    {hasDraft && !csvFile && (
                        <div style={{
                            padding: '12px 14px',
                            backgroundColor: '#fef3c7',
                            border: '1px solid #fcd34d',
                            borderRadius: '6px',
                            fontSize: '0.9rem',
                            color: '#92400e',
                            marginBottom: '16px',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: '8px',
                        }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                <i className="pi pi-info-circle" style={{ fontSize: '0.9rem' }} />
                                <span>You have a saved draft. Would you like to restore it?</span>
                            </div>
                            <button
                                onClick={handleLoadDraft}
                                style={{
                                    padding: '4px 12px',
                                    border: '1px solid #f59e0b',
                                    borderRadius: '4px',
                                    background: '#fbbf24',
                                    color: '#78350f',
                                    fontSize: '0.85rem',
                                    fontWeight: '500',
                                    cursor: 'pointer',
                                    whiteSpace: 'nowrap',
                                }}
                                onMouseEnter={(e) => (e.currentTarget.style.background = '#fcd34d')}
                                onMouseLeave={(e) => (e.currentTarget.style.background = '#fbbf24')}
                            >
                                Restore Draft
                            </button>
                        </div>
                    )}

                    {/* Buttons */}
                    <div style={{ display: 'flex', gap: '12px', justifyContent: 'flex-end', marginTop: '24px' }}>
                        <button
                            onClick={handleDownloadSample}
                            disabled={isSubmitting}
                            style={{
                                padding: '10px 24px',
                                border: '1px solid #d9dee7',
                                borderRadius: '6px',
                                background: '#ffffff',
                                color: '#374151',
                                fontSize: '0.95rem',
                                fontWeight: '500',
                                cursor: isSubmitting ? 'not-allowed' : 'pointer',
                                opacity: isSubmitting ? 0.6 : 1,
                                transition: 'all 0.2s',
                            }}
                            onMouseEnter={(e) => !isSubmitting && (e.currentTarget.style.backgroundColor = '#f3f4f6')}
                            onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = '#ffffff')}
                        >
                            Click here to download sample
                        </button>
                        <button
                            onClick={handleSaveDraft}
                            disabled={isSubmitting || !csvFile}
                            style={{
                                padding: '10px 24px',
                                border: '1px solid #d9dee7',
                                borderRadius: '6px',
                                background: '#ffffff',
                                color: '#374151',
                                fontSize: '0.95rem',
                                fontWeight: '500',
                                cursor: isSubmitting || !csvFile ? 'not-allowed' : 'pointer',
                                opacity: isSubmitting || !csvFile ? 0.6 : 1,
                                transition: 'all 0.2s',
                            }}
                            onMouseEnter={(e) => !isSubmitting && csvFile && (e.currentTarget.style.backgroundColor = '#f3f4f6')}
                            onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = '#ffffff')}
                        >
                            <i className="pi pi-save me-2" style={{ fontSize: '0.85rem' }} />
                            Save as Draft
                        </button>
                        <button
                            onClick={handleProceed}
                            disabled={!csvFile || isSubmitting}
                            style={{
                                padding: '10px 24px',
                                border: 'none',
                                borderRadius: '6px',
                                background: csvFile && !isSubmitting ? '#8B2020' : '#a38080',
                                color: '#ffffff',
                                fontSize: '0.95rem',
                                fontWeight: '500',
                                cursor: csvFile && !isSubmitting ? 'pointer' : 'not-allowed',
                                transition: 'all 0.2s',
                            }}
                            onMouseEnter={(e) => csvFile && !isSubmitting && (e.currentTarget.style.background = '#6b1818')}
                            onMouseLeave={(e) => (e.currentTarget.style.background = '#8B2020')}
                        >
                            {isSubmitting ? 'Processing...' : 'Proceed'}
                        </button>
                    </div>
                </div>
            </Dialog>
        </>
    );
};
