"use client";

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from '@/navigation';
import apiClient from '@/lib/api-client';
import {
  useFbInbox,
  useFbTimeline,
  FbInboxItem,
  FbDynamicColumn,
  FbServiceOption,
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

type StaticColumnKey =
  | 'applicationId'
  | 'locality'
  | 'currentStatus'
  | 'currentRole'
  | 'ulbOfficial'
  | 'serviceLevelGuarantee'
  | 'action';

type MiddleSectionProps = {
  tabs: TabConfig[];
  visibleColumns: string[];
  statusFilter?: string;
  initialTab?: string;
  enabled: boolean;
};

type OrderedColumnDescriptor =
  | {
      key: string;
      label: string;
      kind: 'static';
      staticKey: StaticColumnKey;
    }
  | {
      key: string;
      label: string;
      kind: 'dynamic';
      fieldCode: string;
      options?: Array<{ label: string; value: string }>;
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
            ðŸ“‹ Timeline â€” Application #{submissionId}
          </h3>
          <button
            onClick={onClose}
            style={{ background: 'none', border: 'none', fontSize: '1.25rem', cursor: 'pointer', color: '#6b7280', lineHeight: 1 }}
          >âœ•</button>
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

function formatDate(value?: string | null) {
  if (!value) return 'â€”';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'â€”';
  return date.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

function daysRemaining(value?: string | null) {
  if (!value) return null;
  const target = new Date(value);
  if (Number.isNaN(target.getTime())) return null;
  return Math.ceil((target.getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24));
}

function formatDynamicFieldValue(value: unknown, options?: Array<{ label: string; value: string }>): string {
  if (value === null || value === undefined || value === '') return '-';
  if (typeof value === 'object') {
    if (Array.isArray(value)) {
      return value.length ? value.map((item) => formatDynamicFieldValue(item, options)).join(', ') : '-';
    }
    const maybeFile = value as { fileName?: string };
    return maybeFile.fileName || '-';
  }
  
  const stringValue = String(value);
  if (options && options.length > 0) {
    const matchedOption = options.find((opt) => String(opt.value) === stringValue);
    if (matchedOption) return matchedOption.label;
  }
  return stringValue;
}

function getFileDownloadMeta(value: unknown): { url: string; fileName: string } | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return null;
  }

  const fileValue = value as Record<string, unknown>;
  const urlCandidate =
    fileValue.fileUrl ||
    fileValue.filePath ||
    fileValue.url ||
    fileValue.path ||
    fileValue.location;
  const fileNameCandidate =
    fileValue.fileName || fileValue.name || fileValue.originalName || 'Download file';

  const rawUrl = typeof urlCandidate === 'string' ? urlCandidate.trim() : '';
  const fileName =
    typeof fileNameCandidate === 'string' && fileNameCandidate.trim()
      ? fileNameCandidate.trim()
      : 'Download file';

  if (!rawUrl) {
    return null;
  }

  const apiBase = String(process.env.NEXT_PUBLIC_API_URL || '').trim().replace(/\/+$/, '');
  const url =
    rawUrl.startsWith('http://') || rawUrl.startsWith('https://')
      ? rawUrl
      : apiBase
      ? `${apiBase}/${rawUrl.replace(/^\/+/, '')}`
      : rawUrl.startsWith('/')
      ? rawUrl
      : `/${rawUrl}`;

  return { url, fileName };
}

const STATIC_COLUMN_LABELS: Record<StaticColumnKey, string> = {
  applicationId: 'Application ID',
  locality: 'Locality',
  currentStatus: 'Current Status',
  currentRole: 'Current Role',
  ulbOfficial: 'ULB Official',
  serviceLevelGuarantee: 'Service level Guarantee',
  action: 'Action',
};

const DEFAULT_STATIC_COLUMNS: StaticColumnKey[] = [
  'applicationId',
  'ulbOfficial',
  'locality',
  'serviceLevelGuarantee',
  'currentStatus',
  'currentRole',
];

const STATIC_RENDER_ORDER: StaticColumnKey[] = [
  'applicationId',
  'ulbOfficial',
  'locality',
  'serviceLevelGuarantee',
  'currentStatus',
  'currentRole',
];

export function MiddleSection({ tabs, initialTab, enabled }: MiddleSectionProps) {
  const router = useRouter();
  const activeTab = initialTab || (tabs[0]?.key ?? 'pending');
  const [searchId, setSearchId] = useState('');
  const [mobileSearch, setMobileSearch] = useState('');
  const [assignMode, setAssignMode] = useState<'all' | 'me'>('me');
  const [subtype, setSubtype] = useState('');
  const [locality, setLocality] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [receivedDateSort, setReceivedDateSort] = useState<'desc' | 'asc'>('desc');
  const [statusSelections, setStatusSelections] = useState<string[]>([]);
  const [isColumnOrderModalOpen, setIsColumnOrderModalOpen] = useState(false);
  const [columnOrderDraft, setColumnOrderDraft] = useState<string[]>([]);
  const [visibleColumnsDraft, setVisibleColumnsDraft] = useState<string[]>([]);
  const [draggedColumnKey, setDraggedColumnKey] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [timelineId, setTimelineId] = useState<number | null>(null);
  const [allInboxItems, setAllInboxItems] = useState<FbInboxItem[] | null>(null);
  const [allServiceOptions, setAllServiceOptions] = useState<FbServiceOption[]>([]);
  const [allDynamicColumnsByService, setAllDynamicColumnsByService] = useState<Record<string, FbDynamicColumn[]>>({});
  const [allStaticColumnsByService, setAllStaticColumnsByService] = useState<Record<string, string[]>>({});

  const { data, isLoading } = useFbInbox({
    tab: assignMode === 'all' ? activeTab : 'pending',
    page: assignMode === 'me' ? 1 : page,
    limit: PAGE_SIZE,
    enabled,
  });

  const { data: forwardedData } = useFbInbox({
    tab: 'forwarded',
    page: assignMode === 'me' ? 1 : page,
    limit: PAGE_SIZE,
    enabled: assignMode === 'me' && enabled,
  });

  const allItems = useMemo<FbInboxItem[]>(() => data?.items ?? [], [data?.items]);
  const forwardedItems = useMemo<FbInboxItem[]>(
    () => forwardedData?.items ?? [],
    [forwardedData?.items],
  );
  const mergedMeItems = useMemo(() => {
    if (assignMode !== 'me') return allItems;
    const combined = [...allItems, ...forwardedItems];
    return Array.from(new Map(combined.map((item) => [item.submissionId, item])).values());
  }, [assignMode, allItems, forwardedItems]);

  useEffect(() => {
    if (assignMode !== 'all' || !enabled || !data || !tabs.length) {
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

        const mergedServiceOptions = Array.from(
          new Map(
            [...firstPageResponses, ...extraResponses]
              .flatMap((response) =>
                Array.isArray(response.data?.serviceOptions)
                  ? response.data.serviceOptions
                  : [],
              )
              .map((option) => [option.serviceId, option]),
          ).values(),
        ).sort((a, b) => a.serviceName.localeCompare(b.serviceName));

        const mergedDynamicColumnsByService = Object.assign(
          {},
          ...[...firstPageResponses, ...extraResponses].map(
            (response) => response.data?.dynamicColumnsByService || {},
          ),
        );
        const mergedStaticColumnsByService = Object.assign(
          {},
          ...[...firstPageResponses, ...extraResponses].map(
            (response) => response.data?.staticColumnsByService || {},
          ),
        );

        setAllInboxItems(deduplicatedItems);
        setAllServiceOptions(mergedServiceOptions);
        setAllDynamicColumnsByService(mergedDynamicColumnsByService);
        setAllStaticColumnsByService(mergedStaticColumnsByService);
      } catch {
        if (abortController.signal.aborted) return;
        setAllInboxItems(allItems);
      }
    }

    fetchAllInboxPages();

    return () => {
      abortController.abort();
    };
  }, [assignMode, allItems, data, enabled, tabs]);

  const items = assignMode === 'all' && allInboxItems ? allInboxItems : mergedMeItems;
  const serviceOptions = useMemo(() => {
    if (assignMode === 'all' && allServiceOptions.length > 0) {
      return allServiceOptions;
    }

    const merged = [
      ...(data?.serviceOptions || []),
      ...(forwardedData?.serviceOptions || []),
    ];

    if (merged.length > 0) {
      return Array.from(
        new Map(merged.map((option) => [option.serviceId, option])).values(),
      ).sort((a, b) => a.serviceName.localeCompare(b.serviceName));
    }

    return Array.from(
      new Map(
        items.map((item) => [
          item.serviceId,
          { serviceId: item.serviceId, serviceName: item.serviceName },
        ]),
      ).values(),
    ).sort((a, b) => a.serviceName.localeCompare(b.serviceName));
  }, [assignMode, allServiceOptions, data?.serviceOptions, forwardedData?.serviceOptions, items]);

  const dynamicColumnsByService = useMemo(() => {
    if (assignMode === 'all') {
      return allDynamicColumnsByService;
    }

    return {
      ...(data?.dynamicColumnsByService || {}),
      ...(forwardedData?.dynamicColumnsByService || {}),
    };
  }, [assignMode, allDynamicColumnsByService, data?.dynamicColumnsByService, forwardedData?.dynamicColumnsByService]);
  const staticColumnsByService = useMemo(() => {
    if (assignMode === 'all') {
      return allStaticColumnsByService;
    }

    return {
      ...(data?.staticColumnsByService || {}),
      ...(forwardedData?.staticColumnsByService || {}),
    };
  }, [assignMode, allStaticColumnsByService, data?.staticColumnsByService, forwardedData?.staticColumnsByService]);

  const selectedSubtype = subtype || serviceOptions[0]?.serviceId || '';
  const userDashboardPreference = useUserDashboardPreference(
    selectedSubtype || undefined,
    'fb-dashboard',
    enabled && !!selectedSubtype,
  );
  const saveUserDashboardPreference = useSaveUserDashboardPreference();
  const selectedDynamicColumns = useMemo(
    () =>
      selectedSubtype
        ? dynamicColumnsByService[selectedSubtype] || []
        : [],
    [dynamicColumnsByService, selectedSubtype],
  );
  const selectedStaticColumns = useMemo<StaticColumnKey[]>(() => {
    if (!selectedSubtype) {
      return DEFAULT_STATIC_COLUMNS;
    }

    const configuredColumns = staticColumnsByService[selectedSubtype];
    if (!Array.isArray(configuredColumns)) {
      return DEFAULT_STATIC_COLUMNS;
    }

    return configuredColumns
      .filter((column): column is StaticColumnKey => column in STATIC_COLUMN_LABELS)
      .filter((column) => column !== 'action');
  }, [selectedSubtype, staticColumnsByService]);
  const useDynamicColumns = Boolean(selectedSubtype && selectedDynamicColumns.length > 0);
  const visibleStaticColumnsOrdered = useMemo(
    () =>
      STATIC_RENDER_ORDER.filter((column) =>
        selectedStaticColumns.includes(column),
      ),
    [selectedStaticColumns],
  );
  const availableOrderedColumns = useMemo<OrderedColumnDescriptor[]>(
    () => [
      ...visibleStaticColumnsOrdered.map((column) => ({
        key: `static:${column}`,
        label: STATIC_COLUMN_LABELS[column],
        kind: 'static' as const,
        staticKey: column,
      })),
      ...(useDynamicColumns
        ? selectedDynamicColumns.map((column) => ({
            key: `dynamic:${column.fieldCode}`,
            label: column.customDisplayLabel || column.originalFieldLabel,
            kind: 'dynamic' as const,
            fieldCode: column.fieldCode,
            options: column.options,
          }))
        : []),
    ],
    [selectedDynamicColumns, useDynamicColumns, visibleStaticColumnsOrdered],
  );
  const savedColumnOrder = useMemo(
    () => userDashboardPreference.data?.columnOrder || [],
    [userDashboardPreference.data?.columnOrder],
  );
  const savedVisibleColumns = useMemo(
    () => userDashboardPreference.data?.visibleColumns || [],
    [userDashboardPreference.data?.visibleColumns],
  );
  const hasSavedDashboardPreference = Boolean(
    userDashboardPreference.data?.id || userDashboardPreference.data?.createdAt,
  );
  const orderedColumns = useMemo<OrderedColumnDescriptor[]>(() => {
    const availableByKey = new Map(
      availableOrderedColumns.map((column) => [column.key, column] as const),
    );
    const ordered = savedColumnOrder
      .map((key) => availableByKey.get(key))
      .filter((column): column is OrderedColumnDescriptor => Boolean(column));
    const missing = availableOrderedColumns.filter(
      (column) => !savedColumnOrder.includes(column.key),
    );
    return [...ordered, ...missing];
  }, [availableOrderedColumns, savedColumnOrder]);
  const visibleColumnKeys = useMemo(() => {
    if (!hasSavedDashboardPreference) {
      return orderedColumns.map((column) => column.key);
    }

    const allowed = new Set(orderedColumns.map((column) => column.key));
    const retainedVisibleColumns = savedVisibleColumns.filter((key) =>
      allowed.has(key),
    );
    const newColumns = orderedColumns
      .map((column) => column.key)
      .filter((key) => !savedColumnOrder.includes(key));

    return [...retainedVisibleColumns, ...newColumns];
  }, [hasSavedDashboardPreference, orderedColumns, savedVisibleColumns, savedColumnOrder]);
  const renderedColumns = useMemo(
    () => orderedColumns.filter((column) => visibleColumnKeys.includes(column.key)),
    [orderedColumns, visibleColumnKeys],
  );
  const tableHeaders = useMemo(
    () => [
      ...renderedColumns.map((column) => column.label),
      STATIC_COLUMN_LABELS.action,
    ],
    [renderedColumns],
  );
  const tableColumnCount = tableHeaders.length;

  const statusOptions = useMemo(() => {
    return Array.from(new Set(items.map((item) => item.statusLabel || item.status || 'Unknown'))).filter(Boolean).sort();
  }, [items]);

  const statusOptionCounts = useMemo(() => {
    const counts = new Map<string, number>();
    items.forEach((item) => {
      const key = String(item.statusLabel || item.status || 'Unknown');
      counts.set(key, (counts.get(key) || 0) + 1);
    });
    return counts;
  }, [items]);

  const subtypeOptions = useMemo(() => {
    return serviceOptions;
  }, [serviceOptions]);

  const localityOptions = useMemo(() => {
    return Array.from(new Set(items.map((item) => item.unitName || item.investorName || 'Unknown'))).filter(Boolean);
  }, [items]);

  const localityOptionCounts = useMemo(() => {
    const counts = new Map<string, number>();
    items.forEach((item) => {
      const key = String(item.unitName || item.investorName || 'Unknown');
      counts.set(key, (counts.get(key) || 0) + 1);
    });
    return counts;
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
    if (selectedSubtype) {
      result = result.filter((item) => item.serviceId === selectedSubtype);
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

    return [...result].sort((a, b) => {
      const aTime = a.receivedDate ? new Date(a.receivedDate).getTime() : 0;
      const bTime = b.receivedDate ? new Date(b.receivedDate).getTime() : 0;
      return receivedDateSort === 'asc' ? aTime - bTime : bTime - aTime;
    });
  }, [items, searchId, mobileSearch, selectedSubtype, locality, fromDate, toDate, statusSelections, receivedDateSort]);

  // Calculate display pagination
  const totalFilteredItems = filteredItems.length;
  const totalDisplayPages = Math.min(Math.max(1, Math.ceil(totalFilteredItems / DISPLAY_PAGE_SIZE)), MAX_PAGES);
  const displayPageStart = (page - 1) * DISPLAY_PAGE_SIZE;
  const displayPageEnd = Math.min(displayPageStart + DISPLAY_PAGE_SIZE, totalFilteredItems);
  const displayItems = filteredItems.slice(displayPageStart, displayPageEnd);

  const clearFilters = () => {
    setAssignMode('all');
    setSubtype('');
    setLocality('');
    setFromDate('');
    setToDate('');
    setReceivedDateSort('desc');
    setStatusSelections([]);
    setSearchId('');
    setMobileSearch('');
    setPage(1);
  };

  const moveDraftColumn = (index: number, direction: -1 | 1) => {
    setColumnOrderDraft((current) => {
      const targetIndex = index + direction;
      if (
        index < 0 ||
        targetIndex < 0 ||
        index >= current.length ||
        targetIndex >= current.length
      ) {
        return current;
      }

      const next = [...current];
      const [moved] = next.splice(index, 1);
      next.splice(targetIndex, 0, moved);
      return next;
    });
  };

  const openColumnOrderModal = () => {
    const nextOrder = orderedColumns.map((column) => column.key);
    setColumnOrderDraft(nextOrder);
    setVisibleColumnsDraft(visibleColumnKeys);
    setDraggedColumnKey(null);
    setIsColumnOrderModalOpen(true);
  };

  const handleDraftVisibilityToggle = (columnKey: string) => {
    setVisibleColumnsDraft((current) =>
      current.includes(columnKey)
        ? current.filter((key) => key !== columnKey)
        : [...current, columnKey],
    );
  };

  const handleColumnDrop = (targetKey: string) => {
    if (!draggedColumnKey || draggedColumnKey === targetKey) {
      return;
    }

    setColumnOrderDraft((current) => {
      const next = [...current];
      const fromIndex = next.indexOf(draggedColumnKey);
      const targetIndex = next.indexOf(targetKey);
      if (fromIndex === -1 || targetIndex === -1) {
        return current;
      }

      next.splice(fromIndex, 1);
      next.splice(targetIndex, 0, draggedColumnKey);
      return next;
    });
    setDraggedColumnKey(null);
  };

  const handleSaveColumnPreference = async () => {
    if (!selectedSubtype) {
      return;
    }

    const filteredVisibleColumns = columnOrderDraft.filter((key) =>
      visibleColumnsDraft.includes(key),
    );

    await saveUserDashboardPreference.mutateAsync({
      dashboardKey: 'fb-dashboard',
      serviceId: selectedSubtype,
      columnOrder: columnOrderDraft,
      visibleColumns: filteredVisibleColumns,
      sortOrder: userDashboardPreference.data?.sortOrder || null,
    });

    setIsColumnOrderModalOpen(false);
  };

  const renderStaticColumnCell = (
    column: StaticColumnKey,
    item: FbInboxItem,
    status: string,
    sStyle: { bg: string; color: string },
    days: number | null,
    slaBreached: boolean,
  ) => {
    switch (column) {
      case 'applicationId':
        return (
          <td
            key={`${item.submissionId}-applicationId`}
            style={{ padding: '16px 18px', borderBottom: '1px solid #f3f4f6' }}
          >
            <div
              style={{
                fontSize: '0.92rem',
                fontWeight: 700,
                color: '#991b1b',
              }}
            >
              PG-PGR-{item.submissionId}
            </div>
            <div
              style={{ marginTop: 4, fontSize: '0.82rem', color: '#6b7280' }}
            >
              {item.serviceName || 'Service name unavailable'}
            </div>
          </td>
        );
      case 'locality':
        return (
          <td
            key={`${item.submissionId}-locality`}
            style={{ padding: '16px 18px', borderBottom: '1px solid #f3f4f6' }}
          >
            <div
              style={{
                fontSize: '0.92rem',
                fontWeight: 600,
                color: '#111827',
              }}
            >
              {item.unitName || item.investorName || 'â€”'}
            </div>
            <div
              style={{ marginTop: 4, fontSize: '0.82rem', color: '#6b7280' }}
            >
              {formatDate(item.receivedDate)}
            </div>
          </td>
        );
      case 'currentStatus':
        return (
          <td
            key={`${item.submissionId}-currentStatus`}
            style={{ padding: '16px 18px', borderBottom: '1px solid #f3f4f6' }}
          >
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
                padding: '8px 12px',
                borderRadius: 999,
                background: sStyle.bg,
                color: sStyle.color,
                fontSize: '0.85rem',
                fontWeight: 700,
              }}
            >
              {status}
            </span>
          </td>
        );
      case 'currentRole':
        return (
          <td
            key={`${item.submissionId}-currentRole`}
            style={{
              padding: '16px 18px',
              borderBottom: '1px solid #f3f4f6',
              color: '#374151',
              fontSize: '0.9rem',
            }}
          >
            {item.processName || 'â€”'}
          </td>
        );
      case 'ulbOfficial':
        return (
          <td
            key={`${item.submissionId}-ulbOfficial`}
            style={{
              padding: '16px 18px',
              borderBottom: '1px solid #f3f4f6',
              color: '#374151',
              fontSize: '0.9rem',
            }}
          >
            {item.department || 'â€”'}
          </td>
        );
      case 'serviceLevelGuarantee':
        return (
          <td
            key={`${item.submissionId}-serviceLevelGuarantee`}
            style={{
              padding: '16px 18px',
              borderBottom: '1px solid #f3f4f6',
              display: 'flex',
              alignItems: 'center',
              gap: 12,
            }}
          >
            <div
              style={{
                minWidth: 16,
                minHeight: 16,
                borderRadius: '50%',
                display: 'grid',
                placeItems: 'center',
                color: '#fff',
                fontWeight: 700,
                background: slaBreached ? '#b91c1c' : '#15803d',
              }}
            >
              {days !== null ? Math.max(days, 0) : ''}
            </div>
            <div style={{ display: 'grid', gap: 4 }}>
              <div
                style={{
                  fontSize: '0.9rem',
                  fontWeight: 700,
                  color: slaBreached ? '#b91c1c' : '#15803d',
                }}
              >
                {slaBreached ? 'Breached' : 'On track'}
              </div>
              <div style={{ fontSize: '0.8rem', color: '#6b7280' }}>
                {item.dueAt ? formatDate(item.dueAt) : 'No deadline'}
              </div>
            </div>
          </td>
        );
      case 'action':
        return (
          <td
            key={`${item.submissionId}-action`}
            style={{ padding: '16px 18px', borderBottom: '1px solid #f3f4f6' }}
          >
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
          </td>
        );
      default:
        return null;
    }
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
              <label className="d-flex" style={{ alignItems: 'center', gap: 10, cursor: 'pointer' }}>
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
            <label style={{ display: 'block', marginBottom: 8, fontSize: '0.82rem', fontWeight: 700, color: '#374151' }}>Service Name</label>
            <select
              value={selectedSubtype}
              onChange={(e) => setSubtype(e.target.value)}
              className="w-100"
              style={{ borderRadius: 10, border: '1px solid #d1d5db', padding: '10px 12px', fontSize: '0.9rem', outline: 'none' }}
            >
              {subtypeOptions.map((option) => (
                <option key={option.serviceId} value={option.serviceId}>
                  {option.serviceName}
                </option>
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
                <option key={option} value={option}>
                  {option} {localityOptionCounts.get(option) ? `(${localityOptionCounts.get(option)})` : ''}
                </option>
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
          <div style={{ marginBottom: 18 }}>
            <label
              className="d-block"
              style={{ marginBottom: 8, fontSize: '0.82rem', fontWeight: 700, color: '#374151' }}
            >
              Sort by Received Date
            </label>
            <select
              value={receivedDateSort}
              onChange={(e) => {
                setReceivedDateSort(e.target.value === 'asc' ? 'asc' : 'desc');
                setPage(1);
              }}
              className="w-100"
              style={{ borderRadius: 10, border: '1px solid #d1d5db', padding: '10px 12px', fontSize: '0.9rem', outline: 'none' }}
            >
              <option value="desc">Newest first</option>
              <option value="asc">Oldest first</option>
            </select>
          </div>
          <hr></hr>
          <div>
            <div style={{ marginBottom: 10, fontSize: '0.82rem', fontWeight: 700, color: 'rgb(153, 27, 27)' }}>Application Status</div>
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
                  <span
                    className="d-inline-flex align-items-center"
                    style={{ color: '#374151', fontSize: '0.9rem', gap: 8 }}
                  >
                    <span>{option}</span>
                    {statusOptionCounts.get(option) ? (
                      <span
                        style={{
                          background:
                            (
                              STATUS_STYLE[String(option).toUpperCase()] || {
                                bg: '#f3f4f6',
                                color: '#374151',
                              }
                            ).bg,
                          color:
                            (
                              STATUS_STYLE[String(option).toUpperCase()] || {
                                bg: '#f3f4f6',
                                color: '#374151',
                              }
                            ).color,
                          borderRadius: 999,
                          padding: '4px 10px',
                          fontSize: '0.82rem',
                          fontWeight: 700,
                          lineHeight: 1.2,
                        }}
                      >
                        {statusOptionCounts.get(option)}
                      </span>
                    ) : null}
                  </span>
                </label>
              ))}
            </div>
          </div>
        </aside>
        <div className="mx-3 h-100" style={{ background: '#D8E2E1', width: 1 }}></div>
        <section className="w-100 d-grid" style={{ gap: 16 }}>
          <div className="d-flex justify-content-between align-items-center gap-3 flex-wrap">
            <div className="d-flex flex-wrap align-items-end gap-3 w-100">
              <div className="d-grid align-items-end" style={{ gridTemplateColumns: 'minmax(200px, 250px) minmax(200px, 250px) auto auto', gap: 10, maxWidth: 1020 }}>
                <div>
                  <label className="d-block" style={{ marginBottom: 6, fontWeight: 600, color: '#374151', fontSize: '0.82rem' }}>Application ID</label>
                  <input
                    value={searchId}
                    onChange={(e) => setSearchId(e.target.value)}
                    placeholder="Enter Application ID"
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
                <button
                  type="button"
                  onClick={openColumnOrderModal}
                  disabled={!selectedSubtype || availableOrderedColumns.length === 0}
                  style={{
                    borderRadius: 10,
                    border: '1px solid #d1d5db',
                    padding: '12px 16px',
                    fontSize: '0.9rem',
                    fontWeight: 700,
                    background:
                      !selectedSubtype || availableOrderedColumns.length === 0
                        ? '#f3f4f6'
                        : '#fff',
                    color:
                      !selectedSubtype || availableOrderedColumns.length === 0
                        ? '#9ca3af'
                        : '#374151',
                    cursor:
                      !selectedSubtype || availableOrderedColumns.length === 0
                        ? 'not-allowed'
                        : 'pointer',
                    minHeight: 46,
                    whiteSpace: 'nowrap',
                  }}
                >
                  Column Order
                </button>
              </div>
            </div>
          </div>

          <div className="bg-white mt-5" style={{ overflowX: 'auto', borderRadius: 16, border: '1px solid #e5e7eb' }}>
            <table className="w-100" style={{ minWidth: 860, borderCollapse: 'collapse' }}>
              <thead>
                <tr style={{ background: '#fafafa' }}>
                  {tableHeaders.map((heading) => (
                    <th
                      key={heading}
                      style={{ padding: '14px 18px', textAlign: 'left', fontSize: '0.8rem', fontWeight: 700, color: '#374151', borderBottom: '1px solid #e5e7eb', whiteSpace: 'nowrap' }}
                    >
                      {heading}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {isLoading ? (
                  [...Array(7)].map((_, rowIndex) => (
                    <tr key={rowIndex}>
                      {[...Array(tableColumnCount)].map((_, cellIndex) => (
                        <td key={cellIndex} style={{ padding: '16px 18px' }}>
                          <div style={{ height: 16, background: '#f3f4f6', borderRadius: 6, width: cellIndex === 0 ? '70%' : '100%' }} />
                        </td>
                      ))}
                    </tr>
                  ))
                ) : displayItems.length === 0 ? (
                  <tr>
                    <td colSpan={tableColumnCount} style={{ padding: 40, textAlign: 'center', color: '#6b7280', fontSize: '0.95rem' }}>
                      No records match your filters.
                    </td>
                  </tr>
                ) : (
                  displayItems.map((item, idx) => {
                    const status = item.statusLabel || item.status || '—';
                    const sStyle = STATUS_STYLE[String(item.status || status).toUpperCase()] ?? { bg: '#f3f4f6', color: '#374151' };
                    const days = daysRemaining(item.dueAt);
                    const slaBreached = item.slaBreached || (days !== null && days < 0);
                    return (
                      <tr key={`${item.submissionId ?? 'item'}-${idx}`} style={{ background: idx % 2 === 0 ? '#fff' : '#fbfbfb' }}>
                        {renderedColumns.map((column) =>
                          column.kind === 'static' ? (
                            renderStaticColumnCell(
                              column.staticKey,
                              item,
                              status,
                              sStyle,
                              days,
                              slaBreached,
                            )
                          ) : (
                            <td
                              key={`${item.submissionId}-${column.fieldCode}`}
                              style={{ padding: '16px 18px', borderBottom: '1px solid #f3f4f6' }}
                            >
                              {String(
                                selectedDynamicColumns.find(
                                  (dynamicColumn) =>
                                    dynamicColumn.fieldCode === column.fieldCode,
                                )?.inputType || '',
                              ).toLowerCase() === 'file' ? (
                                (() => {
                                  const fileMeta = getFileDownloadMeta(
                                    item.dynamicFields?.[column.fieldCode],
                                  );

                                  if (!fileMeta) {
                                    return (
                                      <div style={{ fontSize: '0.92rem', fontWeight: 600, color: '#111827' }}>
                                        -
                                      </div>
                                    );
                                  }

                                  return (
                                    <a
                                      href={fileMeta.url}
                                      target="_blank"
                                      rel="noreferrer"
                                      className="btn btn-sm btn-outline-primary"
                                      download
                                    >
                                      Download
                                    </a>
                                  );
                                })()
                              ) : (
                                <div style={{ fontSize: '0.92rem', fontWeight: 600, color: '#111827' }}>
                                  {formatDynamicFieldValue(
                                    item.dynamicFields?.[column.fieldCode],
                                    column.kind === 'dynamic' ? column.options : undefined
                                  )}
                                </div>
                              )}
                            </td>
                          ),
                        )}
                        {renderStaticColumnCell(
                          'action',
                          item,
                          status,
                          sStyle,
                          days,
                          slaBreached,
                        )}
                      </tr>
                    );
                  })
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
                >Â«</button>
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
                >Â»</button>
              </div>
            </div>
          )}
        </section>
      </div>

      {isColumnOrderModalOpen && (
        <div
          onClick={() => setIsColumnOrderModalOpen(false)}
          className="position-fixed d-flex align-items-center justify-content-center"
          style={{ inset: 0, background: 'rgba(0,0,0,0.45)', zIndex: 1000, padding: 16 }}
        >
          <div
            onClick={(event) => event.stopPropagation()}
            className="bg-white w-100 d-flex"
            style={{
              borderRadius: 12,
              maxWidth: 720,
              maxHeight: '85vh',
              flexDirection: 'column',
              boxShadow: '0 8px 32px rgba(0,0,0,0.18)',
            }}
          >
            <div
              className="d-flex align-items-center justify-content-between"
              style={{ padding: '14px 20px', borderBottom: '1px solid #e5e7eb' }}
            >
              <div>
                <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 700, color: '#111827' }}>
                  Column Order
                </h3>
                <p style={{ margin: '4px 0 0', fontSize: '0.85rem', color: '#6b7280' }}>
                  Drag to reorder columns and use the checkbox to show or hide them.
                </p>
              </div>
              <button
                onClick={() => setIsColumnOrderModalOpen(false)}
                style={{ background: 'none', border: 'none', fontSize: '1.25rem', cursor: 'pointer', color: '#6b7280', lineHeight: 1 }}
              >
                ×
              </button>
            </div>
            <div style={{ overflowY: 'auto', padding: '16px 20px' }}>
              <div className="d-grid" style={{ gap: 10 }}>
                {columnOrderDraft.map((columnKey, index) => {
                  const column = orderedColumns.find((item) => item.key === columnKey);
                  if (!column) {
                    return null;
                  }

                  return (
                    <div
                      key={column.key}
                      draggable
                      onDragStart={() => setDraggedColumnKey(column.key)}
                      onDragOver={(event) => event.preventDefault()}
                      onDrop={() => handleColumnDrop(column.key)}
                      className="d-flex align-items-center justify-content-between"
                      style={{
                        border: '1px solid #e5e7eb',
                        borderRadius: 10,
                        padding: '10px 12px',
                        background: draggedColumnKey === column.key ? '#f9fafb' : '#fff',
                        gap: 12,
                      }}
                    >
                      <div className="d-flex align-items-center" style={{ gap: 12 }}>
                        <span style={{ cursor: 'grab', color: '#6b7280', fontWeight: 700 }}>
                          ⋮⋮
                        </span>
                        <input
                          type="checkbox"
                          checked={visibleColumnsDraft.includes(column.key)}
                          onChange={() => handleDraftVisibilityToggle(column.key)}
                          style={{ accentColor: '#991b1b' }}
                        />
                        <span style={{ fontSize: '0.9rem', color: '#374151', fontWeight: 600 }}>
                          {column.label}
                        </span>
                      </div>
                      <div className="d-flex align-items-center" style={{ gap: 6 }}>
                        <button
                          type="button"
                          onClick={() => moveDraftColumn(index, -1)}
                          disabled={index === 0}
                          style={{
                            borderRadius: 8,
                            border: '1px solid #d1d5db',
                            padding: '4px 8px',
                            background: index === 0 ? '#f3f4f6' : '#fff',
                            color: index === 0 ? '#9ca3af' : '#374151',
                            cursor: index === 0 ? 'not-allowed' : 'pointer',
                            fontWeight: 700,
                          }}
                        >
                          Up
                        </button>
                        <button
                          type="button"
                          onClick={() => moveDraftColumn(index, 1)}
                          disabled={index === columnOrderDraft.length - 1}
                          style={{
                            borderRadius: 8,
                            border: '1px solid #d1d5db',
                            padding: '4px 8px',
                            background:
                              index === columnOrderDraft.length - 1 ? '#f3f4f6' : '#fff',
                            color:
                              index === columnOrderDraft.length - 1
                                ? '#9ca3af'
                                : '#374151',
                            cursor:
                              index === columnOrderDraft.length - 1
                                ? 'not-allowed'
                                : 'pointer',
                            fontWeight: 700,
                          }}
                        >
                          Down
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
            <div
              className="d-flex justify-content-end"
              style={{ padding: '14px 20px', borderTop: '1px solid #e5e7eb', gap: 10 }}
            >
              <button
                type="button"
                onClick={() => setIsColumnOrderModalOpen(false)}
                style={{
                  borderRadius: 10,
                  border: '1px solid #d1d5db',
                  padding: '10px 16px',
                  background: '#fff',
                  color: '#374151',
                  fontWeight: 700,
                }}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleSaveColumnPreference()}
                disabled={saveUserDashboardPreference.isPending}
                style={{
                  borderRadius: 10,
                  border: 'none',
                  padding: '10px 16px',
                  background: '#991b1b',
                  color: '#fff',
                  fontWeight: 700,
                }}
              >
                {saveUserDashboardPreference.isPending ? 'Saving...' : 'Save'}
              </button>
            </div>
          </div>
        </div>
      )}

      {timelineId && <TimelineModal submissionId={timelineId} onClose={() => setTimelineId(null)} />}
    </div>
  );
}

