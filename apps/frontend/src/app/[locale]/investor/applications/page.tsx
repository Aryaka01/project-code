'use client';

import { useState, useEffect, useRef } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { DataTable } from 'primereact/datatable';
import { Column } from 'primereact/column';
import { Button } from 'primereact/button';
import { Skeleton } from 'primereact/skeleton';
import { InputText } from 'primereact/inputtext';
import { Dropdown } from 'primereact/dropdown';
import { IconField } from 'primereact/iconfield';
import { InputIcon } from 'primereact/inputicon';
import { Toast } from 'primereact/toast';
import { Dialog } from 'primereact/dialog';
import apiClient from '@/lib/api-client';

type AppointmentData = {
  id: number;
  appointmentDate: string;
  startTime: string;
  endTime: string;
  venue: string | null;
  remarks: string | null;
  status: string;
  popupMessage: string | null;
};

type SubmissionRow = {
  submissionId: string;
  serviceCode: string;
  serviceName: string;
  formId: number | null;
  status: string;
  statusLabel: string;
  submittedOn: string;
  pendingPayment?: boolean;
  appointmentData?: AppointmentData | null;
};

// Statuses where applicant can edit & resubmit
const EDITABLE_STATUSES = new Set(['I', 'DP', 'H']);

const STATUS_OPTIONS = [
  { label: 'All Status', value: 'ALL' },
  { label: 'Pending', value: 'P' },
  { label: 'Processing', value: 'F' },
  { label: 'Approved', value: 'A' },
  { label: 'Rejected', value: 'R' },
];

const STATUS_MAP: Record<string, { label: string; bg: string; color: string }> = {
  A: { label: 'Approved', bg: '#dcfce7', color: '#15803d' },
  R: { label: 'Rejected', bg: '#fee2e2', color: '#b91c1c' },
  P: { label: 'Pending', bg: '#fef9c3', color: '#a16207' },
  F: { label: 'Processing', bg: '#dbeafe', color: '#1d4ed8' },
  H: { label: 'Reverted', bg: '#fed7aa', color: '#92400e' },
};

const APPT_STATUS_CONFIG: Record<string, { label: string; bg: string; color: string; icon: string }> = {
  BOOKED: { label: 'Scheduled', bg: '#dbeafe', color: '#1d4ed8', icon: 'pi pi-calendar' },
  ACCEPTED: { label: 'Accepted', bg: '#dcfce7', color: '#15803d', icon: 'pi pi-check-circle' },
  RESCHEDULE_REQUESTED: { label: 'Reschedule Requested', bg: '#fef9c3', color: '#a16207', icon: 'pi pi-sync' },
};

