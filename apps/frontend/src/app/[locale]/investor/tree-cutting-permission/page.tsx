'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';

export default function TreeCuttingPermissionPage() {
  const [showNewApplication, setShowNewApplication] = useState(false);
  const router = useRouter();
  
  const icons = {
    profile: (      
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M15.3 11.9667C16.2111 11.0556 16.6667 9.95556 16.6667 8.66667C16.6667 7.37778 16.2111 6.27778 15.3 5.36667C14.3889 4.45556 13.2889 4 12 4C10.7111 4 9.61111 4.45556 8.7 5.36667C7.78889 6.27778 7.33333 7.37778 7.33333 8.66667C7.33333 9.95556 7.78889 11.0556 8.7 11.9667C9.61111 12.8778 10.7111 13.3333 12 13.3333C13.2889 13.3333 14.3889 12.8778 15.3 11.9667ZM2.66667 24C1.93333 24 1.30556 23.7389 0.783333 23.2167C0.261111 22.6944 0 22.0667 0 21.3333V2.66667C0 1.93333 0.261111 1.30556 0.783333 0.783333C1.30556 0.261111 1.93333 0 2.66667 0H21.3333C22.0667 0 22.6944 0.261111 23.2167 0.783333C23.7389 1.30556 24 1.93333 24 2.66667V21.3333C24 22.0667 23.7389 22.6944 23.2167 23.2167C22.6944 23.7389 22.0667 24 21.3333 24H2.66667ZM2.66667 21.3333H21.3333V19.8C20.1333 18.6222 18.7389 17.6944 17.15 17.0167C15.5611 16.3389 13.8444 16 12 16C10.1556 16 8.43889 16.3389 6.85 17.0167C5.26111 17.6944 3.86667 18.6222 2.66667 19.8V21.3333Z" fill="#7A1E1C"/>
      </svg>
    ),

    applications: (      
      <svg width="24" height="27" viewBox="0 0 24 27" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M10.1333 20.0667L19.5333 10.6667L17.6667 8.8L10.1333 16.3333L6.33333 12.5333L4.46667 14.4L10.1333 20.0667ZM2.66667 26.6667C1.93333 26.6667 1.30556 26.4056 0.783333 25.8833C0.261111 25.3611 0 24.7333 0 24V5.33333C0 4.6 0.261111 3.97222 0.783333 3.45C1.30556 2.92778 1.93333 2.66667 2.66667 2.66667H8.26667C8.55556 1.86667 9.03889 1.22222 9.71667 0.733333C10.3944 0.244444 11.1556 0 12 0C12.8444 0 13.6056 0.244444 14.2833 0.733333C14.9611 1.22222 15.4444 1.86667 15.7333 2.66667H21.3333C22.0667 2.66667 22.6944 2.92778 23.2167 3.45C23.7389 3.97222 24 4.6 24 5.33333V24C24 24.7333 23.7389 25.3611 23.2167 25.8833C22.6944 26.4056 22.0667 26.6667 21.3333 26.6667H2.66667Z" fill="#7A1E1C"/>
      </svg>
    ),

    treeCutting: (      
      <svg width="22" height="27" viewBox="0 0 22 27" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M1.33333 26.6667V24H9.33333V18.6667H6.66667C4.82222 18.6667 3.25 18.0167 1.95 16.7167C0.65 15.4167 0 13.8444 0 12C0 10.6667 0.366667 9.43889 1.1 8.31667C1.83333 7.19444 2.82222 6.37778 4.06667 5.86667C4.26667 4.2 4.99444 2.80556 6.25 1.68333C7.50556 0.561111 8.97778 0 10.6667 0C12.3556 0 13.8278 0.561111 15.0833 1.68333C16.3389 2.80556 17.0667 4.2 17.2667 5.86667C18.5111 6.37778 19.5 7.19444 20.2333 8.31667C20.9667 9.43889 21.3333 10.6667 21.3333 12C21.3333 13.8444 20.6833 15.4167 19.3833 16.7167C18.0833 18.0167 16.5111 18.6667 14.6667 18.6667H12V24H20V26.6667H1.33333Z" fill="#7A1E1C"/>
      </svg>
    ),

    treeTrimming: (
   <svg
  width="27"
  height="27"
  viewBox="0 0 27 27"
  fill="none"
  xmlns="http://www.w3.org/2000/svg"
>

  <path
    d="M13.5 0C9.634 0 6.5 3.134 6.5 7C6.5 9.761 8.157 12.113 10.5 13.2V20H8V27H19V20H16.5V13.2C18.843 12.113 20.5 9.761 20.5 7C20.5 3.134 17.366 0 13.5 0Z"
    fill="#7A1E1C"
  />


  <circle cx="21.5" cy="19.5" r="2" stroke="#7A1E1C" strokeWidth="1.5"/>
  <circle cx="17.5" cy="23.5" r="2" stroke="#7A1E1C" strokeWidth="1.5"/>
  <line x1="19.8" y1="18.2" x2="15" y2="14" stroke="#7A1E1C" strokeWidth="1.5"/>
  <line x1="18.2" y1="21.8" x2="14.5" y2="16.5" stroke="#7A1E1C" strokeWidth="1.5"/>
</svg>


    ),

    certificates: (
      <svg width="24" height="27" viewBox="0 0 24 27" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M10.1333 20.0667L19.5333 10.6667L17.6667 8.8L10.1333 16.3333L6.33333 12.5333L4.46667 14.4L10.1333 20.0667Z" fill="#7A1E1C"/>
      </svg>
    ),
  };

  const cards = [ 
    { title: "My Profile", key: "profile" },
    { title: "My Applications", key: "applications" },
    { title: "Tree Cutting", key: "treeCutting" },
    { title: "Tree Trimming", key: "treeTrimming" },
    { title: "My Certificates", key: "certificates" },
  ];

  const handleCardClick = (key: string) => {
    if (key === 'treeCutting') {
      router.push('/en/investor/services/969.0/apply/1');
    }
    if (key === 'treeTrimming') {
      router.push('/en/investor/services/12223.0/apply/1');
    }
    if (key === 'profile') {
      router.push('/en/investor/profile');
    }
    if (key === 'applications') {
      router.push('/en/investor/applications');
    }
  };

  return (
    <div className="flex-1">
      <div className="min-h-full">
        {/* Header */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between mb-6">
          <div className="mb-2">
            <p className="page-subtitle">Application for</p>
            <h2 className="page-title">Tree Cutting/Trimming Permission</h2>
          </div>

        </div>

        {/* Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-2 gap-6 mb-8">
          {cards.map((card, index) => (
            <div
              key={index}
              onClick={() => handleCardClick(card.key)}
              className="group cursor-pointer custom-card bg-white rounded-lg p-8 hover:shadow-lg transition"
            >
              {icons[card.key as keyof typeof icons]}
              <h3 className="text-lg font-semibold text-gray-900 mb-0 mt-4">
                {card.title}
              </h3>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}