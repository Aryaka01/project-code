'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import apiClient from '@/lib/api-client';
import type { AppointmentConfig, ExistingAppointment, OfficerFormCategory, OfficerFormField } from '@/hooks/department/fb/useFbInbox';

function format12Hour(time24: string) {
  if (!time24) return '';
  const parts = time24.split(':');
  if (parts.length < 2) return time24;
  let hours = parseInt(parts[0], 10);
  const m = parts[1];
  const ampm = hours >= 12 ? 'PM' : 'AM';
  hours = hours % 12;
  hours = hours ? hours : 12; 
  return `${hours.toString().padStart(2, '0')}:${m} ${ampm}`;
}

type SlotInfo = {
  startTime: string;
  endTime: string;
  booked: number;
  capacity: number;
  available: number;
};

export default function AppointmentSlotPicker({
  config,
  serviceId,
  processCode,
  submissionId,
  existingAppointment,
  categories,
  applicationData,
  onBooked,
  onAppointmentCompleted,
}: {
  config: AppointmentConfig;
  serviceId: string;
  processCode?: string | null;
  submissionId: number;
  existingAppointment?: ExistingAppointment | null;
  categories: OfficerFormCategory[];
  applicationData?: any;
  onBooked?: (appointment: any) => void;
  onAppointmentCompleted?: (appointment: any) => void;
}) {
  const [selectedDate, setSelectedDate] = useState<string>(
    existingAppointment?.appointmentDate || ''
  );
  const [slots, setSlots] = useState<SlotInfo[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [selectedSlot, setSelectedSlot] = useState<string>(
    existingAppointment?.startTime || ''
  );
  const [fieldValues, setFieldValues] = useState<Record<string, string>>({});
  const [booking, setBooking] = useState(false);
  const [completing, setCompleting] = useState(false);
  const [bookingResult, setBookingResult] = useState<string | null>(null);
  const [bookingError, setBookingError] = useState<string | null>(null);
  const [currentAppointment, setCurrentAppointment] = useState(existingAppointment);

  // Resolve which form fields to show from config.appointmentFields
  const appointmentFields: OfficerFormField[] = useMemo(() => {
    const selectedCodes = config.appointmentFields || [];
    if (selectedCodes.length === 0) return [];
    const allFields: OfficerFormField[] = [];
    for (const cat of categories) {
      for (const f of cat.fields) {
        if (selectedCodes.includes(f.fieldCode)) {
          allFields.push(f);
        }
      }
    }
    return allFields;
  }, [config.appointmentFields, categories]);

  // Initialize field values from applicationData (pre-fill if values exist)
  useEffect(() => {
    const init: Record<string, string> = {};
    for (const f of appointmentFields) {
      init[f.fieldCode] = applicationData?.[f.fieldCode] || '';
    }
    setFieldValues(init);
  }, [appointmentFields, applicationData]);

  const fetchSlots = useCallback(async (date: string) => {
    if (!date) return;
    setLoadingSlots(true);
    try {
      const configB64 = btoa(JSON.stringify(config));
      const res = await apiClient.get('/appointment/slots', {
        params: { serviceId, processCode: processCode || '', date, config: configB64 },
      });
      setSlots(res.data || []);
    } catch (err) {
      console.error('Failed to fetch slots:', err);
      setSlots([]);
    } finally {
      setLoadingSlots(false);
    }
  }, [config, serviceId, processCode]);

  useEffect(() => {
    if (selectedDate) fetchSlots(selectedDate);
  }, [selectedDate, fetchSlots]);

  const isWorkingDay = (dateStr: string) => {
    const d = new Date(dateStr + 'T00:00:00');
    const isoDay = d.getDay() === 0 ? 7 : d.getDay();
    return config.workingDays.includes(isoDay);
  };

  const today = new Date().toISOString().split('T')[0];

  const getSlotStyle = (slot: SlotInfo): React.CSSProperties => {
    const isSelected = selectedSlot === slot.startTime;
    const pct = slot.available / slot.capacity;

    if (slot.available === 0)
      return {
        background: '#fee2e2', color: '#991b1b', border: '2px solid #fca5a5',
        cursor: 'not-allowed', opacity: 0.6,
      };
    if (isSelected)
      return {
        background: 'linear-gradient(135deg, #2563eb, #1d4ed8)', color: '#fff',
        border: '2px solid #1e40af', boxShadow: '0 4px 12px rgba(37,99,235,0.35)',
        transform: 'scale(1.04)',
      };
    if (pct <= 0.34)
      return {
        background: '#fef9c3', color: '#854d0e', border: '2px solid #fde047',
        cursor: 'pointer',
      };
    return {
      background: '#dcfce7', color: '#166534', border: '2px solid #86efac',
      cursor: 'pointer',
    };
  };

  const canBook = selectedDate && selectedSlot && !booking;

  const handleBookAppointment = async () => {
    if (!canBook) return;
    const slotInfo = slots.find((s) => s.startTime === selectedSlot);
    setBooking(true);
    setBookingError(null);
    setBookingResult(null);

    try {
      // Try to find the venue field specifically
      const venueField = appointmentFields.find(f => 
        f.label.toLowerCase().includes('venue') || 
        f.label.toLowerCase().includes('location') ||
        f.inputType === 'select' || 
        f.inputType === 'dropdown'
      );

      const getFieldLabel = (fieldCode: string, val: string) => {
        const field = appointmentFields.find(f => f.fieldCode === fieldCode);
        if (field && (field.inputType === 'select' || field.inputType === 'dropdown' || field.inputType === 'radio')) {
          const opt = field.options?.find(o => o.value === val);
          if (opt) return opt.label;
        }
        return val;
      };

      let venueStr = '';
      if (venueField && fieldValues[venueField.fieldCode]) {
        venueStr = getFieldLabel(venueField.fieldCode, fieldValues[venueField.fieldCode]);
      } else if (fieldValues['venue']) {
        venueStr = getFieldLabel('venue', fieldValues['venue']);
      } else {
        const resolvedValues = Object.keys(fieldValues).map(k => getFieldLabel(k, fieldValues[k])).filter(Boolean);
        venueStr = resolvedValues.join(', ');
      }

      const res = await apiClient.post('/appointment/book', {
        submissionId,
        serviceId,
        processCode: processCode || '',
        appointmentDate: selectedDate,
        startTime: selectedSlot,
        endTime: slotInfo?.endTime || '',
        venue: venueStr,
        remarks: JSON.stringify(fieldValues),
        maxPerSlot: config.maxPerSlot || 5,
      });

      setBookingResult('Appointment scheduled successfully!');
      alert('Appointment scheduled successfully!');
      setCurrentAppointment({
        id: res.data?.appointment?.id || 0,
        appointmentDate: selectedDate,
        startTime: selectedSlot,
        endTime: slotInfo?.endTime || '',
        venue: venueStr,
        remarks: JSON.stringify(fieldValues),
        status: 'BOOKED',
      });

      if (onBooked) onBooked(res.data?.appointment);
      fetchSlots(selectedDate);
    } catch (err: any) {
      setBookingError(err.response?.data?.message || 'Failed to book appointment');
    } finally {
      setBooking(false);
    }
  };

  const handleCompleteAppointment = async () => {
    if (!currentAppointment) return;
    setCompleting(true);
    setBookingError(null);
    setBookingResult(null);
    try {
      const res = await apiClient.post('/appointment/complete', {
        appointmentId: currentAppointment.id,
      });
      setBookingResult('Appointment marked as completed!');
      setCurrentAppointment((prev: any) => ({ ...prev, status: 'COMPLETED' }));
      if (onAppointmentCompleted) onAppointmentCompleted(res.data?.appointment);
    } catch (err: any) {
      setBookingError(err.response?.data?.message || 'Failed to complete appointment');
    } finally {
      setCompleting(false);
    }
  };

  const handleFieldChange = (fieldCode: string, value: string) => {
    setFieldValues((prev) => ({ ...prev, [fieldCode]: value }));
  };

  // Render a single form field dynamically
  const renderAppointmentField = (field: OfficerFormField) => {
    const value = fieldValues[field.fieldCode] || '';
    const inputStyle: React.CSSProperties = {
      width: '100%', padding: '9px 12px', border: '1px solid #d1d5db',
      borderRadius: 8, fontSize: '0.875rem', outline: 'none',
    };

    return (
      <div key={field.fieldCode} style={{ marginBottom: '0.75rem' }}>
        <label style={{
          fontSize: '0.85rem', fontWeight: 600, color: '#374151',
          marginBottom: 6, display: 'block',
        }}>
          {field.label}
          {field.isRequired && <span style={{ color: '#ef4444' }}> *</span>}
        </label>

        {field.inputType === 'select' || field.inputType === 'dropdown' ? (
          <select
            name={field.fieldCode}
            value={value}
            onChange={(e) => handleFieldChange(field.fieldCode, e.target.value)}
            style={{ ...inputStyle, background: '#fff' }}
          >
            <option value="">-- Select --</option>
            {(field.options || []).map((opt, i) => (
              <option key={i} value={opt.value}>{opt.label}</option>
            ))}
          </select>
        ) : field.inputType === 'textarea' ? (
          <textarea
            name={field.fieldCode}
            value={value}
            onChange={(e) => handleFieldChange(field.fieldCode, e.target.value)}
            placeholder={field.placeholder || ''}
            rows={2}
            style={{ ...inputStyle, resize: 'vertical' }}
          />
        ) : field.inputType === 'radio' ? (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
            {(field.options || []).map((opt, i) => (
              <label key={i} style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: '0.85rem', cursor: 'pointer' }}>
                <input
                  type="radio"
                  name={field.fieldCode}
                  value={opt.value}
                  checked={value === opt.value}
                  onChange={(e) => handleFieldChange(field.fieldCode, e.target.value)}
                />
                {opt.label}
              </label>
            ))}
          </div>
        ) : field.inputType === 'date' ? (
          <input
            type="date"
            name={field.fieldCode}
            value={value}
            onChange={(e) => handleFieldChange(field.fieldCode, e.target.value)}
            style={inputStyle}
          />
        ) : field.inputType === 'file' ? (
          <div>
            {value && typeof value === 'string' && value.startsWith('uploads') && (
              <div style={{ marginBottom: 6, fontSize: '0.8rem' }}>
                <a href={`${process.env.NEXT_PUBLIC_API_BASE_URL?.replace('/api', '') || 'http://localhost:4002'}/${value}`} target="_blank" rel="noreferrer" style={{ color: '#2563eb', textDecoration: 'underline' }}>
                  View Current File
                </a>
              </div>
            )}
            <input
              type="file"
              name={field.fieldCode}
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                try {
                  const fd = new FormData();
                  fd.append('file', file);
                  fd.append('submissionId', String(submissionId));
                  const res = await apiClient.post('/fb-dashboard/upload-supportive-doc', fd, {
                    headers: { 'Content-Type': 'multipart/form-data' },
                  });
                  if (res.data?.success && res.data?.filename) {
                    handleFieldChange(field.fieldCode, `uploads/supportiveDocuments/${res.data.filename}`);
                  }
                } catch (err) {
                  console.error('File upload failed', err);
                  alert('File upload failed. Please try again.');
                }
              }}
              style={{ ...inputStyle, padding: '6px 12px' }}
            />
          </div>
        ) : (
          <input
            type="text"
            name={field.fieldCode}
            value={value}
            onChange={(e) => handleFieldChange(field.fieldCode, e.target.value)}
            placeholder={field.placeholder || ''}
            style={inputStyle}
          />
        )}

        {field.helpText && (
          <div style={{ fontSize: '0.72rem', color: '#9ca3af', marginTop: 3 }}>{field.helpText}</div>
        )}
      </div>
    );
  };

  return (
    <div style={{
      background: '#fff', border: '1px solid #e5e7eb', borderRadius: 12,
      padding: '1.25rem', marginBottom: '1.5rem',
    }}>
      <div style={{
        fontSize: '0.95rem', fontWeight: 700, color: '#1f2937',
        marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: 8,
      }}>
        <span style={{ fontSize: '1.1rem' }}>📅</span>
        Schedule Appointment
      </div>

      {/* Current Appointment Info */}
      {currentAppointment && (
        <div style={{
          background: currentAppointment.status === 'COMPLETED' ? '#f0fdf4' : currentAppointment.status === 'RESCHEDULE_REQUESTED' ? '#fef3c7' : '#eff6ff',
          border: `1px solid ${currentAppointment.status === 'COMPLETED' ? '#86efac' : currentAppointment.status === 'RESCHEDULE_REQUESTED' ? '#fde68a' : '#bfdbfe'}`,
          borderRadius: 8,
          padding: '0.75rem 1rem', marginBottom: '1rem', fontSize: '0.85rem',
          color: currentAppointment.status === 'COMPLETED' ? '#166534' : currentAppointment.status === 'RESCHEDULE_REQUESTED' ? '#92400e' : '#1e40af',
        }}>
          {currentAppointment.status === 'RESCHEDULE_REQUESTED' && (
            <div style={{ fontWeight: 700, marginBottom: 6, display: 'flex', alignItems: 'center', gap: 6 }}>
              ⚠️ Applicant has requested a reschedule
            </div>
          )}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div>
              <strong>Current Appointment:</strong>{' '}
              {currentAppointment.appointmentDate} at {format12Hour(currentAppointment.startTime)}–{format12Hour(currentAppointment.endTime)}
              {currentAppointment.venue && <> | {currentAppointment.venue}</>}
              <span style={{ display: 'inline-block', marginLeft: 8, padding: '1px 8px', borderRadius: 999, fontSize: '0.72rem', fontWeight: 700,
                background: currentAppointment.status === 'COMPLETED' ? '#dcfce7' : currentAppointment.status === 'RESCHEDULE_REQUESTED' ? '#fde68a' : currentAppointment.status === 'ACCEPTED' ? '#dcfce7' : '#dbeafe',
                color: currentAppointment.status === 'COMPLETED' ? '#15803d' : currentAppointment.status === 'RESCHEDULE_REQUESTED' ? '#92400e' : currentAppointment.status === 'ACCEPTED' ? '#15803d' : '#1d4ed8',
              }}>
                {currentAppointment.status === 'COMPLETED' ? '✓ Completed' : currentAppointment.status === 'RESCHEDULE_REQUESTED' ? '↻ Reschedule Requested' : currentAppointment.status === 'ACCEPTED' ? '✓ Accepted' : '● Booked'}
              </span>
              {currentAppointment.remarks && currentAppointment.remarks.includes('[Reschedule Request]') && (
                <div style={{ marginTop: 6, fontSize: '0.8rem', color: '#92400e', background: '#fffbeb', padding: '6px 10px', borderRadius: 6 }}>
                  <strong>Reason:</strong> {currentAppointment.remarks.split('[Reschedule Request]').pop()?.trim()}
                </div>
              )}
              <span style={{ display: 'block', marginTop: 6, fontSize: '0.8rem', color: currentAppointment.status === 'COMPLETED' ? '#166534' : '#6b7280' }}>
                {currentAppointment.status === 'RESCHEDULE_REQUESTED'
                  ? 'Please select a new slot below and click "Reschedule Appointment" to accommodate the request.'
                  : currentAppointment.status === 'COMPLETED' 
                  ? 'Appointment has been successfully completed. You can now forward the application.'
                  : 'Selecting a new slot below will reschedule this appointment.'}
              </span>
            </div>
            
            {(currentAppointment.status === 'BOOKED' || currentAppointment.status === 'ACCEPTED') && (
              <button
                type="button"
                onClick={handleCompleteAppointment}
                disabled={completing}
                style={{
                  background: '#16a34a', color: '#fff', border: 'none', borderRadius: 6,
                  padding: '6px 12px', fontSize: '0.75rem', fontWeight: 700, cursor: completing ? 'not-allowed' : 'pointer',
                  opacity: completing ? 0.7 : 1, display: 'flex', alignItems: 'center', gap: 4
                }}
              >
                {completing ? '...' : '✓ Mark as Completed'}
              </button>
            )}
          </div>
        </div>
      )}

      {/* Success / Error Messages */}
      {bookingResult && (
        <div style={{
          background: '#dcfce7', border: '1px solid #86efac', borderRadius: 8,
          padding: '0.6rem 1rem', marginBottom: '1rem', fontSize: '0.85rem', color: '#15803d', fontWeight: 600,
        }}>
          ✓ {bookingResult}
        </div>
      )}
      {bookingError && (
        <div style={{
          background: '#fee2e2', border: '1px solid #fca5a5', borderRadius: 8,
          padding: '0.6rem 1rem', marginBottom: '1rem', fontSize: '0.85rem', color: '#991b1b', fontWeight: 600,
        }}>
          ✕ {bookingError}
        </div>
      )}

      {currentAppointment?.status !== 'COMPLETED' && (
        <>
          {/* Date Picker */}
          <div style={{ marginBottom: '1rem' }}>
            <label style={{
              fontSize: '0.85rem', fontWeight: 600, color: '#374151',
              marginBottom: 6, display: 'block',
            }}>
              Select Date <span style={{ color: '#ef4444' }}>*</span>
            </label>
            <input
              type="date"
              value={selectedDate}
              min={today}
              onChange={(e) => {
                const val = e.target.value;
                if (val && !isWorkingDay(val)) {
                  alert('This day is not a working day. Please select another date.');
                  return;
                }
                setSelectedDate(val);
                setSelectedSlot('');
                setBookingResult(null);
                setBookingError(null);
              }}
              style={{
                width: '100%', maxWidth: 280, padding: '9px 12px',
                border: '1px solid #d1d5db', borderRadius: 8,
                fontSize: '0.875rem', outline: 'none',
              }}
            />
            <div style={{ fontSize: '0.75rem', color: '#9ca3af', marginTop: 4 }}>
              Working days: {config.workingDays.map((d) =>
                ['', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'][d]
              ).join(', ')}
            </div>
          </div>

          {/* Time Slots Grid */}
          {selectedDate && (
            <div style={{ marginBottom: '1rem' }}>
              <label style={{
                fontSize: '0.85rem', fontWeight: 600, color: '#374151',
                marginBottom: 8, display: 'block',
              }}>
                Available Time Slots <span style={{ color: '#ef4444' }}>*</span>
              </label>

              {loadingSlots ? (
                <div style={{ color: '#9ca3af', fontSize: '0.85rem', padding: '1rem 0' }}>
                  Loading slots...
                </div>
              ) : slots.length === 0 ? (
                <div style={{ color: '#9ca3af', fontSize: '0.85rem', padding: '1rem 0' }}>
                  No slots available for this date. Please try another date.
                </div>
              ) : (
                <>
                  <div style={{
                    display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))',
                    gap: 8,
                  }}>
                    {slots.map((slot) => (
                      <button
                        key={slot.startTime}
                        type="button"
                        disabled={slot.available === 0}
                        onClick={() => { setSelectedSlot(slot.startTime); setBookingResult(null); setBookingError(null); }}
                        style={{
                          padding: '10px 8px', borderRadius: 8, fontWeight: 600,
                          fontSize: '0.8rem', textAlign: 'center', transition: 'all 0.15s',
                          ...getSlotStyle(slot),
                        }}
                      >
                        <div>{format12Hour(slot.startTime)} – {format12Hour(slot.endTime)}</div>
                        <div style={{ fontSize: '0.7rem', fontWeight: 400, marginTop: 2, opacity: 0.8 }}>
                          {slot.available}/{slot.capacity} available
                        </div>
                      </button>
                    ))}
                  </div>

                  {/* Legend */}
                  <div style={{
                    display: 'flex', gap: 16, marginTop: 10, fontSize: '0.72rem', color: '#6b7280',
                  }}>
                    <span><span style={{
                      display: 'inline-block', width: 10, height: 10, borderRadius: 2,
                      background: '#dcfce7', border: '1px solid #86efac', marginRight: 4,
                    }}></span> Available</span>
                    <span><span style={{
                      display: 'inline-block', width: 10, height: 10, borderRadius: 2,
                      background: '#fef9c3', border: '1px solid #fde047', marginRight: 4,
                    }}></span> Filling Up</span>
                    <span><span style={{
                      display: 'inline-block', width: 10, height: 10, borderRadius: 2,
                      background: '#fee2e2', border: '1px solid #fca5a5', marginRight: 4,
                    }}></span> Full</span>
                  </div>
                </>
              )}
            </div>
          )}

          {/* Dynamic Form Fields from Appointment Config */}
          {appointmentFields.length > 0 && (
            <div style={{
              borderTop: '1px solid #e5e7eb', paddingTop: '1rem', marginTop: '0.5rem',
            }}>
              <div style={{ fontSize: '0.82rem', fontWeight: 600, color: '#6b7280', marginBottom: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.4px' }}>
                Appointment Details
              </div>
              {appointmentFields.map(renderAppointmentField)}
            </div>
          )}

          {/* Schedule Appointment Button */}
          <button
            type="button"
            disabled={!canBook}
            onClick={handleBookAppointment}
            style={{
              width: '100%',
              padding: '12px 20px',
              borderRadius: 10,
              border: 'none',
              background: canBook
                ? 'linear-gradient(135deg, #2563eb, #1d4ed8)'
                : '#e5e7eb',
              color: canBook ? '#fff' : '#9ca3af',
              fontWeight: 700,
              fontSize: '0.9rem',
              cursor: canBook ? 'pointer' : 'not-allowed',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
              transition: 'all 0.2s',
              boxShadow: canBook ? '0 4px 12px rgba(37,99,235,0.3)' : 'none',
            }}
          >
            {booking ? (
              <>⏳ Scheduling...</>
            ) : (
              <>📅 {currentAppointment ? 'Reschedule Appointment' : 'Schedule Appointment'}</>
            )}
          </button>

          {!selectedDate && (
            <div style={{ fontSize: '0.75rem', color: '#9ca3af', marginTop: 8, textAlign: 'center' }}>
              Select a date and time slot to schedule an appointment
            </div>
          )}
          {selectedDate && !selectedSlot && slots.length > 0 && (
            <div style={{ fontSize: '0.75rem', color: '#9ca3af', marginTop: 8, textAlign: 'center' }}>
              Select a time slot above to continue
            </div>
          )}
        </>
      )}
    </div>
  );
}
