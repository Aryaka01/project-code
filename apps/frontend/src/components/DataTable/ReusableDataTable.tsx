
'use client';

import { useState, useRef, useEffect, useMemo } from 'react';
import { ReusableDataTableProps, DataTableColumnConfig } from './types';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import styles from './ReusableDataTable.module.css';

/** Safely resolve nested fields using dot-notation */
const resolveField = (obj: any, path: string) => {
  if (!obj || !path) return undefined;
  return path.split('.').reduce((acc, key) => (acc == null ? acc : acc[key]), obj);
};

/** Collect all leaf values (strings/numbers/booleans/dates) for deep global search */
const collectLeafStrings = (obj: any): string[] => {
  const out: string[] = [];
  const visit = (val: any) => {
    if (val == null) return;
    if (Array.isArray(val)) {
      val.forEach(visit);
      return;
    }
    if (val instanceof Date) {
      out.push(val.toISOString());
      return;
    }
    if (typeof val === 'object') {
      Object.values(val).forEach(visit);
      return;
    }
    if (['string', 'number', 'boolean'].includes(typeof val)) {
      out.push(String(val));
    }
  };
  visit(obj);
  return out;
};

export const ReusableDataTable = <T extends { id: number | string }>({
  data,
  config,
  loading = false,
  selectedRows = [],
  onSelectionChange,
  onFiltersChange,
  onGlobalFilterChange,
  rowActions = [],
  externalFilters,
  externalGlobalFilter,
  getFilteredData,
}: ReusableDataTableProps<T>) => {
  const [globalFilter, setGlobalFilter] = useState('');
  const [filters, setFilters] = useState<any>({});

  // ✅ Sync with external filters
  useEffect(() => {
    if (externalFilters !== undefined) {
      setFilters(externalFilters);
    }
  }, [externalFilters]);

  // ✅ Sync with external global filter
  useEffect(() => {
    if (externalGlobalFilter !== undefined) {
      setGlobalFilter(externalGlobalFilter);
    }
  }, [externalGlobalFilter]);

  // Handle global filter change
  const handleGlobalFilterChangeLocal = (value: string) => {
    setGlobalFilter(value);
    onGlobalFilterChange?.(value);
  };

  // Render row actions
  const renderRowActions = (row: T) => {
    const visibleActions = rowActions.filter((action) => !action.visible || action.visible(row));
    if (visibleActions.length === 0) return null;

    // Color mapping
    const colorMap: Record<string, string> = {
      info: '#0d6efd',      // blue - Edit
      success: '#28a745',   // green - Activate
      warn: '#ffc107',      // yellow/orange - Deactivate
      warning: '#ffc107',
      error: '#dc3545',     // red - Delete
      danger: '#dc3545',
    };

    return (
      <div className="d-flex gap-3">
        {visibleActions.map((action, idx) => {
          const color = colorMap[action.severity || 'info'];
          return (
            <span
              key={`action-${String(row.id)}-${idx}`}
              onClick={() => action.onClick(row)}
              title={action.tooltip || action.label}
              style={{
                color: color,
                cursor: 'pointer',
                fontWeight: 500,
                fontSize: '0.9rem',
                transition: 'all 0.2s ease',
                padding: '2px 4px',
              }}
              onMouseEnter={(e) => {
                (e.currentTarget as HTMLElement).style.color = [
                  '#0056b3', '#207c1c', '#e0a100', '#bd2130'
                ][['info', 'success', 'warn', 'error'].indexOf(action.severity || 'info')];
                (e.currentTarget as HTMLElement).style.textDecoration = 'underline';
              }}
              onMouseLeave={(e) => {
                (e.currentTarget as HTMLElement).style.color = color;
                (e.currentTarget as HTMLElement).style.textDecoration = 'none';
              }}
            >
              {action.label}
            </span>
          );
        })}
      </div>
    );
  };

  // Apply filters to data
  const filteredData = useMemo((): T[] => {
    let filtered = [...data];

    // Apply global filter
    if (globalFilter && globalFilter.trim() !== '') {
      const search = globalFilter.toLowerCase();
      filtered = filtered.filter((item) => {
        if (config.globalFilterFields && config.globalFilterFields.length > 0) {
          return config.globalFilterFields.some((f) => {
            const v = resolveField(item, String(f));
            return String(v ?? '').toLowerCase().includes(search);
          });
        }
        // Deep search across all leaf values
        const leafs = collectLeafStrings(item);
        return leafs.some((s) => s.toLowerCase().includes(search));
      });
    }

    // Apply column filters
    Object.entries(filters).forEach(([field, value]) => {
      if (value !== null && value !== undefined && value !== '') {
        filtered = filtered.filter((item) => {
          const raw = resolveField(item, field);
          if (raw == null) return false;

          const col = config.columns.find((c) => String(c.field) === field);
          // For select filters, default to 'equals'
          const matchMode = col?.filterType === 'select' ? 'equals' : col?.filterMatchMode ?? 'contains';

          // Date exact match (compare yyyy-mm-dd with date part before 'T')
          if (col?.filterType === 'date') {
            const itemDateString = String(raw).split('T')[0];
            return itemDateString === String(value);
          }

          // Boolean equality
          if (typeof value === 'boolean') {
            return raw === value;
          }
          if (value === 'true' || value === 'false') {
            return String(raw) === value;
          }

          const itemStr = String(raw).toLowerCase();
          const filterStr = String(value).toLowerCase();

          switch (matchMode) {
            case 'equals':
              return itemStr === filterStr;
            case 'startsWith':
              return itemStr.startsWith(filterStr);
            case 'contains':
            default:
              return itemStr.includes(filterStr);
          }
        });
      }
    });

    return filtered;
  }, [data, globalFilter, filters, config]);

  // Bubble filtered data up if needed (e.g., for exports)
  useEffect(() => {
    if (!getFilteredData) return;
    getFilteredData(filteredData);
  }, [filteredData, getFilteredData]);

  // Pagination
  const rowsPerPage = config.rows || 10;
  const [currentPage, setCurrentPage] = useState(1);
  const totalPages = Math.ceil(filteredData.length / rowsPerPage);
  const paginatedData = useMemo(() => {
    const start = (currentPage - 1) * rowsPerPage;
    const end = start + rowsPerPage;
    return filteredData.slice(start, end);
  }, [filteredData, currentPage, rowsPerPage]);

  const EY_YELLOW = '#FFE600';

  return (
    <div className="card">
      {/* Header with search */}
      {config.showHeader !== false && (
        <div className="card-header bg-light border-0 py-3">
          <div className="d-flex justify-content-between align-items-center">
            <div className="input-group" style={{ maxWidth: '300px' }}>
              <span className="input-group-text bg-white border">
                <i className="bi bi-search"></i>
              </span>
              <input
                type="text"
                className="form-control border"
                placeholder="Search..."
                value={globalFilter}
                onChange={(e) => handleGlobalFilterChangeLocal(e.target.value)}
              />
            </div>
          </div>
        </div>
      )}

      {/* Table */}
      <div className="table-responsive">
        {loading ? (
          <div className="d-flex justify-content-center align-items-center p-5">
            <div className="spinner-border text-primary" role="status">
              <span className="visually-hidden">Loading...</span>
            </div>
          </div>
        ) : paginatedData.length > 0 ? (
          <table className={`table table-hover mb-0 align-middle ${styles.tableHeader}`}>
            <thead style={{ backgroundColor: '#f8f9fa' }}>
              <tr style={{ borderBottom: `2px solid ${EY_YELLOW}` }}>
                {config.selectable && (
                  <th style={{ width: config.selectionColumnWidth || '50px' }} className="ps-3">
                    <input
                      type="checkbox"
                      className="form-check-input"
                      checked={selectedRows.length === paginatedData.length && paginatedData.length > 0}
                      onChange={(e) => {
                        if (e.target.checked) {
                          onSelectionChange?.([...selectedRows, ...paginatedData]);
                        } else {
                          onSelectionChange?.(selectedRows.filter(row => !paginatedData.find(d => String(d.id) === String(row.id))));
                        }
                      }}
                    />
                  </th>
                )}
                {config.columns.map((column) => (
                  <th
                    key={String(column.field)}
                    style={{ width: column.width || 'auto' }}
                    className="py-3 text-uppercase small fw-bold text-dark"
                  >
                    {column.header}
                  </th>
                ))}
                {rowActions.length > 0 && (
                  <th className="py-3 text-uppercase small fw-bold text-dark">Actions</th>
                )}
              </tr>
            </thead>
            <tbody>
              {paginatedData.map((row) => (
                <tr key={String(row.id)} className={styles.eyRowHover}>
                  {config.selectable && (
                    <td className="ps-3">
                      <input
                        type="checkbox"
                        className="form-check-input"
                        checked={selectedRows.some(r => String(r.id) === String(row.id))}
                        onChange={(e) => {
                          if (e.target.checked) {
                            onSelectionChange?.([...selectedRows, row]);
                          } else {
                            onSelectionChange?.(selectedRows.filter(r => String(r.id) !== String(row.id)));
                          }
                        }}
                      />
                    </td>
                  )}
                  {config.columns.map((column) => {
                    const value = resolveField(row, String(column.field));
                    const display = column.body ? column.body(row) : value ?? '—';

                    return (
                      <td key={`${String(row.id)}-${String(column.field)}`} className="small">
                        {display}
                      </td>
                    );
                  })}
                  {rowActions.length > 0 && (
                    <td>{renderRowActions(row)}</td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <div className="text-center py-5 text-muted">
            <p>{config.emptyMessage || 'No records found.'}</p>
          </div>
        )}
      </div>

      {/* Pagination */}
      {config.paginator !== false && totalPages > 1 && (
        <div className="card-footer bg-light border-top py-3">
          <div className="d-flex justify-content-between align-items-center">
            <small className="text-muted">
              Showing {paginatedData.length > 0 ? (currentPage - 1) * rowsPerPage + 1 : 0} to{' '}
              {Math.min(currentPage * rowsPerPage, filteredData.length)} of {filteredData.length}
            </small>
            <div className="btn-group" role="group">
              <button
                className="btn btn-sm btn-outline-secondary"
                onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                disabled={currentPage === 1}
              >
                <ChevronLeft size={16} />
              </button>
              <button className="btn btn-sm btn-light" disabled>
                Page {currentPage} of {totalPages}
              </button>
              <button
                className="btn btn-sm btn-outline-secondary"
                onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                disabled={currentPage === totalPages}
              >
                <ChevronRight size={16} />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
