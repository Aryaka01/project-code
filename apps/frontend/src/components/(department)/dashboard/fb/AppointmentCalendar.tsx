"use client";

import React, { useState, useMemo } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { useAppointments, CalendarEvent } from '@/hooks/department/fb/useAppointments';

/* ── Helpers ────────────────────────────────────────────────────────────── */
const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
const DAY_NAMES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

const pad = (n: number) => String(n).padStart(2, '0');
const toMonthKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
const toDayKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

const STATUS_COLOR: Record<string, { bg: string; border: string; text: string }> = {
  PD: { bg: '#fef3c7', border: '#f59e0b', text: '#92400e' },
  F:  { bg: '#dbeafe', border: '#3b82f6', text: '#1e40af' },
  A:  { bg: '#dcfce7', border: '#22c55e', text: '#15803d' },
  P:  { bg: '#f3e8ff', border: '#a855f7', text: '#6b21a8' },
  R:  { bg: '#fee2e2', border: '#ef4444', text: '#991b1b' },
};
const getColor = (status: string) => STATUS_COLOR[status] || STATUS_COLOR.P;

const formatTime = (isoStr: string) => {
  const d = new Date(isoStr);
  if (isNaN(d.getTime())) return isoStr;
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

/* ── Component ──────────────────────────────────────────────────────────── */
export default function AppointmentCalendar() {
  const router = useRouter();
  const params = useParams();
  const locale = (params?.locale as string) || 'en';

  const today = new Date();
  const [year, setYear] = useState(today.getFullYear());
  const [month, setMonth] = useState(today.getMonth()); // 0-indexed
  const [selectedDay, setSelectedDay] = useState<string | null>(null);

  const monthKey = `${year}-${pad(month + 1)}`;
  const { data: events = [], isLoading } = useAppointments(monthKey);

  // Group events by day
  const eventsByDay = useMemo(() => {
    const map = new Map<string, CalendarEvent[]>();
    for (const ev of events) {
      const d = new Date(ev.appointmentDate);
      if (isNaN(d.getTime())) continue;
      const key = toDayKey(d);
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(ev);

      // Also place follow-up events on their respective day
      if (ev.followUpDate) {
        const fd = new Date(ev.followUpDate);
        if (!isNaN(fd.getTime())) {
          const fkey = toDayKey(fd);
          if (fkey !== key) {
            if (!map.has(fkey)) map.set(fkey, []);
            map.get(fkey)!.push({ ...ev, appointmentDate: ev.followUpDate, followUpDate: null });
          }
        }
      }
    }
    return map;
  }, [events]);

  // Calendar grid: weeks × 7 days
  const calendarDays = useMemo(() => {
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    // Monday = 0 ... Sunday = 6 (ISO)
    let startOffset = firstDay.getDay() - 1;
    if (startOffset < 0) startOffset = 6;

    const days: (Date | null)[] = [];
    for (let i = 0; i < startOffset; i++) days.push(null);
    for (let d = 1; d <= lastDay.getDate(); d++) days.push(new Date(year, month, d));
    while (days.length % 7 !== 0) days.push(null);
    return days;
  }, [year, month]);

  const goToPrev = () => {
    if (month === 0) { setYear(y => y - 1); setMonth(11); }
    else setMonth(m => m - 1);
    setSelectedDay(null);
  };
  const goToNext = () => {
    if (month === 11) { setYear(y => y + 1); setMonth(0); }
    else setMonth(m => m + 1);
    setSelectedDay(null);
  };
  const goToToday = () => {
    setYear(today.getFullYear());
    setMonth(today.getMonth());
    setSelectedDay(toDayKey(today));
  };

  const todayKey = toDayKey(today);
  const selectedEvents = selectedDay ? (eventsByDay.get(selectedDay) || []) : [];

  return (
    <div style={{ background: '#fff', borderRadius: 12, border: '1px solid #e5e7eb', overflow: 'hidden' }}>

      {/* ── Header ──────────────────────────────────── */}
      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: '12px 16px', background: '#f9fafb', borderBottom: '1px solid #e5e7eb',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <button onClick={goToPrev} style={navBtnStyle} title="Previous month">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#374151" strokeWidth="2.5" strokeLinecap="round"><polyline points="15 18 9 12 15 6" /></svg>
          </button>
          <span style={{ fontSize: '1rem', fontWeight: 700, color: '#111827', minWidth: 160, textAlign: 'center' }}>
            {MONTH_NAMES[month]} {year}
          </span>
          <button onClick={goToNext} style={navBtnStyle} title="Next month">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#374151" strokeWidth="2.5" strokeLinecap="round"><polyline points="9 18 15 12 9 6" /></svg>
          </button>
        </div>
        <button onClick={goToToday} style={{ ...navBtnStyle, padding: '4px 12px', fontSize: '0.78rem', fontWeight: 600 }}>
          Today
        </button>
      </div>

      {/* ── Day Headers ─────────────────────────────── */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', borderBottom: '1px solid #f3f4f6' }}>
        {DAY_NAMES.map(d => (
          <div key={d} style={{
            padding: '6px 0', textAlign: 'center', fontSize: '0.72rem',
            fontWeight: 700, color: '#9ca3af', textTransform: 'uppercase', letterSpacing: '0.05em',
          }}>{d}</div>
        ))}
      </div>

      {/* ── Calendar Grid ───────────────────────────── */}
      {isLoading ? (
        <div style={{ padding: 40, textAlign: 'center', color: '#9ca3af' }}>
          <div style={{ width: 28, height: 28, border: '3px solid #e5e7eb', borderTopColor: '#b91c1c', borderRadius: '50%', animation: 'spin 1s linear infinite', margin: '0 auto 8px' }} />
          <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
          Loading appointments…
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)' }}>
          {calendarDays.map((day, i) => {
            if (!day) return <div key={`empty-${i}`} style={emptyCellStyle} />;

            const dayKey = toDayKey(day);
            const dayEvents = eventsByDay.get(dayKey) || [];
            const isToday = dayKey === todayKey;
            const isSelected = dayKey === selectedDay;
            const hasEvents = dayEvents.length > 0;

            return (
              <div
                key={dayKey}
                onClick={() => setSelectedDay(isSelected ? null : dayKey)}
                style={{
                  minHeight: 72,
                  padding: '4px 6px',
                  cursor: hasEvents ? 'pointer' : 'default',
                  borderRight: '1px solid #f3f4f6',
                  borderBottom: '1px solid #f3f4f6',
                  background: isSelected ? '#eff6ff' : isToday ? '#fefce8' : '#fff',
                  transition: 'background 0.15s',
                }}
                onMouseEnter={(e) => { if (!isSelected) e.currentTarget.style.background = '#f9fafb'; }}
                onMouseLeave={(e) => { if (!isSelected) e.currentTarget.style.background = isToday ? '#fefce8' : '#fff'; }}
              >
                <div style={{
                  fontSize: '0.78rem', fontWeight: isToday ? 800 : 500,
                  color: isToday ? '#dc2626' : '#374151',
                  marginBottom: 2,
                  display: 'flex', alignItems: 'center', gap: 4,
                }}>
                  {day.getDate()}
                  {hasEvents && (
                    <span style={{
                      display: 'inline-block', width: 6, height: 6, borderRadius: '50%',
                      background: '#b91c1c', flexShrink: 0,
                    }} />
                  )}
                </div>
                {/* Show up to 2 event chips */}
                {dayEvents.slice(0, 2).map((ev, idx) => {
                  const c = getColor(ev.status);
                  return (
                    <div
                      key={`${ev.id}-${idx}`}
                      title={`${formatTime(ev.appointmentDate)} — ${ev.unitName} @ ${ev.venue}`}
                      style={{
                        fontSize: '0.65rem', fontWeight: 600,
                        background: c.bg, color: c.text,
                        borderLeft: `3px solid ${c.border}`,
                        padding: '1px 4px', marginBottom: 2, borderRadius: 3,
                        whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
                      }}
                    >
                      {formatTime(ev.appointmentDate)} {ev.unitName.slice(0, 12)}
                    </div>
                  );
                })}
                {dayEvents.length > 2 && (
                  <div style={{ fontSize: '0.62rem', color: '#6b7280', fontWeight: 600 }}>
                    +{dayEvents.length - 2} more
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* ── Day Detail Panel ────────────────────────── */}
      {selectedDay && selectedEvents.length > 0 && (
        <div style={{
          borderTop: '2px solid #b91c1c', background: '#fafafa', padding: '16px',
        }}>
          <h4 style={{ fontSize: '0.85rem', fontWeight: 700, color: '#111827', margin: '0 0 12px' }}>
            📅 Appointments on {new Date(selectedDay + 'T00:00').toLocaleDateString('en-IN', { day: '2-digit', month: 'long', year: 'numeric' })}
          </h4>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {selectedEvents.map((ev, i) => {
              const c = getColor(ev.status);
              return (
                <div
                  key={`${ev.id}-detail-${i}`}
                  onClick={() => router.push(`/${locale}/department/fb-dashboard/application/${ev.submissionId}`)}
                  style={{
                    display: 'grid', gridTemplateColumns: '70px 1fr auto',
                    gap: 12, alignItems: 'center',
                    background: '#fff', border: `1px solid ${c.border}40`,
                    borderLeft: `4px solid ${c.border}`,
                    borderRadius: 8, padding: '10px 14px',
                    cursor: 'pointer', transition: 'box-shadow 0.15s',
                  }}
                  onMouseEnter={(e) => e.currentTarget.style.boxShadow = '0 2px 8px rgba(0,0,0,0.1)'}
                  onMouseLeave={(e) => e.currentTarget.style.boxShadow = 'none'}
                >
                  <div style={{ textAlign: 'center' }}>
                    <div style={{ fontSize: '1.1rem', fontWeight: 800, color: c.text }}>{formatTime(ev.appointmentDate)}</div>
                  </div>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: '0.85rem', color: '#111827' }}>{ev.unitName}</div>
                    <div style={{ fontSize: '0.75rem', color: '#6b7280', marginTop: 2 }}>
                      <span style={{ marginRight: 12 }}>📍 {ev.venue}</span>
                      <span>App #{ev.submissionId}</span>
                    </div>
                  </div>
                  <span style={{
                    fontSize: '0.7rem', fontWeight: 600,
                    padding: '2px 8px', borderRadius: 999,
                    background: c.bg, color: c.text, border: `1px solid ${c.border}`,
                  }}>
                    {ev.status}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {selectedDay && selectedEvents.length === 0 && (
        <div style={{ borderTop: '1px solid #e5e7eb', padding: '20px', textAlign: 'center', color: '#9ca3af', fontSize: '0.85rem' }}>
          No appointments scheduled for this day.
        </div>
      )}
    </div>
  );
}

/* ── Inline Styles ──────────────────────────────────────────────────────── */
const navBtnStyle: React.CSSProperties = {
  display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
  border: '1px solid #d1d5db', borderRadius: 6, background: '#fff',
  padding: '4px 8px', cursor: 'pointer', color: '#374151',
  transition: 'background 0.1s',
};

const emptyCellStyle: React.CSSProperties = {
  minHeight: 72, background: '#fafafa',
  borderRight: '1px solid #f3f4f6', borderBottom: '1px solid #f3f4f6',
};
