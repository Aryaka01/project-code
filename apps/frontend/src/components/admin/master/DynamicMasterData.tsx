'use client';

import { useRef, useState, useMemo, useCallback } from 'react';
import { Button } from 'primereact/button';
import { Dialog } from 'primereact/dialog';
import { Toast } from 'primereact/toast';
import { Tag } from 'primereact/tag';
import { Toolbar } from 'primereact/toolbar';
import { InputText } from 'primereact/inputtext';
import { Dropdown } from 'primereact/dropdown';
import { InputSwitch } from 'primereact/inputswitch';
import { ProgressBar } from 'primereact/progressbar';
import { useSearchParams } from 'next/navigation';
import {
  useMasterDefinitions,
  useMasterColumns,
  useMasterData,
  useCreateMasterData,
  useUpdateMasterData,
  useDeleteMasterData,
  useImportMasterData,
  MasterColumnDefinition,
  MasterData,
} from '@/hooks/master/useDynamicMaster';

export const DynamicMasterData = () => {
  const searchParams = useSearchParams();
  const initialMasterId = Number(searchParams.get('masterId')) || 0;

  const { data: definitions = [] } = useMasterDefinitions();
  const [selectedMasterId, setSelectedMasterId] = useState<number>(initialMasterId);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [searchInput, setSearchInput] = useState('');

  const { data: columns = [] } = useMasterColumns(selectedMasterId);
  const { data: result, isLoading } = useMasterData(selectedMasterId, { page, limit: 20, search });
  const rows = result?.data || [];
  const total = result?.total || 0;

  const createMutation = useCreateMasterData();
  const updateMutation = useUpdateMasterData();
  const deleteMutation = useDeleteMasterData();
  const importMutation = useImportMasterData();

  const toastRef = useRef<Toast>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [showDialog, setShowDialog] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formData, setFormData] = useState<Record<string, any>>({});
  const [importResult, setImportResult] = useState<any>(null);
  const [showImportResult, setShowImportResult] = useState(false);

  const masterOptions = useMemo(
    () => definitions.map((d) => ({ label: `${d.name} (${d.code})`, value: d.id })),
    [definitions]
  );

  const selectedMaster = useMemo(
    () => definitions.find((d) => d.id === selectedMasterId),
    [definitions, selectedMasterId]
  );

  const listableColumns = useMemo(() => columns.filter((c) => c.is_listable), [columns]);

  const openAdd = useCallback(() => {
    const init: Record<string, any> = {};
    columns.forEach((c) => { init[c.column_key] = c.default_value || ''; });
    setFormData(init);
    setEditingId(null);
    setShowDialog(true);
  }, [columns]);

  const handleEdit = useCallback((row: MasterData) => {
    setFormData({ ...row.data });
    setEditingId(row.id);
    setShowDialog(true);
  }, []);

  const handleDelete = useCallback(
    async (row: MasterData) => {
      if (!confirm('Delete this row?')) return;
      try {
        await deleteMutation.mutateAsync(row.id);
        toastRef.current?.show({ severity: 'success', summary: 'Deleted', detail: 'Row deleted' });
      } catch (e: any) {
        toastRef.current?.show({ severity: 'error', summary: 'Error', detail: e.response?.data?.message || 'Delete failed' });
      }
    },
    [deleteMutation]
  );

  const handleSubmit = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      try {
        if (editingId) {
          await updateMutation.mutateAsync({ id: editingId, data: { data: formData } });
          toastRef.current?.show({ severity: 'success', summary: 'Updated', detail: 'Row updated' });
        } else {
          await createMutation.mutateAsync({ master_id: selectedMasterId, data: formData });
          toastRef.current?.show({ severity: 'success', summary: 'Created', detail: 'Row added' });
        }
        setShowDialog(false);
      } catch (e: any) {
        const msg = e.response?.data?.message;
        toastRef.current?.show({ severity: 'error', summary: 'Validation Error', detail: Array.isArray(msg) ? msg.join(', ') : msg || 'Save failed' });
      }
    },
    [formData, editingId, selectedMasterId, createMutation, updateMutation]
  );

  const handleFileImport = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file || !selectedMasterId) return;
      try {
        const result = await importMutation.mutateAsync({ masterId: selectedMasterId, file });
        setImportResult(result);
        setShowImportResult(true);
        toastRef.current?.show({
          severity: result.failed === 0 ? 'success' : 'warn',
          summary: 'Import Done',
          detail: `${result.success} success, ${result.failed} failed`,
        });
      } catch (e: any) {
        toastRef.current?.show({ severity: 'error', summary: 'Import Error', detail: e.response?.data?.message || 'Import failed' });
      }
      if (fileRef.current) fileRef.current.value = '';
    },
    [selectedMasterId, importMutation]
  );

  const renderField = (col: MasterColumnDefinition) => {
    const val = formData[col.column_key] ?? '';
    const label = <label className="form-label fw-semibold small">{col.column_label}{col.is_required && <span className="text-danger"> *</span>}</label>;

    if (col.data_type === 'BOOLEAN') {
      return (
        <div key={col.column_key} className="col-md-6">
          {label}
          <div>
            <InputSwitch checked={!!val} onChange={(e) => setFormData(p => ({ ...p, [col.column_key]: e.value }))} />
          </div>
        </div>
      );
    }
    if (col.data_type === 'SELECT' && col.options) {
      const opts = col.options as any;
      const selectOpts = opts.source === 'STATIC'
        ? (opts.items || []).map((i: any) => ({ label: i.label, value: i.value }))
        : [];
      return (
        <div key={col.column_key} className="col-md-6">
          {label}
          <Dropdown value={val} options={selectOpts}
            onChange={(e) => setFormData(p => ({ ...p, [col.column_key]: e.value }))}
            placeholder={col.placeholder || `Select ${col.column_label}`}
            className="w-100" />
          {opts.source === 'MASTER' && (
            <small className="text-muted">Master reference: {opts.master_code}</small>
          )}
        </div>
      );
    }

    return (
      <div key={col.column_key} className="col-md-6">
        {label}
        <InputText
          value={String(val)}
          type={col.data_type === 'NUMBER' ? 'number' : col.data_type === 'DATE' ? 'date' : 'text'}
          onChange={(e) => setFormData(p => ({ ...p, [col.column_key]: e.target.value }))}
          placeholder={col.placeholder || col.column_label}
          className="w-100"
          required={col.is_required}
        />
      </div>
    );
  };

  const totalPages = Math.ceil(total / 20);

  return (
    <div className="p-4">
      <Toast ref={toastRef} />
      <h1 className="h3 mb-1">Master Data</h1>
      <p className="text-muted small mb-3">Column definitions ke basis par dynamically generated form — actual data yahan fill karo.</p>

      {/* Master selector + toolbar */}
      <div className="d-flex align-items-center gap-3 mb-3 flex-wrap">
        <Dropdown value={selectedMasterId} options={masterOptions}
          onChange={(e) => { setSelectedMasterId(e.value); setPage(1); setSearch(''); setSearchInput(''); }}
          placeholder="Select Master" style={{ minWidth: 280 }} filter />
        {selectedMaster && (
          <Tag value={`${total} rows`} severity="info" />
        )}
        <div className="ms-auto d-flex gap-2">
          <div className="d-flex gap-1">
            <InputText value={searchInput} onChange={(e) => setSearchInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && (setSearch(searchInput), setPage(1))}
              placeholder="Search..." style={{ width: 180 }} />
            <Button icon="pi pi-search" severity="secondary" onClick={() => { setSearch(searchInput); setPage(1); }} />
            {search && <Button icon="pi pi-times" severity="secondary" outlined onClick={() => { setSearch(''); setSearchInput(''); setPage(1); }} />}
          </div>
          <Button label="Import CSV" icon="pi pi-upload" severity="info" outlined
            disabled={!selectedMasterId || !selectedMaster?.allow_import}
            onClick={() => fileRef.current?.click()} loading={importMutation.isPending} />
          <Button label="Add Row" icon="pi pi-plus" severity="success"
            disabled={!selectedMasterId || columns.length === 0} onClick={openAdd} />
        </div>
      </div>

      <input ref={fileRef} type="file" accept=".csv" className="d-none" onChange={handleFileImport} />

      {selectedMasterId && columns.length === 0 && !isLoading && (
        <div className="alert alert-warning">
          <i className="pi pi-exclamation-triangle me-2" />
          No columns defined yet. <a href={`/admin/dynamic-master/columns?masterId=${selectedMasterId}`}>Define columns first →</a>
        </div>
      )}

      {/* Dynamic Table */}
      {selectedMasterId && columns.length > 0 && (
        <div className="card border-0 shadow-sm">
          <div className="table-responsive">
            <table className="table table-hover table-striped mb-0 small">
              <thead className="table-light">
                <tr>
                  <th style={{ width: 60 }}>ID</th>
                  {listableColumns.map((c) => <th key={c.column_key}>{c.column_label}</th>)}
                  <th style={{ width: 80 }}>Status</th>
                  <th style={{ width: 100 }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {isLoading ? (
                  <tr><td colSpan={listableColumns.length + 3} className="text-center py-4">
                    <i className="pi pi-spin pi-spinner me-2" />Loading...
                  </td></tr>
                ) : rows.length === 0 ? (
                  <tr><td colSpan={listableColumns.length + 3} className="text-center py-5 text-muted">
                    No data found
                  </td></tr>
                ) : rows.map((row) => (
                  <tr key={row.id}>
                    <td><code className="text-muted">{row.id.toString().slice(-6)}</code></td>
                    {listableColumns.map((c) => (
                      <td key={c.column_key}>
                        {c.data_type === 'BOOLEAN'
                          ? <Tag value={row.data[c.column_key] ? 'Yes' : 'No'} severity={row.data[c.column_key] ? 'success' : 'secondary'} />
                          : String(row.data[c.column_key] ?? '—')}
                      </td>
                    ))}
                    <td><Tag value={row.is_active ? 'Active' : 'Inactive'} severity={row.is_active ? 'success' : 'danger'} /></td>
                    <td>
                      <div className="d-flex gap-1">
                        <Button icon="pi pi-pencil" severity="info" text size="small" onClick={() => handleEdit(row)} tooltip="Edit" />
                        <Button icon="pi pi-trash" severity="danger" text size="small" onClick={() => handleDelete(row)} tooltip="Delete" />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {/* Pagination */}
          {totalPages > 1 && (
            <div className="d-flex align-items-center justify-content-between px-3 py-2 border-top small">
              <span className="text-muted">Showing {(page - 1) * 20 + 1}–{Math.min(page * 20, total)} of {total}</span>
              <div className="d-flex gap-1">
                <Button icon="pi pi-chevron-left" text size="small" disabled={page === 1} onClick={() => setPage(p => p - 1)} />
                <span className="px-2 py-1">Page {page} of {totalPages}</span>
                <Button icon="pi pi-chevron-right" text size="small" disabled={page === totalPages} onClick={() => setPage(p => p + 1)} />
              </div>
            </div>
          )}
        </div>
      )}

      {/* Add/Edit Dialog — dynamically generated from column defs */}
      <Dialog visible={showDialog} onHide={() => setShowDialog(false)}
        header={editingId ? 'Edit Row' : `Add Row — ${selectedMaster?.name}`}
        modal style={{ width: '560px' }}>
        <form onSubmit={handleSubmit}>
          <div className="row g-3">
            {columns.map(renderField)}
            <div className="col-12 d-flex gap-2 pt-1">
              <Button label={editingId ? 'Update' : 'Save Row'} icon="pi pi-check" type="submit"
                loading={createMutation.isPending || updateMutation.isPending} className="flex-grow-1" />
              <Button label="Cancel" icon="pi pi-times" severity="secondary" type="button"
                onClick={() => setShowDialog(false)} />
            </div>
          </div>
        </form>
      </Dialog>

      {/* Import Result Dialog */}
      <Dialog visible={showImportResult} onHide={() => setShowImportResult(false)}
        header="Import Result" modal style={{ width: '480px' }}>
        {importResult && (
          <div>
            <div className="row g-3 mb-3">
              <div className="col-6">
                <div className="text-center p-3 bg-success bg-opacity-10 rounded">
                  <div className="fs-2 fw-bold text-success">{importResult.success}</div>
                  <div className="small text-muted">Rows imported</div>
                </div>
              </div>
              <div className="col-6">
                <div className="text-center p-3 bg-danger bg-opacity-10 rounded">
                  <div className="fs-2 fw-bold text-danger">{importResult.failed}</div>
                  <div className="small text-muted">Rows failed</div>
                </div>
              </div>
            </div>
            {importResult.errors?.length > 0 && (
              <div className="border rounded p-2" style={{ maxHeight: 200, overflowY: 'auto' }}>
                {importResult.errors.map((e: any, i: number) => (
                  <div key={i} className="small text-danger border-bottom py-1">
                    Row {e.row}: {Array.isArray(e.error) ? e.error.join(', ') : e.error}
                  </div>
                ))}
              </div>
            )}
            <Button label="Close" className="w-100 mt-3" onClick={() => setShowImportResult(false)} />
          </div>
        )}
      </Dialog>
    </div>
  );
};
