'use client';

import React from 'react';
import { useRouter } from 'next/navigation';
import { Application } from './types';
import styles from './applications.module.css';

interface ApplicationsTableProps {
  applications: Application[];
  isLoading: boolean;
  error?: string;
  onBack: () => void;
}

export const ApplicationsTable: React.FC<ApplicationsTableProps> = ({
  applications,
  isLoading,
  error,
  onBack,
}) => {
  const router = useRouter();

  const handleViewApplication = (applicationId: string): void => {
    router.push(`/en/investor/hoarding-permission/${applicationId}`);
  };

  if (isLoading) {
    return (
      <div className={styles['loading-container']}>
        <div className={styles['loading-spinner']} />
        <p className={styles['loading-text']}>Loading applications...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className={styles['error-container']}>
        <p className={styles['error-text']}>Error: {error}</p>
      </div>
    );
  }

  if (!applications || applications.length === 0) {
    return (
      <div className={styles['applications-container']}>
        <div className={styles['applications-grid-wrapper']}>
          <div className={styles['applications-header']}>
            <h2 className={styles['applications-title']}>My Applications</h2>
          </div>
          <div className={styles['empty-state']}>
            <svg
              className={styles['empty-state-icon']}
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={1.5}
                d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
              />
            </svg>
            <p className={styles['empty-state-text']}>No applications found</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={styles['applications-container']}>
      <div className={styles['applications-grid-wrapper']}>
        <div className={styles['applications-header']}>
          <h2 className={styles['applications-title']}>My Applications ({applications.length})</h2>
        </div>

        <div className={styles['applications-grid']}>
          {applications.map((app) => (
            <div key={app.id} className={styles['application-card']}>
              {/* Application Number */}
              <div className={styles['card-row']}>
                <span className={styles['card-row-label']}>Application Number</span>
                <span className={styles['card-row-value']}>
                  <span className={styles['app-number-value']}>{app.applicationNumber}</span>
                </span>
              </div>

              {/* Owner Name */}
              <div className={styles['card-row']}>
                <span className={styles['card-row-label']}>Owner's Name</span>
                <span className={styles['card-row-value']}>
                  <span className={styles['app-owner-value']}>{app.ownerName}</span>
                </span>
              </div>

              {/* Service Type */}
              <div className={styles['card-row']}>
                <span className={styles['card-row-label']}>Service Type</span>
                <span className={styles['card-row-value']}>
                  <span className={styles['service-type-value']}>{app.serviceType}</span>
                </span>
              </div>

              {/* Locality */}
              <div className={styles['card-row']}>
                <span className={styles['card-row-label']}>Locality</span>
                <span className={styles['card-row-value']}>
                  <span className={styles['locality-value']}>{app.locality}</span>
                </span>
              </div>

              {/* Division */}
              <div className={styles['card-row']}>
                <span className={styles['card-row-label']}>Division</span>
                <span className={styles['card-row-value']}>
                  <span className={styles['division-value']}>{app.division}</span>
                </span>
              </div>

              {/* View Button */}
              <button
                className={styles['view-button']}
                onClick={() => handleViewApplication(app.id)}
              >
                View
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
