'use client';

import React, { useState } from 'react';
import { CancelApplicationFormModal } from './CancelApplicationFormModal';
import styles from './CancelLicenseModal.module.css';

interface CancelLicenseModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  applicationId: number;
  applicationNumber: string;
  serviceId: string;
  workflowStep?: number;
}

export const CancelLicenseModal: React.FC<CancelLicenseModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  applicationId,
  applicationNumber,
  serviceId,
  workflowStep,
}) => {
  const [showFormModal, setShowFormModal] = useState<boolean>(false);

  const handleConfirm = (): void => {
    setShowFormModal(true);
  };

  const handleCloseConfirmation = (): void => {
    setShowFormModal(false);
    onClose();
  };

  const handleFormClose = (): void => {
    setShowFormModal(false);
  };

  if (!isOpen) return null;

  return (
    <>
      <div className={styles['modal-overlay']}>
        <div className={styles['modal-content']}>
          <div className={styles['modal-header']}>
            <h3 className={styles['modal-title']}>Are you sure?</h3>
          </div>

          <div className={styles['modal-body']}>
            <p className={styles['modal-description']}>
              you want to cancel your application
            </p>
          </div>

          <div className={styles['modal-footer']}>
            <button
              onClick={handleCloseConfirmation}
              className={`${styles['button-base']} ${styles['button-secondary']}`}
            >
              No
            </button>
            <button
              onClick={handleConfirm}
              className={`${styles['button-base']} ${styles['button-danger']}`}
            >
              Cancel
            </button>
          </div>
        </div>
      </div>

      <CancelApplicationFormModal
        isOpen={showFormModal}
        onClose={handleFormClose}
        onSuccess={onSuccess}
        applicationId={applicationId}
        applicationNumber={applicationNumber}
        serviceId={serviceId}
        workflowStep={workflowStep}
      />
    </>
  );
};
