"use client";

import { useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { Link, useRouter } from '@/navigation';
import apiClient from '@/lib/api-client';
import {
  DashboardColumnKey,
  FbInboxItem,
  useFbInbox,
  useFbTimeline,
  useSaveUserDashboardPreference,
  useUserDashboardPreference,
} from '@/hooks/department/fb/useFbInbox';
import type { TabConfig } from './roleConfig';
import FbTimelineSection from './FbTimelineSection';

const STATUS_STYLE: Record<string, { bg: string; color: string }> = {
  P:        { bg: '#fef9c3', color: '#a16207' },
  PENDING:  { bg: '#fef9c3', color: '#a16207' },
  A:        { bg: '#dcfce7', color: '#15803d' },
  APPROVED: { bg: '#dcfce7', color: '#15803d' },
  R:        { bg: '#fee2e2', color: '#b91c1c' },
  REJECTED: { bg: '#fee2e2', color: '#b91c1c' },
  REJECT:   { bg: '#fee2e2', color: '#b91c1c' },
  F:        { bg: '#dbeafe', color: '#1d4ed8' },
  FORWARDED:{ bg: '#dbeafe', color: '#1d4ed8' },
  FA:       { bg: '#e0e7ff', color: '#4338ca' },
  RBI:      { bg: '#fff7ed', color: '#c2410c' },
  REVERTED: { bg: '#fff7ed', color: '#c2410c' },
};

type MiddleSectionProps = {
  tabs: TabConfig[];
  visibleColumns: string[];
  statusFilter?: string;
  initialTab?: string;
  enabled: boolean;
};

function TimelineModal({ submissionId, onClose }: { submissionId: number; onClose: () => void }) {
  const { data: timeline = [], isLoading } = useFbTimeline(submissionId);
  return (
    <div
      onClick={onClose} className="position-fixed d-flex align-items-center justify-content-center"
      style={{ inset: 0, background: 'rgba(0,0,0,0.45)', zIndex: 1000, padding: 16 }}
    >
      <div
        onClick={(e) => e.stopPropagation()} className="bg-white w-100 d-flex"
        style={{ borderRadius: 12, maxWidth: 900, maxHeight: '85vh', flexDirection: 'column', boxShadow: '0 8px 32px rgba(0,0,0,0.18)' }}
      >
        <div className="d-flex align-items-center justify-content-between" style={{ padding: '14px 20px', borderBottom: '1px solid #e5e7eb' }}>
          <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 700, color: '#111827' }}>
            📋 Timeline — Application #{submissionId}
          </h3>
          <button
            onClick={onClose}
            style={{ background: 'none', border: 'none', fontSize: '1.25rem', cursor: 'pointer', color: '#6b7280', lineHeight: 1 }}
          >✕</button>
        </div>
        <div style={{ overflowY: 'auto', padding: '16px 20px' }}>
          <FbTimelineSection timeline={timeline} loading={isLoading} />
        </div>
      </div>
    </div>
  );
}

const PAGE_SIZE = 1000;        // API fetch size
const DISPLAY_PAGE_SIZE = 10;   // Items per page to display
const MAX_PAGES = 1000;         // Maximum pages allowed
const DASHBOARD_KEY = 'fb-dashboard';
const DEFAULT_COLUMN_ORDER: DashboardColumnKey[] = [
  'grievanceId',
  'locality',
  'currentStatus',
  'ulbOfficial',
  'serviceLevelGuarantee',
  'action',
];

const COLUMN_LABELS: Record<DashboardColumnKey, string> = {
  grievanceId: 'Grievance ID',
  locality: 'Locality',
  currentStatus: 'Current Status',
  ulbOfficial: 'ULB Official',
  serviceLevelGuarantee: 'Service level Guarantee',
  action: 'Action',
};

type TableColumn = {
  key: DashboardColumnKey;
  label: string;
  render: (item: FbInboxItem) => ReactNode;
};

type SortOrder = 'fifo' | 'lifo' | null;

function formatDate(value?: string | null) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

function daysRemaining(value?: string | null) {
  if (!value) return null;
  const target = new Date(value);
  if (Number.isNaN(target.getTime())) return null;
  return Math.ceil((target.getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24));
}

function getSortTime(value?: string | null) {
  if (!value) return 0;
  const time = new Date(value).getTime();
  return Number.isNaN(time) ? 0 : time;
}

