'use client';

import React from 'react';

type UploadFormState = {
  uploadType: 'new' | 'duplicate';
  comments: string;
  validFrom: string;
  validTo: string;
  docDateOfIssuance: string;
  isDocumentActive: string;
  file: File | null;
};

interface DocumentUploadModalProps {
  isOpen: boolean;
  doc: {
    extension?: string;
    isMultiVersionAllowed?: boolean;
    isDocValidityRequired?: boolean;
  } | null;
  uploadForm: UploadFormState;
  setUploadForm: (next: UploadFormState) => void;
  uploadError: string;
  uploading: boolean;
  onClose: () => void;
  onSubmit: () => void;
  buildAccept: (ext?: string) => string;
}

export default function DocumentUploadModal({
  isOpen,
  doc,
  uploadForm,
  setUploadForm,
  uploadError,
  uploading,
  onClose,
  onSubmit,
  buildAccept,
}: DocumentUploadModalProps) {
  if (!isOpen || !doc) return null;

  const isSingleVersionOnly = doc.isMultiVersionAllowed === false;
  const selectedFileName = uploadForm.file?.name || 'No file selected';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
      <div className="bg-white rounded-lg w-[560px] max-w-[90vw] p-6 shadow-lg">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold">Upload Document</h3>
          <button type="button" onClick={onClose} className="text-gray-500">
            ×
          </button>
        </div>

        <div className="space-y-3">
          <div>
            <div className="flex items-center justify-between gap-3 mb-1">
              <label className="block text-sm font-medium text-gray-700">Upload Type</label>
              {isSingleVersionOnly ? (
                <span className="rounded-full bg-amber-100 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-amber-800">
                  Single version only
                </span>
              ) : null}
            </div>
            {isSingleVersionOnly ? (
              <div className="w-full rounded-md border border-gray-200 bg-gray-50 px-3 py-2.5 text-sm text-gray-500">
                New upload only
              </div>
            ) : (
              <select
                value={uploadForm.uploadType}
                onChange={(event) =>
                  setUploadForm({
                    ...uploadForm,
                    uploadType: event.target.value as 'new' | 'duplicate',
                  })
                }
                className="w-full rounded-md border border-gray-300 bg-gray-50 px-3 py-2.5 text-sm text-gray-900 outline-none transition focus:border-red-500 focus:bg-white focus:ring-2 focus:ring-red-100"
              >
                <option value="new">New</option>
                <option value="duplicate">Replace</option>
              </select>
            )}
          </div>
          <div>
            <label className="flex cursor-pointer flex-col items-center justify-center gap-3 rounded-lg border border-dashed border-gray-300 bg-gray-50 px-4 py-4 text-sm text-gray-700 transition hover:border-red-400 hover:bg-red-50">
              <span className="text-sm font-medium text-gray-700 mb-3">Select File</span>
              <span className="flex items-center justify-center gap-3">
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 24 24"
                  fill="currentColor"
                  className="h-6 w-6 shrink-0 text-red-600"
                  aria-hidden="true"
                >
                  <path d="M12 16a1 1 0 01-1-1V8.414l-2.293 2.293a1 1 0 11-1.414-1.414l4-4a1 1 0 011.414 0l4 4a1 1 0 11-1.414 1.414L13 8.414V15a1 1 0 01-1 1z" />
                  <path d="M5 20a1 1 0 011-1h12a1 1 0 110 2H6a1 1 0 01-1-1z" />
                </svg>
                <span className="flex min-w-0 flex-col">
                  <span className="font-medium text-gray-900">Choose file</span>
                  <span className="truncate text-xs text-gray-500">{selectedFileName}</span>
                </span>
              </span>
              <input
                type="file"
                accept={buildAccept(doc.extension)}
                onChange={(event) =>
                  setUploadForm({
                    ...uploadForm,
                    file: event.target.files?.[0] || null,
                  })
                }
                className="hidden"
              />
            </label>
          </div>
          {doc?.isDocValidityRequired ? (
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Valid From <span className="text-red-600">*</span>
                </label>
                <input
                  type="date"
                  value={uploadForm.validFrom}
                  onChange={(event) =>
                    setUploadForm({ ...uploadForm, validFrom: event.target.value })
                  }
                  className="w-full px-3 py-2.5 border rounded text-sm bg-white border-gray-300"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Valid To <span className="text-red-600">*</span>
                </label>
                <input
                  type="date"
                  value={uploadForm.validTo}
                  onChange={(event) =>
                    setUploadForm({ ...uploadForm, validTo: event.target.value })
                  }
                  className="w-full px-3 py-2.5 border rounded text-sm bg-white border-gray-300"
                />
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-3" />
          )}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Comments</label>
            <textarea
              rows={3}
              value={uploadForm.comments}
              onChange={(event) =>
                setUploadForm({ ...uploadForm, comments: event.target.value })
              }
              className="w-full px-3 py-2.5 border rounded text-sm bg-white border-gray-300"
            />
          </div>
          {uploadError && <p className="text-sm text-red-600">{uploadError}</p>}
        </div>

        <div className="mt-5 flex justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-md border border-gray-300 text-gray-600"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={uploading || !uploadForm.file}
            onClick={onSubmit}
            className={`px-4 py-2 rounded-md text-white ${
              uploading || !uploadForm.file
                ? 'bg-red-400 cursor-not-allowed'
                : 'bg-red-600 hover:bg-red-700'
            }`}
          >
            {uploading ? 'Uploading...' : 'Upload'}
          </button>
        </div>
      </div>
    </div>
  );
}
