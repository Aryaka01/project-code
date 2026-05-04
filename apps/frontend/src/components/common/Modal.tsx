<<<<<<< HEAD
'use client';

import { ReactNode } from 'react';

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  children: ReactNode;
}

export default function Modal({ isOpen, onClose, title, children }: ModalProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4 main-popup-wrap">
      <div className="w-full max-w-3xl rounded-3xl bg-white p-6 shadow-xl">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-4xl font-semibold text-gray-900">{title ?? 'Modal Title'}</h2>
            <p className="text-lg text-gray-500">This is a modal popup.</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-gray-500 transition hover:text-gray-900"
            aria-label="Close modal"
          >
            ×
          </button>
        </div>
        <div className="mt-6 text-xl leading-relaxed">{children}</div>
      </div>
    </div>
  );
=======
'use client';

import { ReactNode } from 'react';

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  children: ReactNode;
}

export default function Modal({ isOpen, onClose, title, children }: ModalProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
      <div className="w-full max-w-3xl rounded-3xl bg-white p-6 shadow-xl">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-4xl font-semibold text-gray-900">{title ?? 'Modal Title'}</h2>
            <p className="text-lg text-gray-500">This is a modal popup.</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-gray-500 transition hover:text-gray-900"
            aria-label="Close modal"
          >
            ×
          </button>
        </div>

        <div className="mt-6 text-xl leading-relaxed">{children}</div>
      </div>
    </div>
  );
>>>>>>> origin/main
}