export function MiddleSection({ tabs, statusFilter, initialTab, enabled }: MiddleSectionProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState(initialTab || (tabs[0]?.key ?? 'pending'));
  const [searchId, setSearchId] = useState('');
  const [mobileSearch, setMobileSearch] = useState('');
  const [assignMode, setAssignMode] = useState<'all' | 'me'>('me');
  const [subtype, setSubtype] = useState('');
  const [locality, setLocality] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [statusSelections, setStatusSelections] = useState<string[]>([]);
  const [page, setPage] = useState(1);
  const [timelineId, setTimelineId] = useState<number | null>(null);
  const [allInboxItems, setAllInboxItems] = useState<FbInboxItem[] | null>(null);
  const [columnMenuOpen, setColumnMenuOpen] = useState(false);
  const [sortMenuOpen, setSortMenuOpen] = useState(false);
  const [sortOrder, setSortOrder] = useState<SortOrder>(null);
  const [columnOrder, setColumnOrder] = useState<DashboardColumnKey[]>(DEFAULT_COLUMN_ORDER);
  const [visibleColumnKeys, setVisibleColumnKeys] = useState<DashboardColumnKey[]>(DEFAULT_COLUMN_ORDER);
  const [draggedColumnKey, setDraggedColumnKey] = useState<DashboardColumnKey | null>(null);
  const { data: dashboardPreference } = useUserDashboardPreference(DASHBOARD_KEY, enabled);
  const saveDashboardPreference = useSaveUserDashboardPreference();

  const { data, isLoading } = useFbInbox({
    tab: activeTab,
    page,
    limit: PAGE_SIZE,
    enabled,
  });

  useEffect(() => {
    if (!dashboardPreference) return;
    const nextOrder = dashboardPreference.columnOrder?.length
      ? dashboardPreference.columnOrder
      : DEFAULT_COLUMN_ORDER;
    const nextVisible = Array.isArray(dashboardPreference.visibleColumns)
      ? dashboardPreference.visibleColumns
      : nextOrder;

    setColumnOrder(nextOrder);
    setVisibleColumnKeys(nextVisible.filter((key) => nextOrder.includes(key)));
    setSortOrder(dashboardPreference.sortOrder ?? null);
  }, [dashboardPreference]);

  const persistColumnPreference = (
    nextOrder: DashboardColumnKey[],
    nextVisible: DashboardColumnKey[],
  ) => {
    saveDashboardPreference.mutate({
      dashboardKey: DASHBOARD_KEY,
      columnOrder: nextOrder,
      visibleColumns: nextVisible,
      sortOrder,
    });
  };

  const persistSortPreference = (nextSortOrder: SortOrder) => {
    saveDashboardPreference.mutate({
      dashboardKey: DASHBOARD_KEY,
      columnOrder,
      visibleColumns: visibleColumnKeys,
      sortOrder: nextSortOrder,
    });
  };

  const toggleColumnVisibility = (columnKey: DashboardColumnKey, checked: boolean) => {
    setVisibleColumnKeys((current) => {
      const nextVisible = checked
        ? columnOrder.filter((key) => key === columnKey || current.includes(key))
        : current.filter((key) => key !== columnKey);
      persistColumnPreference(columnOrder, nextVisible);
      return nextVisible;
    });
  };

  const moveColumn = (sourceKey: DashboardColumnKey, targetKey: DashboardColumnKey) => {
    if (sourceKey === targetKey) return;

    setColumnOrder((current) => {
      const sourceIndex = current.indexOf(sourceKey);
      const targetIndex = current.indexOf(targetKey);
      if (sourceIndex < 0 || targetIndex < 0) return current;

      const nextOrder = [...current];
      const [moved] = nextOrder.splice(sourceIndex, 1);
      nextOrder.splice(targetIndex, 0, moved);
      const nextVisible = nextOrder.filter((key) => visibleColumnKeys.includes(key));
      persistColumnPreference(nextOrder, nextVisible);
      return nextOrder;
    });
  };

  const allItems: FbInboxItem[] = data?.items ?? [];
  const serverTotal: number = data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(serverTotal / PAGE_SIZE));

  useEffect(() => {
    if (assignMode !== 'all' || !enabled || !data || !tabs.length) {
      setAllInboxItems(null);
      return;
    }

    const abortController = new AbortController();

    async function fetchAllInboxPages() {
      try {
        // Only call specific tabs in assign to all mode
        const allowedTabs = ['forwarded', 'reverted', 'rejected', 'approved', 'history'];
        const filteredTabs = tabs.filter((tab) => allowedTabs.includes(tab.key));
        
        // Remove duplicates (e.g., history might appear multiple times in some roles)
        const uniqueTabs = Array.from(
          new Map(filteredTabs.map((tab) => [tab.key, tab])).values()
        );

        const firstPageRequests = uniqueTabs.map((tab) => {
          const qs = new URLSearchParams();
          qs.set('tab', tab.key);
          qs.set('page', '1');
          qs.set('limit', String(PAGE_SIZE));
          return apiClient.get(`/fb-dashboard/inbox?${qs.toString()}`, {
            signal: abortController.signal,
          });
        });

        const firstPageResponses = await Promise.all(firstPageRequests);
        if (abortController.signal.aborted) return;

        const subsequentRequests = firstPageResponses.flatMap((response, index) => {
          const totalForTab = response.data?.total ?? 0;
          const pagesForTab = Math.max(1, Math.ceil(totalForTab / PAGE_SIZE));
          const tabKey = uniqueTabs[index].key;

          if (pagesForTab <= 1) return [];

          return Array.from({ length: pagesForTab - 1 }, (_, pageIndex) => {
            const pageNumber = pageIndex + 2;
            const qs = new URLSearchParams();
            qs.set('tab', tabKey);
            qs.set('page', String(pageNumber));
            qs.set('limit', String(PAGE_SIZE));
            return apiClient.get(`/fb-dashboard/inbox?${qs.toString()}`, {
              signal: abortController.signal,
            });
          });
        });

        const extraResponses = await Promise.all(subsequentRequests);
        if (abortController.signal.aborted) return;

        const combinedItems = [
          ...firstPageResponses.flatMap((response) =>
            Array.isArray(response.data?.items) ? response.data.items : [],
          ),
          ...extraResponses.flatMap((response) =>
            Array.isArray(response.data?.items) ? response.data.items : [],
          ),
        ];

        // Deduplicate by submissionId to avoid showing the same application multiple times
        const deduplicatedItems = Array.from(
          new Map(combinedItems.map((item) => [item.submissionId, item])).values()
        );

        setAllInboxItems(deduplicatedItems);
      } catch (error) {
        if (abortController.signal.aborted) return;
        setAllInboxItems(allItems);
      }
    }

    fetchAllInboxPages();

    return () => {
      abortController.abort();
    };
  }, [assignMode, allItems, data, enabled, tabs]);

  const items = assignMode === 'all' && allInboxItems ? allInboxItems : allItems;

  const statusOptions = useMemo(() => {
    return Array.from(new Set(items.map((item) => item.statusLabel || item.status || 'Unknown'))).filter(Boolean).sort();
  }, [items]);

  const subtypeOptions = useMemo(() => {
    return Array.from(new Set(items.map((item) => item.serviceName || 'Unknown'))).filter(Boolean);
  }, [items]);

  const localityOptions = useMemo(() => {
    return Array.from(new Set(items.map((item) => item.unitName || item.investorName || 'Unknown'))).filter(Boolean);
  }, [items]);

  const filteredItems = useMemo(() => {
    let result = items;
    if (searchId) {
      const keyword = searchId.toLowerCase();
      result = result.filter((item) => String(item.submissionId).toLowerCase().includes(keyword));
    }
    if (mobileSearch) {
      const keyword = mobileSearch.toLowerCase();
      result = result.filter((item) =>
        String(item.investorName || '').toLowerCase().includes(keyword) ||
        String(item.unitName || '').toLowerCase().includes(keyword)
      );
    }
    if (subtype) {
      result = result.filter((item) => item.serviceName === subtype);
    }
    if (locality) {
      result = result.filter((item) => (item.unitName || item.investorName) === locality);
    }
    if (fromDate) {
      const start = new Date(fromDate);
      result = result.filter((item) => item.receivedDate ? new Date(item.receivedDate) >= start : false);
    }
    if (toDate) {
      const end = new Date(toDate);
      result = result.filter((item) => item.receivedDate ? new Date(item.receivedDate) <= end : false);
    }
    if (statusSelections.length > 0) {
      result = result.filter((item) => statusSelections.includes(item.statusLabel || item.status || ''));
    }
    if (sortOrder) {
      result = [...result].sort((a, b) => {
        const aTime = getSortTime(a.receivedDate);
        const bTime = getSortTime(b.receivedDate);
        return sortOrder === 'fifo' ? aTime - bTime : bTime - aTime;
      });
    }
    return result;
  }, [items, searchId, mobileSearch, subtype, locality, fromDate, toDate, statusSelections, sortOrder]);

  // Calculate display pagination
  const totalFilteredItems = filteredItems.length;
  const totalDisplayPages = Math.min(Math.max(1, Math.ceil(totalFilteredItems / DISPLAY_PAGE_SIZE)), MAX_PAGES);
  const displayPageStart = (page - 1) * DISPLAY_PAGE_SIZE;
  const displayPageEnd = Math.min(displayPageStart + DISPLAY_PAGE_SIZE, totalFilteredItems);
  const displayItems = filteredItems.slice(displayPageStart, displayPageEnd);

  const tableColumns: TableColumn[] = useMemo(() => [
    {
      key: 'grievanceId',
      label: COLUMN_LABELS.grievanceId,
      render: (item) => (
        <>
          <div style={{ fontSize: '0.92rem', fontWeight: 700, color: '#991b1b' }}>PG-PGR-{item.submissionId}</div>
          <div style={{ marginTop: 4, fontSize: '0.82rem', color: '#6b7280' }}>{item.serviceName || 'Service name unavailable'}</div>
        </>
      ),
    },
    {
      key: 'locality',
      label: COLUMN_LABELS.locality,
      render: (item) => (
        <>
          <div style={{ fontSize: '0.92rem', fontWeight: 600, color: '#111827' }}>{item.unitName || item.investorName || '—'}</div>
          <div style={{ marginTop: 4, fontSize: '0.82rem', color: '#6b7280' }}>{formatDate(item.receivedDate)}</div>
        </>
      ),
    },
    {
      key: 'currentStatus',
      label: COLUMN_LABELS.currentStatus,
      render: (item) => {
        const status = item.statusLabel || item.status || '—';
        const sStyle = STATUS_STYLE[String(item.status || status).toUpperCase()] ?? { bg: '#f3f4f6', color: '#374151' };
        return (
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, padding: '8px 12px', borderRadius: 999, background: sStyle.bg, color: sStyle.color, fontSize: '0.85rem', fontWeight: 700 }}>
            {status}
          </span>
        );
      },
    },
    {
      key: 'ulbOfficial',
      label: COLUMN_LABELS.ulbOfficial,
      render: (item) => item.department || '—',
    },
    {
      key: 'serviceLevelGuarantee',
      label: COLUMN_LABELS.serviceLevelGuarantee,
      render: (item) => {
        const days = daysRemaining(item.dueAt);
        const slaBreached = item.slaBreached || (days !== null && days < 0);
        return (
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div style={{ minWidth: 38, minHeight: 38, borderRadius: '50%', display: 'grid', placeItems: 'center', color: '#fff', fontWeight: 700, background: slaBreached ? '#b91c1c' : '#15803d' }}>
              {days !== null ? Math.max(days, 0) : '—'}
            </div>
            <div style={{ display: 'grid', gap: 4 }}>
              <div style={{ fontSize: '0.9rem', fontWeight: 700, color: slaBreached ? '#b91c1c' : '#15803d' }}>
                {slaBreached ? 'Breached' : 'On track'}
              </div>
              <div style={{ fontSize: '0.8rem', color: '#6b7280' }}>{item.dueAt ? formatDate(item.dueAt) : 'No deadline'}</div>
            </div>
          </div>
        );
      },
    },
    {
      key: 'action',
      label: COLUMN_LABELS.action,
      render: (item) => (
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {item.status !== 'A' && item.statusLabel !== 'Approved' && (
            <button
              title="View / Process Application"
              onClick={() =>
                router.push(
                  `/department/fb-dashboard/application/${item.submissionId}`,
                )
              }
              style={{
                background: '#2563eb',
                color: '#fff',
                border: 'none',
                borderRadius: 6,
                padding: '6px 12px',
                fontSize: '0.82rem',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              Process
            </button>
          )}

          <button
            title="Print Application"
            onClick={() =>
              window.open(
                `/en/department/fb-dashboard/application/${item.submissionId}/print`,
                '_blank',
              )
            }
            style={{
              background: '#f0fdf4',
              color: '#15803d',
              border: '1px solid #bbf7d0',
              borderRadius: 6,
              padding: '6px 12px',
              fontSize: '0.82rem',
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            Print
          </button>

          <button
            title="View Timeline"
            onClick={() => setTimelineId(item.submissionId)}
            style={{
              background: '#faf5ff',
              color: '#7c3aed',
              border: '1px solid #e9d5ff',
              borderRadius: 6,
              padding: '6px 12px',
              fontSize: '0.82rem',
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            Timeline
          </button>
        </div>
      ),
    },
  ], [router]);

  const visibleTableColumns = useMemo(() => {
    return columnOrder
      .map((key) => tableColumns.find((column) => column.key === key))
      .filter((column): column is TableColumn => !!column && visibleColumnKeys.includes(column.key));
  }, [columnOrder, tableColumns, visibleColumnKeys]);

  const handleTabChange = (key: string) => {
    setActiveTab(key);
    setPage(1);
    setSearchId('');
    setMobileSearch('');
    setSubtype('');
    setLocality('');
    setFromDate('');
    setToDate('');
    setStatusSelections([]);
  };

  const clearFilters = () => {
    setAssignMode('all');
    setSubtype('');
    setLocality('');
    setFromDate('');
    setToDate('');
    setStatusSelections([]);
    setSearchId('');
    setMobileSearch('');
    setSortOrder(null);
    setPage(1);
  };

  return (
    <div className="d-grid gap-4">
      <div className="d-flex bg-white p-4 align-items-start rounded-4" style={{ border: '1px solid #e5e7eb', boxShadow: '0 2px 10px rgba(15,23,42,0.05)' }}>
        <aside className="flex-shrink-0">
          <div className="d-flex justify-content-between align-items-center mb-4">
            <div>
              <div style={{ fontSize: '0.85rem', fontWeight: 700, color: '#111827' }}>Filter by</div>
            </div>
            <button
              onClick={clearFilters}
              style={{ border: 'none', background: 'transparent', color: '#991b1b', fontSize: '0.82rem', cursor: 'pointer' }}
            >
              Clear all
            </button>
          </div>

          <div style={{ marginBottom: 18 }}>
            <div className="d-flex gap-6">
              <label className="d-flex align-items-center" style={{ gap: 10, cursor: 'pointer' }}>
                <input
                  type="radio"
                  checked={assignMode === 'all'}
                  onChange={() => setAssignMode('all')}
                  name="assignMode"
                  style={{ accentColor: '#991b1b' }}
                />
                <span style={{ color: '#374151', fontWeight: 600 }}>Assign to all</span>
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer' }}>
                <input
                  type="radio"
                  checked={assignMode === 'me'}
                  onChange={() => setAssignMode('me')}
                  name="assignMode"
                  style={{ accentColor: '#991b1b' }}
                />
                <span style={{ color: '#374151', fontWeight: 600 }}>Assign to me</span>
              </label>
            </div>
          </div>

          <div style={{ marginBottom: 18 }}>
            <label style={{ display: 'block', marginBottom: 8, fontSize: '0.82rem', fontWeight: 700, color: '#374151' }}>Grievance subtype</label>
            <select
              value={subtype}
              onChange={(e) => setSubtype(e.target.value)}
              className="w-100"
              style={{ borderRadius: 10, border: '1px solid #d1d5db', padding: '10px 12px', fontSize: '0.9rem', outline: 'none' }}
            >
              <option value="">Select/Type</option>
              {subtypeOptions.map((option) => (
                <option key={option} value={option}>{option}</option>
              ))}
            </select>
          </div>

          <div style={{ marginBottom: 18 }}>
            <label className="d-block" style={{ marginBottom: 8, fontSize: '0.82rem', fontWeight: 700, color: '#374151' }}>Locality</label>
            <select
              value={locality}
              onChange={(e) => setLocality(e.target.value)}
              className="w-100"
              style={{ borderRadius: 10, border: '1px solid #d1d5db', padding: '10px 12px', fontSize: '0.9rem', outline: 'none' }}
            >
              <option value="">Select/Type</option>
              {localityOptions.map((option) => (
                <option key={option} value={option}>{option}</option>
              ))}
            </select>
          </div>
          <hr></hr>
          <div style={{ marginBottom: 18 }}>
            <div style={{ fontSize: '0.82rem', fontWeight: 700, color: '#374151', marginBottom: 10 }}>Date Range</div>
            <div className="d-grid" style={{ gap: 12 }}>
              <label style={{ fontSize: '0.8rem', color: '#4b5563' }}>From</label>
              <input
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="w-100"
                style={{ borderRadius: 10, border: '1px solid #d1d5db', padding: '10px 12px', fontSize: '0.9rem', outline: 'none' }}
              />
              <label style={{ fontSize: '0.8rem', color: '#4b5563' }}>To</label>
              <input
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="w-100"
                style={{ borderRadius: 10, border: '1px solid #d1d5db', padding: '10px 12px', fontSize: '0.9rem', outline: 'none' }}
              />
            </div>
          </div>
          <hr></hr>
          <div>
            <div style={{ marginBottom: 10, fontSize: '0.82rem', fontWeight: 700, color: 'rgb(153, 27, 27)' }}>Grievance Status</div>
            <div className="d-grid" style={{ gap: 10 }}>
              {statusOptions.map((option) => (
                <label 
                  key={option} 
                  className="d-flex align-items-center"
                  style={{ gap: 10, cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={statusSelections.includes(option)}
                    onChange={(e) => {
                      setStatusSelections((current) =>
                        e.target.checked ? [...current, option] : current.filter((status) => status !== option)
                      );
                      setPage(1);
                    }}
                    style={{ accentColor: '#991b1b' }}
                  />
                  <span style={{ color: '#374151', fontSize: '0.9rem' }}>{option}</span>
                </label>
              ))}
            </div>
          </div>
        </aside>
        <div className="mx-3 h-100" style={{ background: '#D8E2E1', width: 1 }}></div>
        <section className="w-100 d-grid" style={{ gap: 16 }}>
          <div className="d-flex justify-content-between align-items-center gap-3 flex-wrap">
            <div className="d-flex flex-wrap align-items-center gap-3 justify-content-between">
              <div className="d-grid align-items-end w-100" style={{ gridTemplateColumns: 'minmax(200px, 250px) minmax(200px, 250px) auto auto auto', gap: 10, maxWidth: 1060 }}>
                <div>
                  <label className="d-block" style={{ marginBottom: 6, fontWeight: 600, color: '#374151', fontSize: '0.82rem' }}>Grievance ID</label>
                  <input
                    value={searchId}
                    onChange={(e) => setSearchId(e.target.value)}
                    placeholder="Enter grievance ID"
                    className="w-100"
                    style={{ borderRadius: 10, border: '1px solid #d1d5db', padding: '10px 12px', fontSize: '0.9rem', outline: 'none' }}
                  />
                </div>
                <div>
                  <label className="d-block" style={{ marginBottom: 6, fontWeight: 600, color: '#374151', fontSize: '0.82rem' }}>Mobile Number</label>
                  <input
                    value={mobileSearch}
                    onChange={(e) => setMobileSearch(e.target.value)}
                    placeholder="Enter mobile number"
                    className="w-100"
                    style={{ borderRadius: 10, border: '1px solid #d1d5db', padding: '10px 12px', fontSize: '0.9rem', outline: 'none' }}
                  />
                </div>
                <button
                  onClick={() => setPage(1)}
                  style={{ background: '#991b1b', color: '#fff', border: 'none', borderRadius: 10, padding: '12px 20px', cursor: 'pointer', fontWeight: 700, minHeight: 46 }}
                >
                  Search
                </button>
                <div style={{ position: 'relative' }}>
                  <button
                    type="button"
                    onClick={() => {
                      setColumnMenuOpen((open) => !open);
                      setSortMenuOpen(false);
                    }}
                    style={{ background: '#fff', color: '#374151', border: '1px solid #d1d5db', borderRadius: 10, padding: '12px 18px', cursor: 'pointer', fontWeight: 700, minHeight: 46 }}
                  >
                    Column
                  </button>
                  {columnMenuOpen && (
                    <div
                      style={{
                        position: 'absolute',
                        right: 0,
                        top: 'calc(100% + 8px)',
                        zIndex: 20,
                        width: 300,
                        background: '#fff',
                        border: '1px solid #e5e7eb',
                        borderRadius: 10,
                        boxShadow: '0 12px 28px rgba(15,23,42,0.14)',
                        padding: 12,
                      }}
                    >
                      <div style={{ fontSize: '0.82rem', fontWeight: 700, color: '#374151', marginBottom: 10 }}>
                        Choose and reorder columns
                      </div>
                      <div className="d-grid" style={{ gap: 8 }}>
                        {columnOrder.map((columnKey) => (
                          <div
                            key={columnKey}
                            draggable
                            onDragStart={() => setDraggedColumnKey(columnKey)}
                            onDragOver={(event) => event.preventDefault()}
                            onDrop={(event) => {
                              event.preventDefault();
                              if (draggedColumnKey) moveColumn(draggedColumnKey, columnKey);
                              setDraggedColumnKey(null);
                            }}
                            onDragEnd={() => setDraggedColumnKey(null)}
                            className="d-flex align-items-center justify-content-between"
                            style={{
                              gap: 10,
                              cursor: 'grab',
                              border: '1px solid #e5e7eb',
                              borderRadius: 8,
                              padding: '9px 10px',
                              background: draggedColumnKey === columnKey ? '#f9fafb' : '#fff',
                            }}
                            title="Drag to reorder"
                          >
                            <span className="d-flex align-items-center" style={{ gap: 10 }}>
                              <input
                                type="checkbox"
                                checked={visibleColumnKeys.includes(columnKey)}
                                onClick={(event) => event.stopPropagation()}
                                onMouseDown={(event) => event.stopPropagation()}
                                onChange={(event) => toggleColumnVisibility(columnKey, event.target.checked)}
                                style={{ accentColor: '#991b1b' }}
                              />
                              <button
                                type="button"
                                onClick={() => toggleColumnVisibility(columnKey, !visibleColumnKeys.includes(columnKey))}
                                style={{ border: 'none', background: 'transparent', padding: 0, color: '#374151', fontSize: '0.88rem', fontWeight: 600, cursor: 'pointer', textAlign: 'left' }}
                              >
                                {COLUMN_LABELS[columnKey]}
                              </button>
                            </span>
                            <span style={{ color: '#9ca3af', fontSize: '1rem', lineHeight: 1 }}>::</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
                <div style={{ position: 'relative' }}>
                  <button
                    type="button"
                    onClick={() => {
                      setSortMenuOpen((open) => !open);
                      setColumnMenuOpen(false);
                    }}
                    style={{ background: '#fff', color: '#374151', border: '1px solid #d1d5db', borderRadius: 10, padding: '12px 18px', cursor: 'pointer', fontWeight: 700, minHeight: 46 }}
                  >
                    Sort
                  </button>
                  {sortMenuOpen && (
                    <div
                      style={{
                        position: 'absolute',
                        right: 0,
                        top: 'calc(100% + 8px)',
                        zIndex: 20,
                        width: 190,
                        background: '#fff',
                        border: '1px solid #e5e7eb',
                        borderRadius: 10,
                        boxShadow: '0 12px 28px rgba(15,23,42,0.14)',
                        padding: 8,
                      }}
                    >
                      {[
                        { key: 'fifo' as const, label: 'first to last' },
                        { key: 'lifo' as const, label: 'last to first' },
                      ].map((option) => (
                        <button
                          key={option.key}
                          type="button"
                          onClick={() => {
                            setSortOrder(option.key);
                            persistSortPreference(option.key);
                            setSortMenuOpen(false);
                            setPage(1);
                          }}
                          style={{
                            display: 'block',
                            width: '100%',
                            border: 'none',
                            borderRadius: 8,
                            background: sortOrder === option.key ? '#fef2f2' : '#fff',
                            color: sortOrder === option.key ? '#991b1b' : '#374151',
                            padding: '10px 12px',
                            textAlign: 'left',
                            cursor: 'pointer',
                            fontSize: '0.88rem',
                            fontWeight: 700,
                          }}
                        >
                          {option.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          <div className="bg-white mt-5" style={{ overflowX: 'auto', borderRadius: 16, border: '1px solid #e5e7eb' }}>
            <table className="w-100" style={{ minWidth: 860, borderCollapse: 'collapse' }}>
              <thead>
                <tr style={{ background: '#fafafa' }}>
                  {visibleTableColumns.map((column) => (
                    <th
                      key={column.key}
                      style={{ padding: '14px 18px', textAlign: 'left', fontSize: '0.8rem', fontWeight: 700, color: '#374151', borderBottom: '1px solid #e5e7eb', whiteSpace: 'nowrap' }}
                    >
                      {column.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {visibleTableColumns.length === 0 ? (
                  <tr>
                    <td colSpan={1} style={{ padding: 40, textAlign: 'center', color: '#6b7280', fontSize: '0.95rem' }}>
                      No columns selected.
                    </td>
                  </tr>
                ) : isLoading ? (
                  [...Array(6)].map((_, rowIndex) => (
                    <tr key={rowIndex}>
                      {visibleTableColumns.map((column, cellIndex) => (
                        <td key={cellIndex} style={{ padding: '16px 18px' }}>
                          <div style={{ height: 16, background: '#f3f4f6', borderRadius: 6, width: column.key === 'grievanceId' ? '70%' : '100%' }} />
                        </td>
                      ))}
                    </tr>
                  ))
                ) : displayItems.length === 0 ? (
                  <tr>
                    <td colSpan={visibleTableColumns.length || 1} style={{ padding: 40, textAlign: 'center', color: '#6b7280', fontSize: '0.95rem' }}>
                      No records match your filters.
                    </td>
                  </tr>
                ) : (
                  displayItems.map((item, idx) => (
                    <tr key={`${item.submissionId ?? 'item'}-${idx}`} style={{ background: idx % 2 === 0 ? '#fff' : '#fbfbfb' }}>
                      {visibleTableColumns.map((column) => (
                        <td
                          key={column.key}
                          style={{ padding: '16px 18px', borderBottom: '1px solid #f3f4f6', color: '#374151', fontSize: '0.9rem', verticalAlign: 'middle' }}
                        >
                          {column.render(item)}
                        </td>
                      ))}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {totalFilteredItems > DISPLAY_PAGE_SIZE && (
            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 12, alignItems: 'center', padding: '16px 0' }}>
              <div style={{ color: '#6b7280', fontSize: '0.9rem' }}>
                Showing {displayPageStart + 1} to {displayPageEnd} of {totalFilteredItems} records (Page {page} of {totalDisplayPages})
              </div>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                <button
                  onClick={() => setPage(1)}
                  disabled={page === 1}
                  style={{ borderRadius: 10, border: '1px solid #d1d5db', padding: '10px 14px', background: page === 1 ? '#f3f4f6' : '#fff', color: page === 1 ? '#9ca3af' : '#374151', cursor: page === 1 ? 'not-allowed' : 'pointer' }}
                >«</button>
                <button
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page === 1}
                  style={{ borderRadius: 10, border: '1px solid #d1d5db', padding: '10px 14px', background: page === 1 ? '#f3f4f6' : '#fff', color: page === 1 ? '#9ca3af' : '#374151', cursor: page === 1 ? 'not-allowed' : 'pointer' }}
                >Prev</button>
                {Array.from({ length: Math.min(5, totalDisplayPages) }, (_, i) => {
                  const start = Math.max(1, Math.min(page - 2, totalDisplayPages - 4));
                  const p = start + i;
                  if (p > totalDisplayPages) return null;
                  return (
                    <button
                      key={p}
                      onClick={() => setPage(p)}
                      style={{ borderRadius: 10, border: '1px solid', borderColor: p === page ? '#991b1b' : '#d1d5db', padding: '10px 14px', background: p === page ? '#991b1b' : '#fff', color: p === page ? '#fff' : '#374151', cursor: 'pointer' }}
                    >
                      {p}
                    </button>
                  );
                })}
                <button
                  onClick={() => setPage((p) => Math.min(totalDisplayPages, p + 1))}
                  disabled={page === totalDisplayPages}
                  style={{ borderRadius: 10, border: '1px solid #d1d5db', padding: '10px 14px', background: page === totalDisplayPages ? '#f3f4f6' : '#fff', color: page === totalDisplayPages ? '#9ca3af' : '#374151', cursor: page === totalDisplayPages ? 'not-allowed' : 'pointer' }}
                >Next</button>
                <button
                  onClick={() => setPage(totalDisplayPages)}
                  disabled={page === totalDisplayPages}
                  style={{ borderRadius: 10, border: '1px solid #d1d5db', padding: '10px 14px', background: page === totalDisplayPages ? '#f3f4f6' : '#fff', color: page === totalDisplayPages ? '#9ca3af' : '#374151', cursor: page === totalDisplayPages ? 'not-allowed' : 'pointer' }}
                >»</button>
              </div>
            </div>
          )}
        </section>
      </div>

      {timelineId && <TimelineModal submissionId={timelineId} onClose={() => setTimelineId(null)} />}
    </div>
  );
}
