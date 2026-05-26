'use client';

import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import apiClient from '@/lib/api-client';
import type { DocVerificationData, DocVerificationItem } from '@/hooks/department/fb/useFbInbox';

const STATUS_STYLE: Record<string, { bg: string; color: string; label: string }> = {
  U: { bg: '#fef9c3', color: '#a16207', label: 'Un-Verified' },
  V: { bg: '#dcfce7', color: '#15803d', label: 'Verified' },
  R: { bg: '#fee2e2', color: '#b91c1c', label: 'Rejected' },
  M: { bg: '#fee2e2', color: '#b91c1c', label: 'Mismatch' },
};

function StatusBadge({ status }: { status: string }) {
  const s = STATUS_STYLE[status] ?? STATUS_STYLE.U;
  return (
    <span
      style={{
        background: s.bg,
        color: s.color,
        borderRadius: 999,
        padding: '3px 10px',
        fontSize: '0.75rem',
        fontWeight: 700,
        border: `1px solid ${s.color}33`,
        whiteSpace: 'nowrap',
      }}
    >
      {s.label}
    </span>
  );
}

// Helper to detect if a document is from a repeatable page
// Priority: Use backend flag if available, fallback to filename pattern detection
function isRepeatablePageDocument(doc: DocVerificationItem): boolean {
  // If backend explicitly marked it, use that
  if ('isRepeatablePage' in doc && doc.isRepeatablePage) {
    return true;
  }
  // Fallback: Try pattern detection from filename
  // Repeatable page filenames follow pattern: fieldCode-groupId-rowIndex-timestamp.ext
  // where groupId and rowIndex are numbers
  const fileName = doc.fileName || '';
  if (!fileName) return false;
  const parts = fileName.split('-');
  // Need at least 4 parts before file extension
  if (parts.length < 4) return false;
  // Check if 2nd and 3rd parts are numbers (groupId and rowIndex)
  const groupId = parts[1];
  const rowIndex = parts[2];
  return !isNaN(Number(groupId)) && !isNaN(Number(rowIndex)) && groupId !== '' && rowIndex !== '';
}