export default function TrackApplicationsPage() {
  const router = useRouter();
  const params = useParams();
  const searchParams = useSearchParams();
  const toast = useRef<Toast>(null);

  const [submissions, setSubmissions] = useState<SubmissionRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [globalFilter, setGlobalFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  // Appointment popup state
  const [popupVisible, setPopupVisible] = useState(false);
  const [popupData, setPopupData] = useState<AppointmentData | null>(null);
  const [popupSubmissionId, setPopupSubmissionId] = useState('');
  const [rescheduleMode, setRescheduleMode] = useState(false);
  const [rescheduleReason, setRescheduleReason] = useState('');
  const [actionLoading, setActionLoading] = useState(false);

  const fetchSubmissions = () => {
    apiClient
      .get('/investor/services/submissions')
      .then((res) => setSubmissions(Array.isArray(res.data) ? res.data : (res.data?.data ?? [])))
      .catch(() => setSubmissions([]))
      .finally(() => setLoading(false));
  };

  useEffect(() => { fetchSubmissions(); }, []);

  useEffect(() => {
    if (searchParams?.get('submitted') !== '1') return;
    toast.current?.show({
      severity: 'success',
      summary: 'Submitted',
      detail: 'Application submitted successfully.',
    });
    router.replace(`/${params?.locale ?? 'en'}/investor/applications`);
  }, [params, router, searchParams]);

  const filteredData = submissions.filter((row) => {
    const normalizedStatus = String(row.status || '').trim().toUpperCase();
    const normalizedLabel = String(row.statusLabel || '').trim().toUpperCase();
    const selectedStatus = String(statusFilter || '').trim().toUpperCase();
    const matchesStatus = !selectedStatus || selectedStatus === 'ALL' || normalizedStatus === selectedStatus || normalizedLabel === selectedStatus;
    const q = globalFilter.toLowerCase();
    const matchesSearch =
      !q ||
      row.submissionId?.toLowerCase().includes(q) ||
      row.serviceCode?.toLowerCase().includes(q) ||
      row.serviceName?.toLowerCase().includes(q);
    return matchesStatus && matchesSearch;
  });

  // Appointment popup handlers
  const openAppointmentPopup = (row: SubmissionRow) => {
    setPopupData(row.appointmentData || null);
    setPopupSubmissionId(row.submissionId);
    setRescheduleMode(false);
    setRescheduleReason('');
    setPopupVisible(true);
  };

  const handleAccept = async () => {
    if (!popupData) return;
    setActionLoading(true);
    try {
      await apiClient.post('/appointment/accept', { appointmentId: popupData.id });
      toast.current?.show({ severity: 'success', summary: 'Accepted', detail: 'Appointment accepted successfully.' });
      setPopupVisible(false);
      fetchSubmissions();
    } catch (err: any) {
      toast.current?.show({ severity: 'error', summary: 'Error', detail: err.response?.data?.message || 'Failed to accept' });
    } finally {
      setActionLoading(false);
    }
  };

  const handleRequestReschedule = async () => {
    if (!popupData) return;
    setActionLoading(true);
    try {
      await apiClient.post('/appointment/request-reschedule', {
        appointmentId: popupData.id,
        reason: rescheduleReason || undefined,
      });
      toast.current?.show({ severity: 'success', summary: 'Requested', detail: 'Reschedule request sent to the department.' });
      setPopupVisible(false);
      fetchSubmissions();
    } catch (err: any) {
      toast.current?.show({ severity: 'error', summary: 'Error', detail: err.response?.data?.message || 'Failed to request reschedule' });
    } finally {
      setActionLoading(false);
    }
  };

  const statusBodyTemplate = (rowData: SubmissionRow) => {
    const cfg = STATUS_MAP[rowData.status] ?? { bg: '#f3f4f6', color: '#374151' };
    const label = STATUS_MAP[rowData.status]?.label || rowData.statusLabel || rowData.status || 'Unknown';
    const isEditable = EDITABLE_STATUSES.has(rowData.status);

    const badge = (
      <span style={{
        display: 'inline-block',
        padding: '3px 12px',
        borderRadius: '999px',
        fontSize: '0.78rem',
        fontWeight: 600,
        letterSpacing: '0.02em',
        backgroundColor: cfg.bg,
        color: cfg.color,
        border: `1px solid ${cfg.color}33`,
        cursor: isEditable ? 'pointer' : 'default',
        textDecoration: isEditable ? 'none' : 'none',
      }}>
        {label}
        {isEditable && <span style={{ marginLeft: 4, fontSize: '0.7rem' }}>✏️</span>}
      </span>
    );

    if (isEditable) {
      const editUrl = rowData.formId
        ? `/${params?.locale ?? 'en'}/investor/services/${rowData.serviceCode}/apply/${rowData.formId}?submissionId=${rowData.submissionId}&mode=edit`
        : `/${params?.locale ?? 'en'}/investor/applications/${rowData.submissionId}?edit=true`;
      return (
        <div>
          <span onClick={() => router.push(editUrl)} title="Click to edit & resubmit">
            {badge}
          </span>
        </div>
      );
    }
    return <div>{badge}</div>;
  };

  const dateBodyTemplate = (rowData: SubmissionRow) => {
    if (!rowData.submittedOn) return <span style={{ color: '#9ca3af' }}>—</span>;
    return new Date(rowData.submittedOn).toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  };

  const actionBodyTemplate = (rowData: SubmissionRow) => (
    <div style={{ display: 'flex', gap: '4px', justifyContent: 'center', alignItems: 'center' }}>
      <Button
        icon="pi pi-eye"
        rounded
        text
        severity="info"
        tooltip="View Application"
        tooltipOptions={{ position: 'top' }}
        onClick={() =>
          router.push(`/${params?.locale ?? 'en'}/investor/applications/${rowData.submissionId}`)
        }
      />
      {rowData.appointmentData && (
        <Button
          icon="pi pi-calendar"
          rounded
          text
          severity="help"
          tooltip="View Appointment"
          tooltipOptions={{ position: 'top' }}
          onClick={() => openAppointmentPopup(rowData)}
          style={{ position: 'relative' }}
        />
      )}
      {rowData.pendingPayment && (
        <Button
          icon="pi pi-wallet"
          rounded
          text
          severity="warning"
          tooltip="Pay Fee"
          tooltipOptions={{ position: 'top' }}
          onClick={() =>
            router.push(`/${params?.locale ?? 'en'}/investor/payment/${rowData.submissionId}`)
          }
        />
      )}
      {!rowData.pendingPayment && rowData.status !== 'I' && (
        <Button
          icon="pi pi-receipt"
          rounded
          text
          severity="secondary"
          tooltip="Payment Receipt"
          tooltipOptions={{ position: 'top' }}
          onClick={() =>
            window.open(`/${params?.locale ?? 'en'}/investor/payment/${rowData.submissionId}/receipt`, '_blank')
          }
        />
      )}
      {rowData.status === 'A' && (String(rowData.serviceCode) === '968.0' || String(rowData.serviceCode) === '968') && (
        <Button
          icon="pi pi-download"
          rounded
          text
          severity="success"
          tooltip="Download Certificate"
          tooltipOptions={{ position: 'top' }}
          onClick={async () => {
            try {
              const res = await apiClient.get(`/investor/services/submissions/${rowData.submissionId}`);
              const submission = res.data || {};
              const rawData = submission.formData || submission.fieldValue || submission.field_value || {};
              const data = rawData.fields ? { ...rawData, ...rawData.fields } : rawData;
              const fieldValue = String(data['UK-FCL-03017_0'] || '');
              const certPage = fieldValue === '111' ? 'certificate_2' : 'certificate_1';
              window.open(`/${params?.locale ?? 'en'}/investor/${certPage}?submissionId=${rowData.submissionId}`, '_blank');
            } catch {
              window.open(`/${params?.locale ?? 'en'}/investor/certificate_1?submissionId=${rowData.submissionId}`, '_blank');
            }
          }}
        />
      )}
      {rowData.status === 'A' && (String(rowData.serviceCode) === '12235.0' || String(rowData.serviceCode) === '12235') && (
        <Button
          icon="pi pi-download"
          rounded
          text
          severity="success"
          tooltip="Download Document"
          tooltipOptions={{ position: 'top' }}
          onClick={() => {
            // TODO: Configure redirect destination for service 12235.0
            console.log('Download for service 12235.0, submission:', rowData.submissionId);
          }}
        />
      )}
    </div>
  );

  // Format date nicely
  const formatDate = (dateStr: string) => {
    try {
      return new Date(dateStr + 'T00:00:00').toLocaleDateString('en-IN', { day: '2-digit', month: 'long', year: 'numeric' });
    } catch { return dateStr; }
  };

  return (
    <div style={{ padding: '1.5rem' }}>
      <Toast ref={toast} />

      {/* Appointment Popup Dialog */}
      <Dialog
        header={
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <i className="pi pi-calendar" style={{ fontSize: '1.2rem', color: '#2563eb' }} />
            <span>Appointment Details</span>
          </div>
        }
        visible={popupVisible}
        onHide={() => setPopupVisible(false)}
        style={{ width: '480px', maxWidth: '95vw' }}
        modal
        draggable={false}
        resizable={false}
      >
        {popupData && (
          <div style={{ padding: '1rem 0.5rem' }}>
            {/* Appointment Info Card */}
            <div style={{
              background: '#fdfdfd', border: '1px solid #d1d5db', borderRadius: 8,
              padding: '1.5rem', marginBottom: '1.5rem', boxShadow: '0 2px 4px rgba(0,0,0,0.02)'
            }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #e5e7eb', paddingBottom: '0.75rem' }}>
                  <span style={{ fontSize: '0.9rem', color: '#6b7280', fontWeight: 500 }}>Status</span>
                  <span style={{
                    padding: '6px 14px',
                    borderRadius: 6,
                    fontSize: '0.8rem',
                    fontWeight: 700,
                    textTransform: 'uppercase',
                    background: APPT_STATUS_CONFIG[popupData.status]?.bg || '#f3f4f6',
                    color: APPT_STATUS_CONFIG[popupData.status]?.color || '#374151',
                    border: `1px solid ${APPT_STATUS_CONFIG[popupData.status]?.color || '#9ca3af'}40`,
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px'
                  }}>
                    {APPT_STATUS_CONFIG[popupData.status]?.label || popupData.status}
                  </span>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                  <div>
                    <div style={{ fontSize: '0.85rem', color: '#6b7280', marginBottom: '4px' }}>Date</div>
                    <div style={{ fontSize: '1.05rem', fontWeight: 700, color: '#7f1d1d' }}>{formatDate(popupData.appointmentDate)}</div>
                  </div>
                  <div>
                    <div style={{ fontSize: '0.85rem', color: '#6b7280', marginBottom: '4px' }}>Time</div>
                    <div style={{ fontSize: '1.05rem', fontWeight: 700, color: '#7f1d1d' }}>{popupData.startTime} – {popupData.endTime}</div>
                  </div>
                </div>

                {popupData.venue && (
                  <div style={{ paddingTop: '1.25rem', marginTop: '0.75rem', borderTop: '1px solid #e5e7eb' }}>
                    <div style={{ fontSize: '0.85rem', color: '#6b7280', marginBottom: '4px' }}>Venue</div>
                    <div style={{ fontSize: '1rem', fontWeight: 600, color: '#1f2937', lineHeight: 1.4 }}>{popupData.venue}</div>
                  </div>
                )}
              </div>
            </div>

            {/* Popup Message */}
            {popupData.popupMessage && (
              <div style={{
                background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 6,
                padding: '1rem', marginBottom: '1.5rem', fontSize: '0.9rem',
                color: '#991b1b', display: 'flex', gap: 10, alignItems: 'flex-start',
              }}>
                <i className="pi pi-info-circle" style={{ marginTop: 2, flexShrink: 0, fontSize: '1.1rem' }} />
                <span style={{ lineHeight: 1.4 }}>{popupData.popupMessage}</span>
              </div>
            )}

            {/* Reschedule Reason Input (conditionally shown) */}
            {rescheduleMode && (
              <div style={{ marginBottom: '1.5rem', background: '#f9fafb', padding: '1rem', borderRadius: 8, border: '1px solid #e5e7eb' }}>
                <label style={{ fontSize: '0.9rem', fontWeight: 600, color: '#374151', marginBottom: 8, display: 'block' }}>
                  Reason for Reschedule <span style={{ color: '#ef4444' }}>*</span>
                </label>
                <textarea
                  value={rescheduleReason}
                  onChange={(e) => setRescheduleReason(e.target.value)}
                  placeholder="e.g., I am unable to attend on this date due to..."
                  rows={3}
                  style={{
                    width: '100%', padding: '10px 12px', border: '1px solid #d1d5db',
                    borderRadius: 6, fontSize: '0.9rem', outline: 'none', resize: 'vertical',
                    fontFamily: 'inherit'
                  }}
                />
              </div>
            )}

            {/* Action Buttons */}
            <div style={{ display: 'flex', gap: 12, justifyContent: 'flex-end', paddingTop: '1.5rem', paddingBottom: '0.5rem', borderTop: '1px solid #e5e7eb', marginTop: '1rem' }}>
              {popupData.status === 'RESCHEDULE_REQUESTED' ? (
                <div style={{
                  fontSize: '0.9rem', color: '#a16207', fontWeight: 600,
                  display: 'flex', alignItems: 'center', gap: 8, width: '100%',
                  background: '#fef9c3', padding: '0.75rem 1rem', borderRadius: 6, border: '1px solid #fde047'
                }}>
                  <i className="pi pi-clock" style={{ fontSize: '1.1rem' }} />
                  Reschedule request has been sent. Waiting for department.
                </div>
              ) : popupData.status === 'ACCEPTED' ? (
                <div style={{
                  fontSize: '0.9rem', color: '#15803d', fontWeight: 600,
                  display: 'flex', alignItems: 'center', gap: 8, width: '100%',
                  background: '#dcfce7', padding: '0.75rem 1rem', borderRadius: 6, border: '1px solid #bbf7d0'
                }}>
                  <i className="pi pi-check-circle" style={{ fontSize: '1.1rem' }} />
                  You have accepted this appointment.
                </div>
              ) : (
                <>
                  {!rescheduleMode ? (
                    <>
                      <Button
                        label="Request Reschedule"
                        icon="pi pi-refresh"
                        style={{ color: '#4b5563', borderColor: '#d1d5db', background: '#fff' }}
                        onClick={() => setRescheduleMode(true)}
                      />
                      <Button
                        label="Accept Appointment"
                        icon="pi pi-check"
                        style={{ background: '#7f1d1d', borderColor: '#7f1d1d', color: '#fff' }}
                        loading={actionLoading}
                        onClick={handleAccept}
                      />
                    </>
                  ) : (
                    <>
                      <Button
                        label="Cancel"
                        icon="pi pi-times"
                        className="p-button-text"
                        style={{ color: '#6b7280' }}
                        onClick={() => { setRescheduleMode(false); setRescheduleReason(''); }}
                      />
                      <Button
                        label="Submit Request"
                        icon="pi pi-send"
                        style={{ background: '#7f1d1d', borderColor: '#7f1d1d', color: '#fff' }}
                        loading={actionLoading}
                        onClick={handleRequestReschedule}
                      />
                    </>
                  )}
                </>
              )}
            </div>
          </div>
        )}
      </Dialog>

      {/* Page Header */}
      <div className="mb-4">
        <h2 className="page-title">My Applications</h2>
        <p className="page-subtitle">Track the status of your submitted departmental service applications.</p>
      </div>

      {/* Card wrapper */}
      <div className="bg-white rounded-4 data-table-wrap" style={{
        border: '1px solid #e5e7eb',
        boxShadow: '0 1px 4px rgba(0,0,0,0.06)',
        overflow: 'hidden',
      }}>

        {/* Toolbar */}
        <div className="d-flex justify-content-between align-items-center p-4" style={{
          flexWrap: 'wrap',
          gap: '50px',
          borderBottom: '1px solid #e5e7eb',
          background: '#f9fafb',
        }}>
          <div className="d-flex justify-content-between flex-grow-1" style={{ gap: '12px', alignItems: 'center' }}>
            <div className="d-flex">
              <IconField iconPosition="left">
                <InputIcon className="pi pi-search" />
                <InputText
                  value={globalFilter}
                  onChange={(e) => setGlobalFilter(e.target.value)}
                  placeholder="Search App ID, Service..."
                  className=""
                />
              </IconField>

              <Dropdown
                value={statusFilter}
                options={STATUS_OPTIONS}
                onChange={(e) => setStatusFilter(e.value)}
                placeholder="Filter by Status"
                style={{ maxWidth: '300px' }}
              />

              {(globalFilter || statusFilter) && (
                <Button
                  label="Clear"
                  icon="pi pi-times"
                  outlined
                  severity="secondary"
                  size="small"
                  onClick={() => { setGlobalFilter(''); setStatusFilter(''); }}
                />
              )}
            </div>

            <span className="p-badge p-badge-secondary">
              {filteredData.length} record{filteredData.length !== 1 ? 's' : ''}
            </span>
          </div>
        </div>

        {/* Table */}
        {loading ? (
          <div style={{ padding: '16px' }}>
            {[...Array(6)].map((_, i) => (
              <Skeleton key={i} height="2.2rem" className="mb-2" />
            ))}
          </div>
        ) : (
          <DataTable
            value={filteredData}
            emptyMessage="No applications found."
            stripedRows
            paginator
            rows={10}
            rowsPerPageOptions={[5, 10, 25, 50]}
            sortMode="multiple"
            removableSort
            paginatorTemplate="FirstPageLink PrevPageLink PageLinks NextPageLink LastPageLink CurrentPageReport RowsPerPageDropdown"
            currentPageReportTemplate="Showing {first}–{last} of {totalRecords}"
            pt={{
              thead: { style: { background: '#f3f4f6' } },
              bodyRow: { style: { borderBottom: '1px solid #f3f4f6' } },
            }}
          >
            <Column field="submissionId" header="App ID" sortable style={{ width: '100px', fontWeight: 600 }} />
            <Column field="serviceCode" header="Service Code" sortable style={{ width: '130px' }} />
            <Column field="serviceName" header="Service Name" sortable />
            <Column field="submittedOn" header="Submitted On" body={dateBodyTemplate} sortable style={{ width: '145px' }} />
            <Column field="status" header="Status" body={statusBodyTemplate} sortable style={{ width: '125px' }} />
            <Column header="Actions" body={actionBodyTemplate} style={{ width: '140px' }} />
          </DataTable>
        )}
      </div>
    </div>
  );
}
