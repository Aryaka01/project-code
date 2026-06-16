'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import styles from './page.module.css';
import { ApplicationsTable } from './ApplicationsTable';
import { useApplications } from './useApplications';

export default function HoardingPermissionPage() {
  const [view, setView] = useState<'cards' | 'applications'>('cards');
  const router = useRouter();
  const { applications, isLoading, error } = useApplications();
  
  const icons = {
    longTermHoarding: (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M5 3h10l4 4v13a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z" stroke="white" strokeWidth="1.8" strokeLinejoin="round" />
        <path d="M15 3v4h4" stroke="white" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M8 12h8" stroke="white" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    ),
    temporaryHoarding: (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect x="4" y="6" width="16" height="8" rx="2" stroke="white" strokeWidth="1.8" />
        <path d="M9 14v4" stroke="white" strokeWidth="1.8" strokeLinecap="round" />
        <path d="M15 14v4" stroke="white" strokeWidth="1.8" strokeLinecap="round" />
        <path d="M7 14h10" stroke="white" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    ),
    nmcAdvertisement: (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
        <circle cx="7" cy="7" r="1.7" fill="white" />
        <circle cx="12" cy="7" r="1.7" fill="white" />
        <circle cx="17" cy="7" r="1.7" fill="white" />
        <circle cx="7" cy="12" r="1.7" fill="white" />
        <circle cx="12" cy="12" r="1.7" fill="white" />
        <circle cx="17" cy="12" r="1.7" fill="white" />
      </svg>
    ),
    applications: (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect x="4" y="4" width="16" height="16" rx="3" stroke="white" strokeWidth="1.8" />
        <path d="M8 8h8" stroke="white" strokeWidth="1.8" strokeLinecap="round" />
        <path d="M8 12h8" stroke="white" strokeWidth="1.8" strokeLinecap="round" />
        <path d="M8 16h5" stroke="white" strokeWidth="1.8" strokeLinecap="round" />
        <path d="M7 18l2 2 4-4" stroke="white" strokeWidth="1.8" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
    certificates: (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M5 3h10l4 4v13a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z" stroke="white" strokeWidth="1.8" strokeLinejoin="round" />
        <path d="M15 3v4h4" stroke="white" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M8 12h8" stroke="white" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    ),
  };

  const cards = [ 
    { title: "Long Term Hoarding Permission", key: "longTermHoarding" },
    { title: "Temporary Hoarding Permission", key: "temporaryHoarding" },
    { title: "NMC Advertisement Boards", key: "nmcAdvertisement" },
    { title: "My Applications", key: "applications" },
    { title: "My Certificates", key: "certificates" },
  ];

  const handleCardClick = (key: string) => {
    if (key === 'longTermHoarding') {
      router.push('/en/investor/services/12224.0/apply/1');
    }
    if (key === 'temporaryHoarding') {
      router.push('/en/investor/services/12225.0/apply/1');
    }
    if (key === 'nmcAdvertisement') {
      router.push('/en/investor/services/12226.0/apply/1');
    }
    if (key === 'applications') {
      setView('applications');
    }
  };

  const handleBackToCards = () => {
    setView('cards');
  };

  return (
    <div className="flex-1">
      <div className="min-h-full">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between mb-6">
          <div className="mb-2">
            <p className="page-subtitle">Application for</p>
            <h2 className="page-title">Hoarding Permission</h2>
          </div>
        </div>

        {view === 'cards' ? (
          <>
            {/* Cards Grid */}
            <div className={styles.cardsGrid}>
              {cards.map((card, index) => (
                <div
                  key={index}
                  onClick={() => handleCardClick(card.key)}
                  className={`group ${styles.card}`}
                >
                  <div className={styles.iconWrapper}>
                    {icons[card.key as keyof typeof icons]}
                  </div>
                  <h3 className={`${styles.cardTitle}`}>
                    {card.title}
                  </h3>
                </div>
              ))}
            </div>
          </>
        ) : (
          <ApplicationsTable
            applications={applications}
            isLoading={isLoading}
            error={error}
            onBack={handleBackToCards}
          />
        )}
      </div>
    </div>
  );
}