function DocRow({
  doc,
  idx,
  canVerify,
  onUpdated,
  onLocalVerificationChange,
  submissionId,
}: {
  doc: DocVerificationItem;
  idx: number;
  canVerify: boolean;
  onUpdated: () => void;
  onLocalVerificationChange?: (fieldCode: string, status: string, comments: string) => void;
  submissionId: number;
}) {
  const [comment, setComment] = useState(doc.comments || '');
  const [saving, setSaving] = useState(false);
  const [touched, setTouched] = useState(false);

  const commentError = touched && !comment.trim();
  const isRepeatablePage = isRepeatablePageDocument(doc);

  const handleSubmit = async (status: 'V' | 'R') => {
    if (status === 'R' && !comment.trim()) {
      setTouched(true);
      return;
    }

    const payloadComment = status === 'V' && !comment.trim() ? 'Verified' : comment;

    setSaving(true);
    try {
      if (doc.mappingId === 0 && doc.fieldCode) {
        // Form Builder document: persist via API using fieldCode + submissionId
        // For repeatable page documents, also include rowIndex
        await apiClient.post('/fb-dashboard/verify-document', {
          fieldCode: doc.fieldCode,
          submissionId,
          status,
          comments: payloadComment,
          rowIndex: doc.rowIndex, // Include rowIndex for repeatable page documents
        });
        // Also update local state so the UI reflects immediately
        // For repeatable page documents, use fieldCode_rowIndex as key
        if (onLocalVerificationChange) {
          const verificationKey = isRepeatablePage && doc.rowIndex !== undefined
            ? `${doc.fieldCode}_${doc.rowIndex}`
            : doc.fieldCode;
          onLocalVerificationChange(verificationKey, status, payloadComment);
        }
        if (status === 'V' && !comment.trim()) setComment('Verified');
        setTouched(false);
        onUpdated();
      } else {
        // Legacy DMS document: save via API immediately
        await apiClient.post('/fb-dashboard/verify-document', {
          mappingId: doc.mappingId,
          status,
          comments: payloadComment,
        });
        if (status === 'V' && !comment.trim()) setComment('Verified');
        setTouched(false);
        onUpdated();
      }
    } finally {
      setSaving(false);
    }
  };

  const TD: React.CSSProperties = {
    padding: '9px 12px',
    fontSize: '0.8rem',
    color: '#374151',
    borderBottom: '1px solid #f3f4f6',
    verticalAlign: 'middle',
  };

  return (
    <tr style={{ background: idx % 2 === 0 ? '#fff' : '#fafafa', borderBottom: '1px solid #f3f4f6' }}>
      <td style={{ ...TD, textAlign: 'center', fontWeight: 600, width: 48 }}>{idx + 1}</td>

      <td style={{ ...TD, fontWeight: 600, color: '#111827' }}>{doc.documentName}</td>

      <td style={{ ...TD }}>
        {doc.fileUrl ? (
          <a
            href={`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001'}${doc.fileUrl}`}
            target="_blank"
            rel="noreferrer"
            style={{ color: '#2563eb', fontWeight: 600, fontSize: '0.8rem', textDecoration: 'none' }}
          >
            View
          </a>
        ) : (
          <span style={{ color: '#9ca3af', fontSize: '0.8rem' }}>-</span>
        )}
      </td>

      <td style={{ ...TD, textAlign: 'center' }}>
        <StatusBadge status={doc.status} />
      </td>

      {canVerify && doc.mappingId === 0 && !doc.isRepeatablePage && !doc.fieldCode && (
        <td colSpan={2} style={{ ...TD, color: '#6b7280', fontStyle: 'italic', textAlign: 'center' }}>
          Form Attachment (Read-only)
        </td>
      )}

      {canVerify && (doc.mappingId !== 0 || doc.isRepeatablePage || doc.fieldCode) && (
        <>
          {doc.status === 'V' ? (
            <td colSpan={2} style={{ ...TD, color: '#15803d', fontStyle: 'italic', textAlign: 'center', fontSize: '0.85rem' }}>
              <i className="pi pi-check-circle" style={{ marginRight: 6 }} /> Already Verified
            </td>
          ) : (
            <>
              <td style={{ ...TD }}>
                <textarea
                  value={comment}
                  onChange={(e) => {
                    setComment(e.target.value);
                    setTouched(true);
                  }}
                  placeholder="Add comment (required for reject)..."
                  rows={2}
                  style={{
                    width: '100%',
                    borderRadius: 5,
                    border: `1px solid ${commentError ? '#ef4444' : '#d1d5db'}`,
                    padding: '4px 8px',
                    fontSize: '0.78rem',
                    resize: 'vertical',
                    outline: 'none',
                    boxSizing: 'border-box',
                  }}
                />
                {commentError && <span style={{ color: '#ef4444', fontSize: '0.72rem' }}>Comment is required for Reject</span>}
              </td>

              <td style={{ ...TD }}>
                <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                  <button
                    onClick={() => handleSubmit('V')}
                    disabled={saving}
                    style={{
                      background: saving ? '#e5e7eb' : '#16a34a',
                      color: saving ? '#9ca3af' : '#fff',
                      border: 'none',
                      borderRadius: 5,
                      padding: '5px 12px',
                      fontSize: '0.78rem',
                      fontWeight: 600,
                      cursor: saving ? 'not-allowed' : 'pointer',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {saving ? '...' : 'Verify'}
                  </button>
                  <button
                    onClick={() => handleSubmit('R')}
                    disabled={saving}
                    style={{
                      background: saving ? '#e5e7eb' : '#dc2626',
                      color: saving ? '#9ca3af' : '#fff',
                      border: 'none',
                      borderRadius: 5,
                      padding: '5px 12px',
                      fontSize: '0.78rem',
                      fontWeight: 600,
                      cursor: saving ? 'not-allowed' : 'pointer',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {saving ? '...' : 'Reject'}
                  </button>
                </div>
              </td>
            </>
          )}
        </>
      )}
    </tr>
  );
}

export default function FbDocumentVerification({
  data,
  loading,
  submissionId,
  onLocalVerificationChange,
  localVerifications = {},
}: {
  data: DocVerificationData | undefined;
  loading: boolean;
  submissionId: number;
  onLocalVerificationChange?: (fieldCode: string, status: string, comments: string) => void;
  localVerifications?: Record<string, { status: string; comments: string }>;
}) {
  const queryClient = useQueryClient();
  const refetch = () => queryClient.invalidateQueries({ queryKey: ['doc-verification', submissionId] });

  if (loading) {
    return <div style={{ color: '#9ca3af', padding: '1rem', fontSize: '0.875rem' }}>Loading documents...</div>;
  }
  if (!data || !data.documents.length) {
    return <div style={{ color: '#9ca3af', padding: '1rem', fontSize: '0.875rem' }}>No documents uploaded for this application.</div>;
  }

  const canVerify = data.enabled;

  const mergedDocuments = data.documents.map((d) => {
    if (d.mappingId === 0 && d.fieldCode) {
      // For repeatable page documents, use fieldCode_rowIndex as key
      // For regular form documents, use fieldCode only
      const verificationKey = d.isRepeatablePage && d.rowIndex !== undefined
        ? `${d.fieldCode}_${d.rowIndex}`
        : d.fieldCode;

      if (localVerifications[verificationKey]) {
        return {
          ...d,
          status: localVerifications[verificationKey].status,
          comments: localVerifications[verificationKey].comments,
        };
      }
    }
    return d;
  });

  const verified = mergedDocuments.filter((d) => d.status === 'V').length;
  const total = mergedDocuments.length;

  // Debug: Log document flags
  if (data.documents.length > 0) {
    console.log('[DEBUG] Documents received by FbDocumentVerification:', data.documents.map(d => ({
      name: d.documentName,
      fileName: d.fileName,
      mappingId: d.mappingId,
      fieldCode: d.fieldCode,
      rowIndex: d.rowIndex,
      isRepeatablePage: d.isRepeatablePage,
      status: d.status,
      wouldShowVerify: d.mappingId !== 0 || !!d.isRepeatablePage
    })));
  }

  console.log('[DEBUG] Local verifications state:', localVerifications);
  console.log('[DEBUG] Merged documents:', mergedDocuments.map(d => ({
    name: d.documentName,
    fieldCode: d.fieldCode,
    rowIndex: d.rowIndex,
    status: d.status,
    verificationKey: d.isRepeatablePage && d.rowIndex !== undefined ? `${d.fieldCode}_${d.rowIndex}` : d.fieldCode,
  })));

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12, flexWrap: 'wrap' }}>
        {(['U', 'V', 'R'] as const).map((s) => {
          const cnt = mergedDocuments.filter((d) => d.status === s).length;
          const st = STATUS_STYLE[s];
          return (
            <span
              key={s}
              style={{
                background: st.bg,
                color: st.color,
                borderRadius: 999,
                padding: '3px 10px',
                fontSize: '0.75rem',
                fontWeight: 600,
                border: `1px solid ${st.color}33`,
              }}
            >
              {st.label}: {cnt}
            </span>
          );
        })}
        <span style={{ marginLeft: 'auto', fontSize: '0.8rem', color: '#6b7280' }}>
          {verified}/{total} verified
        </span>
      </div>

      <div style={{ overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr style={{ background: '#f3f4f6' }}>
              <th
                style={{
                  padding: '9px 12px',
                  textAlign: 'center',
                  fontSize: '0.78rem',
                  fontWeight: 700,
                  color: '#374151',
                  borderBottom: '2px solid #e5e7eb',
                  width: 48,
                }}
              >
                Sr.No.
              </th>
              {['Document Name', 'View', 'Status', ...(canVerify ? ['Comment', 'Action'] : [])].map((h) => (
                <th
                  key={h}
                  style={{
                    padding: '9px 12px',
                    textAlign: 'left',
                    fontSize: '0.78rem',
                    fontWeight: 700,
                    color: '#374151',
                    borderBottom: '2px solid #e5e7eb',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {mergedDocuments.map((doc, idx) => (
              <DocRow
                key={doc.fieldCode ? `${doc.fieldCode}-${idx}` : `${doc.mappingId}-${doc.fileName}-${idx}`}
                doc={doc}
                idx={idx}
                canVerify={canVerify}
                onUpdated={refetch}
                submissionId={submissionId}
                onLocalVerificationChange={onLocalVerificationChange}
              />
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
