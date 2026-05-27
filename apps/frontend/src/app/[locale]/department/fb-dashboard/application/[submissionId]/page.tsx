'use client';

import { useState, type ReactNode } from 'react';
import { imgPath } from '@/lib/imgPath';
import { useParams, useRouter } from 'next/navigation';
import { useFbApplicationView, useFbTimeline, useOfficerForm, useDocumentVerification } from '@/hooks/department/fb/useFbInbox';
import FbTimelineSection from '@/components/(department)/dashboard/fb/FbTimelineSection';
import FbOfficerForm from '@/components/(department)/dashboard/fb/FbOfficerForm';
import FbDocumentVerification from '@/components/(department)/dashboard/fb/FbDocumentVerification';
import { buildApplicationDisplaySections } from '@/components/(department)/dashboard/fb/applicationDetailsLayout';
import { buildDocumentUrl } from '@/components/common/documentUtils';

function TransactionHistoryModal({ isOpen, onClose, timeline, loading }: { isOpen: boolean; onClose: () => void; timeline: any[]; loading: boolean }) {
  if (!isOpen) return null;

  const dataRows = timeline.filter((r) => r.actionType !== 'TOTAL');

  return (
    <div style={{
      position: 'fixed',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      background: 'rgba(0, 0, 0, 0.6)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 1000,
      padding: '1rem'
    }}>
      <div style={{
        background: '#fff',
        borderRadius: 12,
        boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1)',
        width: '100%',
        maxWidth: '900px',
        maxHeight: '85vh',
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden'
      }}>
        {/* Header */}
        <div style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '1.5rem',
          borderBottom: '1px solid #e5e7eb',
          background: '#f8fafc'
        }}>
          <h3 style={{
            fontSize: '1.1rem',
            fontWeight: 700,
            color: '#111827',
            margin: 0
          }}>
            Task Status
          </h3>
          <button
            onClick={onClose}
            style={{
              background: 'none',
              border: 'none',
              fontSize: '1.5rem',
              cursor: 'pointer',
              color: '#6b7280',
              padding: '0 4px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}
          >
            ✕
          </button>
        </div>

        {/* Body */}
        <div style={{
          flex: 1,
          overflow: 'auto',
          padding: '2rem'
        }}>
          {loading ? (
            <div style={{ color: '#9ca3af', padding: '2rem', textAlign: 'center' }}>Loading history…</div>
          ) : dataRows.length === 0 ? (
            <div style={{ color: '#9ca3af', padding: '2rem', textAlign: 'center' }}>No history records found.</div>
          ) : (
            <div style={{ position: 'relative' }}>
              {/* Vertical connecting line */}
              <div style={{
                position: 'absolute',
                left: '19px',
                top: '40px',
                bottom: 0,
                width: '2px',
                background: '#e5e7eb'
              }}></div>

              {/* Timeline cards */}
              <div style={{ position: 'relative', zIndex: 1 }}>
                {dataRows.map((row, idx) => (
                  <div key={row.sequence} style={{ marginBottom: '2rem', paddingLeft: '60px', position: 'relative' }}>
                    {/* Circle number */}
                    <div style={{
                      position: 'absolute',
                      left: 0,
                      top: 0,
                      width: '40px',
                      height: '40px',
                      borderRadius: '50%',
                      background: 'var(--primary-color, #881337)',
                      color: '#fff',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontWeight: 700,
                      fontSize: '0.9rem',
                      border: '3px solid #fff',
                      boxShadow: '0 2px 8px rgba(0, 0, 0, 0.1)',
                      zIndex: 2
                    }}>
                      {row.sequence}
                    </div>

                    {/* Card */}
                    <div style={{
                      background: '#fff',
                      border: '1px solid #e5e7eb',
                      borderRadius: '10px',
                      padding: '1.25rem',
                      boxShadow: '0 1px 3px rgba(0, 0, 0, 0.08)'
                    }}>
                      {/* Status/Title */}
                      <div style={{
                        fontSize: '1rem',
                        fontWeight: 700,
                        color: '#1f2937',
                        marginBottom: '1rem',
                        paddingBottom: '0.75rem',
                        borderBottom: '1px solid #f3f4f6'
                      }}>
                        {row.actionType || '—'}
                      </div>

                      {/* Details Grid */}
                      <div style={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
                        gap: '1rem'
                      }}>
                        {/* Date */}
                        <div>
                          <div style={{
                            fontSize: '0.7rem',
                            color: '#6b7280',
                            fontWeight: 600,
                            textTransform: 'uppercase',
                            letterSpacing: '0.05em',
                            marginBottom: '0.4rem'
                          }}>
                            Date
                          </div>
                          <div style={{
                            fontSize: '0.9rem',
                            color: '#1f2937',
                            fontWeight: 600
                          }}>
                            {row.actionTakenOn && new Date(row.actionTakenOn).getTime() > 0
                              ? new Date(row.actionTakenOn).toLocaleDateString('en-IN', { day: '2-digit', month: '2-digit', year: 'numeric' })
                              : '—'}
                          </div>
                        </div>

                        {/* Updated By */}
                        <div>
                          <div style={{
                            fontSize: '0.7rem',
                            color: '#6b7280',
                            fontWeight: 600,
                            textTransform: 'uppercase',
                            letterSpacing: '0.05em',
                            marginBottom: '0.4rem'
                          }}>
                            Updated By
                          </div>
                          <div style={{
                            fontSize: '0.9rem',
                            color: '#1e40af',
                            fontWeight: 600
                          }}>
                            {row.actionTakenBy || '—'}
                          </div>
                        </div>

                        {/* Status */}
                        <div>
                          <div style={{
                            fontSize: '0.7rem',
                            color: '#6b7280',
                            fontWeight: 600,
                            textTransform: 'uppercase',
                            letterSpacing: '0.05em',
                            marginBottom: '0.4rem'
                          }}>
                            Status
                          </div>
                          <div style={{
                            fontSize: '0.9rem',
                            color: '#b91c1c',
                            fontWeight: 600
                          }}>
                            {row.actionType || '—'}
                          </div>
                        </div>

                        {/* Current Owner */}
                        <div>
                          <div style={{
                            fontSize: '0.7rem',
                            color: '#6b7280',
                            fontWeight: 600,
                            textTransform: 'uppercase',
                            letterSpacing: '0.05em',
                            marginBottom: '0.4rem'
                          }}>
                            Current Owner
                          </div>
                          <div style={{
                            fontSize: '0.9rem',
                            color: '#1f2937',
                            fontWeight: 500
                          }}>
                            {row.forwardedTo || 'NA'}
                          </div>
                        </div>

                        {/* Comment */}
                        <div style={{ gridColumn: '1 / -1' }}>
                          <div style={{
                            fontSize: '0.7rem',
                            color: '#6b7280',
                            fontWeight: 600,
                            textTransform: 'uppercase',
                            letterSpacing: '0.05em',
                            marginBottom: '0.4rem'
                          }}>
                            Comment
                          </div>
                          <div style={{
                            fontSize: '0.9rem',
                            color: '#4b5563',
                            fontWeight: 500,
                            lineHeight: '1.5',
                            wordBreak: 'break-word'
                          }}>
                            {row.comments || '—'}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function Accordion({ title, defaultOpen = false, children }: { title: string; defaultOpen?: boolean; children: React.ReactNode }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: 10, marginBottom: '1.25rem', boxShadow: '0 1px 3px rgba(0,0,0,0.06)', overflow: 'hidden' }}>
      <button
        onClick={() => setOpen((v) => !v)}
        style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '1rem 1.5rem', background: 'none', border: 'none', cursor: 'pointer', textAlign: 'left' }}
      >
        <span style={{ fontSize: '1rem', fontWeight: 700, color: '#111827' }}>{title}</span>
        <span style={{ fontSize: '1.1rem', color: '#6b7280', transition: 'transform 0.2s', display: 'inline-block', transform: open ? 'rotate(180deg)' : 'rotate(0deg)' }}>▾</span>
      </button>
      {open && (
        <div style={{ padding: '0 1.5rem 1.25rem', borderTop: '1px solid #f3f4f6' }}>
          {children}
        </div>
      )}
    </div>
  );
}

const STATUS_STYLE: Record<string, { bg: string; color: string }> = {
  P: { bg: '#fef9c3', color: '#a16207' },
  PENDING: { bg: '#fef9c3', color: '#a16207' },
  A: { bg: '#dcfce7', color: '#15803d' },
  APPROVED: { bg: '#dcfce7', color: '#15803d' },
  R: { bg: '#fee2e2', color: '#b91c1c' },
  REJECTED: { bg: '#fee2e2', color: '#b91c1c' },
  F: { bg: '#dbeafe', color: '#1d4ed8' },
  FORWARDED: { bg: '#dbeafe', color: '#1d4ed8' },
  FA: { bg: '#e0e7ff', color: '#4338ca' },
  RBI: { bg: '#fff7ed', color: '#c2410c' },
};

function getFilePathFromValue(val: unknown): string {
  if (!val) return '';
  if (typeof val === 'string') {
    const trimmed = val.trim();
    if (/^(https?:\/\/|\/?uploads\/)/i.test(trimmed)) return trimmed;
    return '';
  }
  if (typeof val === 'object') {
    const doc = val as Record<string, unknown>;
    return String(doc.filePath || doc.file_path || doc.path || '').trim();
  }
  return '';
}

function getFileNameFromValue(val: unknown): string {
  if (!val) return '';
  if (typeof val === 'string') return val.split('/').pop() || val;
  if (typeof val === 'object') {
    const doc = val as Record<string, unknown>;
    return String(
      doc.originalName ||
      doc.original_name ||
      doc.fileName ||
      doc.file_name ||
      getFilePathFromValue(val).split('/').pop() ||
      '',
    ).trim();
  }
  return '';
}

function renderValue(val: unknown, baseApiUrl: string): ReactNode {
  if (val === null || val === undefined || val === '') return <span style={{ color: '#cbd5e1' }}>—</span>;
  if (typeof val === 'boolean') return (
    <span style={{
      background: val ? '#f0fdf4' : '#fef2f2',
      color: val ? '#166534' : '#991b1b',
      padding: '2px 8px',
      borderRadius: '4px',
      fontSize: '0.75rem',
      fontWeight: 600,
      border: `1px solid ${val ? '#bbf7d0' : '#fecaca'}`
    }}>
      {val ? 'Yes' : 'No'}
    </span>
  );

  if (Array.isArray(val)) {
    if (val.length === 0) return <span style={{ color: '#cbd5e1' }}>—</span>;
    const first = val[0];
    if (first && typeof first === 'object' && getFilePathFromValue(first)) {
      return (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginTop: '4px' }}>
          {val.map((item, idx) => {
            const path = getFilePathFromValue(item);
            if (!path) return <span key={idx}>{String(item)}</span>;
            const name = getFileNameFromValue(item) || `Document ${idx + 1}`;
            const isImage = /\.(jpg|jpeg|png|gif|webp)$/i.test(path);

            return (
              <a
                key={idx}
                href={buildDocumentUrl(path, baseApiUrl)}
                target="_blank"
                rel="noreferrer"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  background: '#f8fafc',
                  border: '1px solid #e2e8f0',
                  padding: '6px 12px',
                  borderRadius: '6px',
                  color: '#2563eb',
                  textDecoration: 'none',
                  fontSize: '0.8rem',
                  fontWeight: 600,
                  transition: 'all 0.2s'
                }}
                onMouseOver={(e) => {
                  e.currentTarget.style.background = '#eff6ff';
                  e.currentTarget.style.borderColor = '#3b82f6';
                }}
                onMouseOut={(e) => {
                  e.currentTarget.style.background = '#f8fafc';
                  e.currentTarget.style.borderColor = '#e2e8f0';
                }}
              >
                <span>{isImage ? '🖼️' : '📄'}</span>
                <span style={{ maxWidth: '150px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {name}
                </span>
              </a>
            );
          })}
        </div>
      );
    }
    return val.map(v => typeof v === 'object' ? JSON.stringify(v) : String(v)).join(', ');
  }

  const singlePath = getFilePathFromValue(val);
  if (singlePath) {
    const name = getFileNameFromValue(val);
    const isImage = /\.(jpg|jpeg|png|gif|webp)$/i.test(singlePath);
    return (
      <a href={buildDocumentUrl(singlePath, baseApiUrl)} target="_blank" rel="noreferrer" style={{ display: "inline-flex", alignItems: "center", gap: "8px", background: "#f8fafc", border: "1px solid #e2e8f0", padding: "6px 12px", borderRadius: "6px", color: "#2563eb", textDecoration: "none", fontSize: "0.8rem", fontWeight: 600, marginTop: "4px" }}>
        <span>{isImage ? "🖼️" : "📄"}</span><span style={{ maxWidth: "200px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{name}</span>
      </a>
    );
  }

  if (typeof val === 'string') {
    const trimmed = val.trim();
    // Catch corrupted verification stringified objects
    if (trimmed.startsWith('{') && trimmed.includes('"status"') && trimmed.includes('"comments"')) {
      try {
        const parsed = JSON.parse(trimmed);
        if (parsed.status && parsed.comments) {
          return <span style={{ color: '#b91c1c', fontStyle: 'italic', fontSize: '0.85rem' }}>File URL was overwritten by verification status. (Status: {parsed.status === 'V' ? 'Verified' : parsed.status})</span>;
        }
      } catch (e) { }
    }

    if (/^\d{4}-\d{2}-\d{2}(T.*)?$/.test(trimmed)) {
      const parsed = new Date(trimmed);
      if (!Number.isNaN(parsed.getTime())) {
        return parsed.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
      }
    }
    return trimmed;
  }

  if (typeof val === 'object') {
    const doc = val as any;
    if (doc.status && doc.comments) {
      return <span style={{ color: '#b91c1c', fontStyle: 'italic', fontSize: '0.85rem' }}>File URL was overwritten by verification status. (Status: {doc.status === 'V' ? 'Verified' : doc.status})</span>;
    }
    return JSON.stringify(val);
  }
  return String(val);
}

// Helper function to convert value to string for input field display
function valueToString(val: unknown): string {
  if (val === null || val === undefined || val === '') return '';
  if (typeof val === 'boolean') return val ? 'Yes' : 'No';
  if (Array.isArray(val)) {
    const isDocument = val.length > 0 && typeof val[0] === 'object' && getFilePathFromValue(val[0]);
    if (isDocument) return ''; // Documents handled separately, return empty for input
    return val.map(v => typeof v === 'object' ? JSON.stringify(v) : String(v)).join(', ');
  }
  if (typeof val === 'string') {
    const trimmed = val.trim();

    // Catch corrupted stringified JSON
    if (trimmed.startsWith('{') && trimmed.includes('"status"') && trimmed.includes('"comments"')) {
      try {
        const parsed = JSON.parse(trimmed);
        if (parsed.status && parsed.comments) return ''; // Let renderValue handle it
      } catch (e) { }
    }

    if (/^\d{4}-\d{2}-\d{2}(T.*)?$/.test(trimmed)) {
      const parsed = new Date(trimmed);
      if (!Number.isNaN(parsed.getTime())) {
        return parsed.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
      }
    }
    return trimmed;
  }

  if (typeof val === 'object') {
    const doc = val as any;
    if (doc.status && doc.comments) return ''; // Let renderValue handle it
    return JSON.stringify(val);
  }
  return String(val);
}

// Helper function to check if value contains documents
function isDocumentValue(val: unknown): boolean {
  if (!val) return false;
  if (Array.isArray(val)) {
    return val.length > 0 && typeof val[0] === 'object' && !!getFilePathFromValue(val[0]);
  }

  if (typeof val === 'string') {
    const trimmed = val.trim();
    // Also treat corrupted verification strings as documents so they get rendered by renderValue
    if (trimmed.startsWith('{') && trimmed.includes('"status"') && trimmed.includes('"comments"')) {
      try {
        const parsed = JSON.parse(trimmed);
        if (parsed.status && parsed.comments) return true;
      } catch (e) { }
    }
    return /^(https?:\/\/|\/?uploads\/)/i.test(trimmed);
  }

  if (typeof val === 'object') {
    const doc = val as Record<string, unknown>;
    // Corrupted verification objects
    if (doc.status && doc.comments) return true;

    // Check if it looks like a document object by checking for file-related properties
    return !!(doc.filePath || doc.file_path || doc.path || doc.fileName || doc.file_name ||
      doc.originalName || doc.original_name || doc.url || (doc.size && doc.fileName));
  }
  return false;
}


function MetaField({ label, value, icon }: { label: string; value: string; icon?: string }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
      <div style={{ fontSize: '0.72rem', color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em', fontWeight: 600 }}>{label}</div>
      <div style={{ fontSize: '0.92rem', fontWeight: 700, color: '#1e293b', display: 'flex', alignItems: 'center', gap: 6 }}>
        {icon && <span>{icon}</span>}
        {value}
      </div>
    </div>
  );
}

function getCategoryTheme(title: string) {
  const t = title.toLowerCase();
  if (t.includes('witness') || t.includes('personal') || t.includes('promoter') || t.includes('applicant')) {
    return { bg: '#f0fdf4', text: '#166534', border: '#bbf7d0', accent: '#22c55e', icon: '👤' };
  }
  if (t.includes('address') || t.includes('location')) {
    return { bg: '#eff6ff', text: '#1e40af', border: '#bfdbfe', accent: '#3b82f6', icon: '📍' };
  }
  if (t.includes('document')) {
    return { bg: '#f5f3ff', text: '#5b21b6', border: '#ddd6fe', accent: '#8b5cf6', icon: '📁' };
  }
  if (t.includes('payment') || t.includes('fee') || t.includes('cost')) {
    return { bg: '#fffbeb', text: '#92400e', border: '#fef3c7', accent: '#f59e0b', icon: '💰' };
  }
  if (t.includes('bank')) {
    return { bg: '#fdf2f8', text: '#9d174d', border: '#fbcfe8', accent: '#ec4899', icon: '🏦' };
  }
  if (t.includes('land') || t.includes('plot') || t.includes('project')) {
    return { bg: '#f0f9ff', text: '#075985', border: '#bae6fd', accent: '#0ea5e9', icon: '🏗️' };
  }
  return { bg: '#f8fafc', text: '#334155', border: '#e2e8f0', accent: '#64748b', icon: '📝' };
}

function toTitleCase(str: string): string {
  return str.replace(
    /\w\S*/g,
    (txt) => txt.charAt(0).toUpperCase() + txt.substr(1).toLowerCase()
  );
}

export default function FbApplicationViewPage() {
  const params = useParams();
  const router = useRouter();
  const submissionId = Number((params as any)?.submissionId);
  const [showHistoryModal, setShowHistoryModal] = useState(false);
  const [localDocumentVerifications, setLocalDocumentVerifications] = useState<Record<string, { status: string; comments: string }>>({});

  const { data: appView, isLoading } = useFbApplicationView(submissionId > 0 ? submissionId : undefined);
  const { data: timeline = [], isLoading: loadingTimeline } = useFbTimeline(submissionId > 0 ? submissionId : undefined);
  const { data: officerForm, isLoading: loadingOfficerForm } = useOfficerForm(submissionId > 0 ? submissionId : undefined);
  const { data: docVerification, isLoading: loadingDocVerification } = useDocumentVerification(submissionId > 0 ? submissionId : undefined);

  if (!submissionId || submissionId <= 0) {
    return <main style={{ padding: '2rem' }}><div style={{ color: '#b91c1c' }}>Invalid submission ID.</div></main>;
  }

  const statusCode = String(appView?.status || 'P').toUpperCase();
  const sStyle = STATUS_STYLE[statusCode] ?? { bg: '#f3f4f6', color: '#374151' };
  const apiBaseUrl = String(process.env.NEXT_PUBLIC_API_URL || '').replace(/\/$/, '');

  // Build label map from fieldSchema: fieldCode → { label, categoryName }
  const labelMap = new Map<string, { label: string; categoryName: string }>();
  for (const f of appView?.fieldSchema ?? []) {
    labelMap.set(f.fieldCode, { label: f.label, categoryName: f.categoryName });
  }
  const formData = (appView?.formData ?? {}) as Record<string, unknown>;
  const sections = buildApplicationDisplaySections({
    fieldSchema: appView?.fieldSchema ?? [],
    formData,
    documents: docVerification?.documents ?? [],
  });

  const addMoreRaw = (formData as any)?.addMore;
  const addMoreGroups = !addMoreRaw || typeof addMoreRaw !== 'object'
    ? []
    : Object.entries(addMoreRaw)
      .map(([groupId, rows]) => ({
        groupId,
        rows: Array.isArray(rows) ? rows.filter((row) => row && typeof row === 'object') : [],
      }))
      .filter((group) => group.rows.length > 0)
      .map((group) => {
        const columnCodes = Array.from(
          new Set(group.rows.flatMap((row: any) => Object.keys(row || {}))),
        );
        return {
          ...group,
          columns: columnCodes.map((code) => ({
            code,
            label: labelMap.get(code)?.label || code,
          })),
        };
      });

  // Extract repeatable pages from formData
  const repeatablePagesRaw = (formData as any)?.repeatablePages;
  const repeatablePageGroups = !repeatablePagesRaw || typeof repeatablePagesRaw !== 'object'
    ? []
    : Object.entries(repeatablePagesRaw)
      .map(([configId, rows]) => ({
        configId,
        rows: Array.isArray(rows) ? rows.filter((row) => row && typeof row === 'object') : [],
      }))
      .filter((group) => group.rows.length > 0)
      .map((group) => {
        const columnCodes = Array.from(
          new Set(group.rows.flatMap((row: any) => Object.keys(row || {}))),
        );
        return {
          ...group,
          columns: columnCodes.map((code) => ({
            code,
            label: labelMap.get(code)?.label || code,
          })),
        };
      });

  // If schema is empty (no form builder fields), fall back to raw display
  const hasSchema = (appView?.fieldSchema?.length ?? 0) > 0;

  return (
    <>
      <style>{`
        @media print {
          .no-print { display: none !important; }
          body { font-size: 12px; }
          .print-container { padding: 0 !important; }
        }
      `}</style>

      <main className="print-container" style={{ padding: '1.5rem', minHeight: '100vh' }}>

        {/* Header */}
        <div className="no-print mb-2 d-flex justify-content-between align-items-center" style={{ flexWrap: 'wrap', gap: 12, }}>
          <div>
            <button onClick={() => router.back()} style={{ background: 'none', border: 'none', color: '#6b7280', cursor: 'pointer', fontSize: '0.875rem', padding: 0, marginBottom: 6, display: 'flex', alignItems: 'center', gap: 4 }}>
              ← Back
            </button>
            <small className="text-primary">{appView?.serviceName || 'Application Details'}</small>
            <h2 className="text-primary" style={{ fontSize: '1.3rem', fontWeight: 700, }}>
              Application #{submissionId}
            </h2>
          </div>
          <img src={imgPath('/img/line-art.png')} alt="Logo" />
          <div style={{ display: 'none', gap: 10 }}>
            <button
              onClick={() => window.open(`/en/department/fb-dashboard/application/${submissionId}/print`, '_blank')}
              style={{ background: '#fff', color: '#374151', border: '1px solid #d1d5db', borderRadius: 7, padding: '9px 20px', fontWeight: 600, fontSize: '0.875rem', cursor: 'pointer' }}
            >
              🖨️ Print / PDF
            </button>
          </div>
        </div>

        {isLoading ? (
          <div style={{ background: '#fff', borderRadius: 10, padding: '3rem', textAlign: 'center', color: '#9ca3af' }}>Loading…</div>
        ) : (
          <>
            {/* Meta card */}
            <div className="task-status-wrap bg-white" style={{
              border: '1px solid #BBC3C8',
              borderRadius: 16,
              padding: '1.75rem',
              marginBottom: '1.5rem',
              boxShadow: '0 4px 40px 0 rgba(122,30,28,0.15)',
              position: 'relative',
              overflow: 'hidden'
            }}>
              <div className="d-flex justify-content-between align-items-center mb-4">
                <h3>Task Status</h3>
                <div className="d-flex justify-content-between gap-3 align-items-center">
                  <button
                    onClick={() => setShowHistoryModal(true)}
                    className="text-primary me-2"
                    style={{
                      color: '#fff',
                      border: '1px solid var(--primary-color)',
                      borderRadius: 8,
                      backgroundColor: '#FFFFFF',
                      padding: '6px 14px',
                      fontSize: '0.75rem',
                      fontWeight: 600,
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 6,
                    }}
                    onMouseOver={(e) => {
                      e.currentTarget.style.background = 'var(--primary-color)';
                      e.currentTarget.style.color = '#FFFFFF';
                    }}
                    onMouseOut={(e) => {
                      e.currentTarget.style.background = '#FFFFFF';
                      e.currentTarget.style.color = 'var(--primary-color)';
                    }}
                  >
                    View History
                  </button>
                  <span style={{ background: '#BBC3C8', width: 1, height: 24, display: 'inline-block' }}></span>
                  <a href="">
                    <svg width="19" height="17" viewBox="0 0 19 17" fill="none" xmlns="http://www.w3.org/2000/svg">
                      <path d="M5.51925 16.6923C5.02208 16.6923 4.5965 16.5153 4.2425 16.1613C3.8885 15.8073 3.7115 15.3817 3.7115 14.8845V12.6923H1.80775C1.31058 12.6923 0.885 12.5153 0.531 12.1613C0.177 11.8073 0 11.3817 0 10.8845V7C0 6.29167 0.242 5.69792 0.726 5.21875C1.21 4.73958 1.80133 4.5 2.5 4.5H15.923C16.6313 4.5 17.2251 4.73958 17.7043 5.21875C18.1834 5.69792 18.423 6.29167 18.423 7V10.8845C18.423 11.3817 18.246 11.8073 17.892 12.1613C17.538 12.5153 17.1124 12.6923 16.6153 12.6923H14.7115V14.8845C14.7115 15.3817 14.5345 15.8073 14.1805 16.1613C13.8265 16.5153 13.4009 16.6923 12.9038 16.6923H5.51925ZM1.80775 11.1923H3.7115C3.72433 10.7064 3.90583 10.2901 4.256 9.94325C4.60633 9.59642 5.02742 9.423 5.51925 9.423H12.9038C13.3956 9.423 13.8166 9.59642 14.1668 9.94325C14.5171 10.2901 14.6987 10.7064 14.7115 11.1923H16.6153C16.7051 11.1923 16.7788 11.1634 16.8365 11.1058C16.8942 11.0481 16.923 10.9743 16.923 10.8845V7C16.923 6.71667 16.8272 6.47917 16.6355 6.2875C16.4438 6.09583 16.2063 6 15.923 6H2.5C2.21667 6 1.97917 6.09583 1.7875 6.2875C1.59583 6.47917 1.5 6.71667 1.5 7V10.8845C1.5 10.9743 1.52883 11.0481 1.5865 11.1058C1.64417 11.1634 1.71792 11.1923 1.80775 11.1923ZM13.2115 4.5V1.80775C13.2115 1.71792 13.1827 1.64417 13.125 1.5865C13.0673 1.52883 12.9936 1.5 12.9038 1.5H5.51925C5.42942 1.5 5.35567 1.52883 5.298 1.5865C5.24033 1.64417 5.2115 1.71792 5.2115 1.80775V4.5H3.7115V1.80775C3.7115 1.31058 3.8885 0.885 4.2425 0.531C4.5965 0.177 5.02208 0 5.51925 0H12.9038C13.4009 0 13.8265 0.177 14.1805 0.531C14.5345 0.885 14.7115 1.31058 14.7115 1.80775V4.5H13.2115ZM15.0193 8.5C15.3026 8.5 15.5401 8.40417 15.7318 8.2125C15.9234 8.02083 16.0193 7.78333 16.0193 7.5C16.0193 7.21667 15.9234 6.97917 15.7318 6.7875C15.5401 6.59583 15.3026 6.5 15.0193 6.5C14.7359 6.5 14.4984 6.59583 14.3068 6.7875C14.1151 6.97917 14.0193 7.21667 14.0193 7.5C14.0193 7.78333 14.1151 8.02083 14.3068 8.2125C14.4984 8.40417 14.7359 8.5 15.0193 8.5ZM13.2115 14.8845V11.2308C13.2115 11.1409 13.1827 11.0672 13.125 11.0095C13.0673 10.9518 12.9936 10.923 12.9038 10.923H5.51925C5.42942 10.923 5.35567 10.9518 5.298 11.0095C5.24033 11.0672 5.2115 11.1409 5.2115 11.2308V14.8845C5.2115 14.9743 5.24033 15.0481 5.298 15.1058C5.35567 15.1634 5.42942 15.1923 5.51925 15.1923H12.9038C12.9936 15.1923 13.0673 15.1634 13.125 15.1058C13.1827 15.0481 13.2115 14.9743 13.2115 14.8845Z" fill="#E98B17" />
                    </svg>
                  </a>
                  <span style={{ background: '#BBC3C8', width: 1, height: 24, display: 'inline-block' }}></span>
                  <a href="">
                    <svg width="15" height="19" viewBox="0 0 15 19" fill="none" xmlns="http://www.w3.org/2000/svg">
                      <path d="M8.25 11.15V7.5C8.25 7.28717 8.17817 7.109 8.0345 6.9655C7.891 6.82183 7.71283 6.75 7.5 6.75C7.28717 6.75 7.109 6.82183 6.9655 6.9655C6.82183 7.109 6.75 7.28717 6.75 7.5V11.15L5.427 9.8615C5.282 9.723 5.10892 9.65217 4.90775 9.649C4.70642 9.64583 4.52817 9.72183 4.373 9.877C4.22817 10.0218 4.15575 10.1974 4.15575 10.4038C4.15575 10.6103 4.22817 10.7859 4.373 10.9308L6.86725 13.425C7.04808 13.6057 7.259 13.696 7.5 13.696C7.741 13.696 7.95192 13.6057 8.13275 13.425L10.627 10.9308C10.7653 10.7923 10.8387 10.6208 10.847 10.4163C10.8553 10.2118 10.782 10.032 10.627 9.877C10.4885 9.7385 10.317 9.66667 10.1125 9.6615C9.908 9.65633 9.72817 9.723 9.573 9.8615L8.25 11.15ZM1.80775 19C1.30258 19 0.875 18.825 0.525 18.475C0.175 18.125 0 17.6974 0 17.1923V6.45975C0 6.21858 0.0468332 5.98683 0.1405 5.7645C0.234 5.542 0.362833 5.34875 0.527 5.18475L5.18475 0.527C5.34875 0.362834 5.542 0.234 5.7645 0.1405C5.98683 0.0468332 6.21858 0 6.45975 0H13.1923C13.6974 0 14.125 0.175 14.475 0.525C14.825 0.875 15 1.30258 15 1.80775V17.1923C15 17.6974 14.825 18.125 14.475 18.475C14.125 18.825 13.6974 19 13.1923 19H1.80775ZM1.80775 17.5H13.1923C13.2692 17.5 13.3398 17.4679 13.4038 17.4038C13.4679 17.3398 13.5 17.2693 13.5 17.1923V1.80775C13.5 1.73075 13.4679 1.66025 13.4038 1.59625C13.3398 1.53208 13.2692 1.5 13.1923 1.5H6.35L1.5 6.35V17.1923C1.5 17.2693 1.53208 17.3398 1.59625 17.4038C1.66025 17.4679 1.73075 17.5 1.80775 17.5ZM1.80775 17.5H1.5H13.5H1.80775Z" fill="#E98B17" />
                    </svg>
                  </a>
                </div>
              </div>
              <div className="d-flex justify-content-between ts-view">
                <MetaField label="Date" value={appView?.createdDate ? new Date(appView.createdDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '-'} icon="" />
                <MetaField label="Updated" value={appView?.updatedDate ? new Date(appView.updatedDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '-'} icon="" />
                <MetaField label="Status" value={appView?.statusLabel || statusCode || '-'} icon="" />
                <MetaField label="Current Owner" value={timeline.filter((r) => r.actionType !== 'TOTAL').pop()?.forwardedTo || '-'} icon="" />
                <MetaField label="Comment" value={timeline.filter((r) => r.actionType !== 'TOTAL').pop()?.comments || '-'} icon="" />
                {/*
                <MetaField label="Application ID" value={`#${submissionId}`} icon="🆔" />
                <MetaField label="Service" value={appView?.serviceName || appView?.serviceId || '—'} icon="🛠️" />
                <MetaField label="Unit / Company" value={appView?.unitName || '—'} icon="🏢" />
                <MetaField label="Submitted On" value={appView?.createdDate ? new Date(appView.createdDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—'} icon="📅" />
                <MetaField label="Last Updated" value={appView?.updatedDate ? new Date(appView.updatedDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—'} icon="🕒" />
                <div>
                  <div style={{ fontSize: '0.72rem', color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em', fontWeight: 600, marginBottom: 6 }}>Status</div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                    <span style={{
                      background: sStyle.bg,
                      color: sStyle.color,
                      borderRadius: 8,
                      padding: '6px 14px',
                      fontSize: '0.75rem',
                      fontWeight: 800,
                      border: `1px solid ${sStyle.color}44`,
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 8,
                      boxShadow: `0 2px 4px ${sStyle.color}15`
                    }}>
                      <span style={{ width: 8, height: 8, borderRadius: '50%', background: sStyle.color, animation: statusCode === 'P' ? 'pulse 2s infinite' : 'none' }}></span>
                      {appView?.statusLabel || statusCode}
                    </span>
                  </div>
                </div>
                */}
              </div>
            </div>

            {/* Merged Processing Form Accordion */}
            <Accordion title="Department processing form" defaultOpen={true}>
              {/* Application Details Section */}
              <div className="ad-content" style={{ marginBottom: '2.5rem' }}>

                {sections.length === 0 ? (
                  <div style={{ color: '#9ca3af', fontSize: '0.875rem', paddingTop: '1rem' }}>No form data available.</div>
                ) : (
                  <div style={{ marginTop: '1rem' }}>
                    {/* Group sections into pages (preserve order) */}
                    {(() => {
                      const pages = Array.from(
                        sections.reduce((acc, section) => {
                          if (!acc.has(section.title)) acc.set(section.title, []);
                          acc.get(section.title)!.push(section);
                          return acc;
                        }, new Map<string, typeof sections>())
                      );

                      return pages.map(([pageName, pageSections], pageIndex) => {
                        const isLastPage = pageIndex === pages.length - 1;
                        return (
                          <div
                            key={pageName}
                            style={{
                              marginBottom: '3rem',
                              borderBottom: isLastPage ? 'none' : '2px solid #e5e7eb',
                              paddingBottom: isLastPage ? 0 : '2rem'
                            }}
                          >
                            {/* Page title */}
                            <div className="ad-section-title">{toTitleCase(pageName)}</div>

                            {/* Categories inside page */}
                            {pageSections.map((section, categoryIndex) => (
                              <div key={section.key} style={{ marginBottom: 0 }}>
                                {(section as any).subtitle && (
                                  <div className="ad-section-subtitle">{toTitleCase((section as any).subtitle)}</div>
                                )}

                                <div style={{
                                  display: 'grid',
                                  gridTemplateColumns: 'repeat(auto-fill, minmax(400px, 1fr))',
                                  gap: '24px 48px',
                                  paddingBottom: '1.5rem',
                                  marginBottom: categoryIndex < pageSections.length - 1 ? '1.5rem' : 0,
                                  borderBottom: categoryIndex < pageSections.length - 1 ? '1px solid #e5e7eb' : 'none'
                                }}>
                                  {section.fields.map((f, i) => {
                                    const span = f.gridSpan || 4;
                                    const gridColumn = span >= 12 ? '1 / -1' : 'auto';
                                    const isDoc = isDocumentValue(f.value);
                                    const displayValue = valueToString(f.value);

                                    return (
                                      <div key={`${section.key}-${i}`} style={{
                                        gridColumn,
                                        display: 'flex',
                                        flexDirection: 'column',
                                        gap: 8,
                                        height: '100%'
                                      }}>
                                        <label className="ad-input-label">
                                          {f.label}
                                        </label>
                                        {isDoc ? (
                                          <div style={{ fontSize: '0.95rem', color: '#0f172a', fontWeight: 600, minHeight: '1.4rem', lineHeight: 1.6, wordBreak: 'break-word' }}>
                                            {renderValue(f.value, apiBaseUrl)}
                                          </div>
                                        ) : (
                                          <input
                                            type="text"
                                            readOnly
                                            value={displayValue}
                                            className="ad-input"
                                          />
                                        )}
                                      </div>
                                    );
                                  })}
                                </div>
                              </div>
                            ))}
                          </div>
                        );
                      });
                    })()}
                  </div>
                )}

                {addMoreGroups.length > 0 && (
                  <div style={{ marginTop: '2rem' }}>
                    <div style={{ fontSize: '0.95rem', fontWeight: 600, color: '#374151', marginBottom: '1rem' }}>Additional Details Groups</div>
                    <div style={{ marginTop: '1rem' }}>
                      {addMoreGroups.map((group) => (
                        <div key={`addmore-${group.groupId}`} style={{ marginBottom: '1.25rem' }}>
                          <div style={{ fontWeight: 700, fontSize: '0.85rem', color: '#7c2d12', background: '#fff7ed', padding: '7px 14px', borderRadius: '6px 6px 0 0', borderBottom: '2px solid #fdba74' }}>
                            Additional Details Group {group.groupId}
                          </div>
                          <div style={{ background: '#fff', border: '1px solid #e5e7eb', borderTop: 'none', borderRadius: '0 0 6px 6px', padding: '12px 14px', overflowX: 'auto' }}>
                            <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 720 }}>
                              <thead>
                                <tr>
                                  <th style={{ textAlign: 'left', padding: '8px 10px', borderBottom: '1px solid #e5e7eb', fontSize: '0.75rem', color: '#6b7280', textTransform: 'uppercase' }}>Row</th>
                                  {group.columns.map((column) => (
                                    <th key={`${group.groupId}-${column.code}`} style={{ textAlign: 'left', padding: '8px 10px', borderBottom: '1px solid #e5e7eb', fontSize: '0.75rem', color: '#6b7280', textTransform: 'uppercase' }}>
                                      {column.label}
                                    </th>
                                  ))}
                                </tr>
                              </thead>
                              <tbody>
                                {group.rows.map((row: any, index: number) => (
                                  <tr key={`${group.groupId}-row-${index}`} style={{ borderBottom: '1px solid #f3f4f6' }}>
                                    <td style={{ padding: '10px', fontSize: '0.78rem', fontWeight: 700, color: '#111827', verticalAlign: 'top' }}>{index + 1}</td>
                                    {group.columns.map((column) => (
                                      <td key={`${group.groupId}-${index}-${column.code}`} style={{ padding: '10px', fontSize: '0.78rem', color: '#6b7280', verticalAlign: 'top' }}>
                                        {renderValue(row?.[column.code], apiBaseUrl)}
                                      </td>
                                    ))}
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {repeatablePageGroups.length > 0 && (
                  <div style={{ marginTop: '2rem' }}>
                    <div style={{ fontSize: '0.95rem', fontWeight: 600, color: '#374151', marginBottom: '1rem' }}>Repeatable Page Sections</div>
                    <div style={{ marginTop: '1rem' }}>
                      {repeatablePageGroups.map((group) => (
                        <div key={`repeatable-${group.configId}`} style={{ marginBottom: '1.25rem' }}>
                          <div style={{ fontWeight: 700, fontSize: '0.85rem', color: '#155e75', background: '#f0f9ff', padding: '7px 14px', borderRadius: '6px 6px 0 0', borderBottom: '2px solid #0ea5e9' }}>
                            {toTitleCase(String(group.configId))} (Repeatable Section)
                          </div>
                          <div style={{ background: '#fff', border: '1px solid #e5e7eb', borderTop: 'none', borderRadius: '0 0 6px 6px', padding: '12px 14px', overflowX: 'auto' }}>
                            <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 720 }}>
                              <thead>
                                <tr>
                                  <th style={{ textAlign: 'left', padding: '8px 10px', borderBottom: '1px solid #e5e7eb', fontSize: '0.75rem', color: '#6b7280', textTransform: 'uppercase' }}>Row</th>
                                  {group.columns.map((column) => (
                                    <th key={`${group.configId}-${column.code}`} style={{ textAlign: 'left', padding: '8px 10px', borderBottom: '1px solid #e5e7eb', fontSize: '0.75rem', color: '#6b7280', textTransform: 'uppercase' }}>
                                      {column.label}
                                    </th>
                                  ))}
                                </tr>
                              </thead>
                              <tbody>
                                {group.rows.map((row: any, index: number) => (
                                  <tr key={`${group.configId}-row-${index}`} style={{ borderBottom: '1px solid #f3f4f6' }}>
                                    <td style={{ padding: '10px', fontSize: '0.78rem', fontWeight: 700, color: '#111827', verticalAlign: 'top' }}>{index + 1}</td>
                                    {group.columns.map((column) => (
                                      <td key={`${group.configId}-${index}-${column.code}`} style={{ padding: '10px', fontSize: '0.78rem', color: '#6b7280', verticalAlign: 'top' }}>
                                        {renderValue(row?.[column.code], apiBaseUrl)}
                                      </td>
                                    ))}
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {((!hasSchema) || (hasSchema && sections.length === 0)) && Object.keys(formData).length > 0 && (
                  <div style={{ marginTop: '2rem' }}>
                    <div style={{ fontSize: '0.95rem', fontWeight: 600, color: '#374151', marginBottom: '1rem' }}>Form Data (Raw View)</div>
                    <RawFormData formData={formData} />
                  </div>
                )}
              </div>

              {/* Document Verification Section */}
              {docVerification?.enabled !== false && (loadingDocVerification || (docVerification?.documents?.length ?? 0) > 0) && (
                <div style={{ marginBottom: '2.5rem', paddingTop: '2rem', borderTop: '2px solid #e5e7eb' }}>
                  <h3 style={{
                    fontSize: '1rem',
                    fontWeight: 700,
                    color: '#1f2937',
                    marginBottom: '1.5rem'
                  }}>
                    📎 Document Checklist
                  </h3>
                  <FbDocumentVerification
                    data={docVerification}
                    loading={loadingDocVerification}
                    submissionId={submissionId}
                    localVerifications={localDocumentVerifications}
                    onLocalVerificationChange={(fieldCode, status, comments) => {
                      setLocalDocumentVerifications((prev) => ({
                        ...prev,
                        [fieldCode]: { status, comments },
                      }));
                    }}
                  />
                </div>
              )}

              {/* Department Action Section */}
              <div style={{ marginTop: '2rem', paddingTop: '2rem', borderTop: '2px solid #e5e7eb' }}>
                <h3 style={{
                  fontSize: '1rem',
                  fontWeight: 700,
                  color: '#1f2937',
                  marginBottom: '1.5rem'
                }}>
                  Department Action
                </h3>
                {loadingOfficerForm ? (
                  <div style={{ padding: '2rem', textAlign: 'center', color: '#9ca3af', fontSize: '0.875rem' }}>Loading form configuration…</div>
                ) : officerForm ? (() => {
                  const mergedVerifications = {
                    ...(officerForm.applicationData?.documentVerification || {}),
                    ...localDocumentVerifications
                  };
                  const allDocsVerified = !docVerification?.documents || docVerification.documents.every((d: any) => {
                    // For DMS documents (mappingId > 0): check status directly
                    if (d.mappingId && d.mappingId > 0) {
                      return d.status === 'V';
                    }
                    // For form upload documents (mappingId === 0): check in mergedVerifications
                    const verificationKey = d.isRepeatablePage && d.rowIndex !== undefined
                      ? `${d.fieldCode}_${d.rowIndex}`
                      : d.fieldCode;
                    return mergedVerifications[verificationKey]?.status === 'V';
                  });
                  return (
                    <FbOfficerForm
                      data={{
                        ...officerForm,
                        applicationData: {
                          ...(officerForm.applicationData || {}),
                          documentVerification: mergedVerifications,
                        },
                      }}
                      submissionId={submissionId}
                      applicationStatus={statusCode}
                      allDocumentsVerified={allDocsVerified}
                    />
                  );
                })() : (
                  <div style={{ padding: '1rem', color: '#9ca3af', fontSize: '0.875rem' }}>No action form configured.</div>
                )}
              </div>
            </Accordion>

            {/* Transaction History Modal */}
            <TransactionHistoryModal
              isOpen={showHistoryModal}
              onClose={() => setShowHistoryModal(false)}
              timeline={timeline}
              loading={loadingTimeline}
            />
          </>
        )}
      </main>
    </>
  );
}
// Fallback renderer when no form schema available
function RawFormData({ formData }: { formData: Record<string, unknown> }) {
  const displayData = formData.fields && typeof formData.fields === 'object' && !Array.isArray(formData.fields)
    ? { ...formData, ...(formData.fields as object) }
    : formData;

  const entries = Object.entries(displayData).filter(([k]) => k !== 'fields' && k !== '__currentStep');

  if (entries.length === 0) return null;

  return (
    <div style={{ padding: '1rem 0' }}>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '1rem' }}>
        {entries.map(([key, val]) => {
          const isObject = val && typeof val === 'object' && !Array.isArray(val);

          return (
            <div key={key} style={{ padding: '12px', border: '1px solid #f3f4f6', borderRadius: 8, background: '#fff' }}>
              <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#6b7280', textTransform: 'uppercase', marginBottom: 6 }}>
                {key.replace(/_/g, ' ')}
              </div>
              <div style={{ fontSize: '0.875rem', color: '#111827' }}>
                {isObject ? (
                  /* Simple representation for objects/files */
                  (val as any).originalName || (val as any).fileName || 'File/Object'
                ) : (
                  typeof val === 'boolean' ? (val ? 'Yes' : 'No') : String(val ?? '—')
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
