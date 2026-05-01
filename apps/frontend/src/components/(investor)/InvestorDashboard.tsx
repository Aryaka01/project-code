'use client';
import Modal from '@/components/common/Modal';
import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import InprincipleNewProjectModal from './inprinciple/InprincipleNewProjectModal';
import { InprincipleApplicationList } from './inprinciple/applicationcomponent';

export const InvestorDashboard = () => {
  const router = useRouter();
  const params = useParams();
  const locale = (params?.locale as string) || 'en';
  const [showNewProject, setShowNewProject] = useState(false);
  const [showChecklistModal, setShowChecklistModal] = useState(false);
  const [checklistStep, setChecklistStep] = useState<1 | 2>(1);
  const [isRouting, setIsRouting] = useState(false);
  const [applicationCount, setApplicationCount] = useState(0);

  useEffect(() => {
    // One-time defensive cleanup. Continuous cleanup is handled at layout level.
    if (typeof document === 'undefined') return;
    document.querySelectorAll('.modal-backdrop').forEach((el) => {
      if (!(el instanceof HTMLElement)) return;
      el.style.display = 'none';
      el.style.pointerEvents = 'none';
    });
    document.body.classList.remove('modal-open');
    if (document.body.style.overflow === 'hidden') document.body.style.overflow = '';
    if (document.body.style.paddingRight) document.body.style.paddingRight = '';
  }, []);

  useEffect(() => {
    if (!isRouting) return;
    const id = window.setTimeout(() => setIsRouting(false), 8000);
    return () => window.clearTimeout(id);
  }, [isRouting]);

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="min-h-full">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-semibold text-gray-900">Dashboard</h1>
            <p className="mt-1 text-sm text-gray-500">Welcome to Investor Monitoring Panel</p>
          </div>

          <button
            className="rounded-full bg-primary px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-primary-dark"
            onClick={() => {
            setChecklistStep(1);
            setShowChecklistModal(true);
          }}
          >
            Marriage Checklist
          </button>
        </div>

        <div className="mt-4 flex items-center gap-6">
          <div className="flex items-center gap-2 text-gray-700">
            <span className="flex h-8 w-8 items-center justify-center rounded-full border border-gray-300 text-sm font-semibold">
              {applicationCount}
            </span>
            <span className="text-sm font-medium">Active Projects</span>
          </div>

          <button
            className="flex items-center gap-2 rounded-full px-6 py-2.5 text-sm font-semibold text-white bg-primary transition"
            onClick={() => setShowNewProject(true)}
          >
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path d="M12 24C8.8174 24 5.76516 22.7357 3.51472 20.4853C1.26428 18.2348 0 15.1826 0 12C0 8.8174 1.26428 5.76516 3.51472 3.51472C5.76516 1.26428 8.8174 0 12 0C15.1826 0 18.2348 1.26428 20.4853 3.51472C22.7357 5.76516 24 8.8174 24 12C24 15.1826 22.7357 18.2348 20.4853 20.4853C18.2348 22.7357 15.1826 24 12 24ZM12 21.6C14.5461 21.6 16.9879 20.5886 18.7882 18.7882C20.5886 16.9879 21.6 14.5461 21.6 12C21.6 9.45392 20.5886 7.01212 18.7882 5.21178C16.9879 3.41143 14.5461 2.4 12 2.4C9.45392 2.4 7.01212 3.41143 5.21178 5.21178C3.41143 7.01212 2.4 9.45392 2.4 12C2.4 14.5461 3.41143 16.9879 5.21178 18.7882C7.01212 20.5886 9.45392 21.6 12 21.6ZM13.2 10.8H15.6C15.9183 10.8 16.2235 10.9264 16.4485 11.1515C16.6736 11.3765 16.8 11.6817 16.8 12C16.8 12.3183 16.6736 12.6235 16.4485 12.8485C16.2235 13.0736 15.9183 13.2 15.6 13.2H13.2V15.6C13.2 15.9183 13.0736 16.2235 12.8485 16.4485C12.6235 16.6736 12.3183 16.8 12 16.8C11.6817 16.8 11.3765 16.6736 11.1515 16.4485C10.9264 16.2235 10.8 15.9183 10.8 15.6V13.2H8.4C8.08174 13.2 7.77652 13.0736 7.55147 12.8485C7.32643 12.6235 7.2 12.3183 7.2 12C7.2 11.6817 7.32643 11.3765 7.55147 11.1515C7.77652 10.9264 8.08174 10.8 8.4 10.8H10.8V8.4C10.8 8.08174 10.9264 7.77652 11.1515 7.55147C11.3765 7.32643 11.6817 7.2 12 7.2C12.3183 7.2 12.6235 7.32643 12.8485 7.55147C13.0736 7.77652 13.2 8.08174 13.2 8.4V10.8Z" fill="white" />
            </svg>
            Add Project
          </button>
        </div>

        <div className="mt-10">
          <InprincipleApplicationList serviceId="943.0" onCountChange={setApplicationCount} />
        </div>

        <InprincipleNewProjectModal
          isOpen={showNewProject}
          onClose={() => setShowNewProject(false)}
          onProceed={({ proposalType, serviceId, departmentId }) => {
            setShowNewProject(false);
            setIsRouting(true);
            const params = new URLSearchParams({ proposal: proposalType, departmentId });
            if (serviceId) {
              params.set('serviceId', serviceId);
            }
            router.push(`/${locale}/investor/inprinciple/new?${params.toString()}`);
          }}
        />

        <Modal
          isOpen={showChecklistModal}
          onClose={() => {
            setShowChecklistModal(false);
            setChecklistStep(1);
          }}
          title={
            checklistStep === 1
              ? 'Marriage Registration Document Checklist'
              : 'Marriage Registration Process'
          }
        >
          {checklistStep === 1 ? (
            <div className="max-h-[520px] overflow-y-auto space-y-4 text-sm text-gray-700 pr-2">
              <p>• Memorandum of marriage Form D details are correctly entered</p>
              <p>• Proof of Age (attested photocopy of any one)</p>
              <ul className="list-disc space-y-2 pl-6">
                <li>School / College leaving certificate</li>
                <li>Birth certificate</li>
                <li>Passport</li>
                <li>Domicile certificate</li>
                <li>SSC / HSC certificate</li>
              </ul>
              <p className="font-semibold">Proof of residence (Attested photocopy of any one of the following)</p>
              <ul className="list-disc space-y-2 pl-6">
                <li>Ration Card</li>
                <li>Election Card</li>
                <li>Electricity bill (in the name of person)</li>
                <li>Telephone bill (in the name of person)</li>
                <li>Passport</li>
                <li>Aadhaar Card</li>
                <li>Others</li>
              </ul>
              <p className="font-semibold">Registered Address proof of Witnesses</p>
              <p>Witness 1 / 2 / 3</p>
              <ul className="list-disc space-y-2 pl-6">
                <li>Ration Card</li>
                <li>Election Card</li>
                <li>Electricity bill (in the name of person)</li>
                <li>Telephone bill (in the name of person)</li>
                <li>Passport</li>
                <li>Aadhaar Card</li>
                <li>Others</li>
              </ul>
              <p className="font-semibold">Copy of Wedding card</p>
              <ul className="list-disc space-y-2 pl-6">
                <li>Invitation Card (Marriage Invitation Card / Lagnachi Nimantran Patrika)</li>
                <li>Alternative to Invitation Card (If the invitation card is not available, a ₹100/- General Stamp Paper)</li>
              </ul>
              <ul className="list-disc space-y-2 pl-6">
                <li>Name and sign of the Bride, Groom, Witness 1 / 2 / 3, Priest</li>
                <li>Passport size photographs of the Bride, Groom, Witness 1 / 2 / 3, Priest / Qazi</li>
                <li>Self Declaration Letter of the Bride, Groom (Attested copy)</li>
                <li>Colored Photo of Marriage Ceremony</li>
              </ul>
              <p className="font-semibold">Additional documents</p>
              <ul className="list-disc space-y-2 pl-6">
                <li>Signed marriage declaration from both partners</li>
                <li>Marriage invitation card or ₹100/- general stamp paper</li>
                <li>Two passport photographs of both partners</li>
              </ul>
            </div>
          ) : (
            <div className="max-h-[520px] overflow-y-auto space-y-4 text-sm text-gray-700 pr-2">
              <p>Please fill the Marriage Application Form with mandatory fields and checklist &gt;&gt; Submit &gt;&gt; Marriage Registration number will get generated.</p>
              <p>Make online scrutiny payment. Payment receipt will be generated and date of appointment with time.</p>
              <p>Visit concern division office on appointment date with hard copies and acknowledgement.</p>
              <p>Registrar will approve or reject the application through their NMC employee login.</p>
            </div>
          )}
          <div className="mt-6 flex justify-between">
            {checklistStep === 1 ? (
              <button
                type="button"
                onClick={() => {
                  setShowChecklistModal(false);
                  setChecklistStep(1);
                }}
                className="rounded-full border border-gray-300 bg-white px-5 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50"
              >
                Cancel
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setChecklistStep(1)}
                className="rounded-full border border-gray-300 bg-white px-5 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50"
              >
                Back
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                if (checklistStep === 1) {
                  setChecklistStep(2);
                } else {
                  setShowChecklistModal(false);
                  setChecklistStep(1);
                }
              }}
              className="rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-white hover:bg-primary-dark"
            >
              Proceed
            </button>
          </div>
        </Modal>

        {isRouting && (
          <div className="investor-route-loader pointer-events-none">
            <div className="investor-route-loader-track">
              <img
                src="https://investuttarakhand.uk.gov.in/themes/new_investuk/img/logo-invest-uttarakhand.png"
                alt="Invest Uttarakhand"
                className="investor-route-loader-logo"
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

