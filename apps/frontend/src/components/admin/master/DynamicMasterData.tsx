'use client';

import { useRef, useState, useMemo, useCallback } from 'react';
import { Button } from 'primereact/button';
import { Dialog } from 'primereact/dialog';
import { Toast } from 'primereact/toast';
import { Tag } from 'primereact/tag';
import { InputText } from 'primereact/inputtext';
import { InputSwitch } from 'primereact/inputswitch';
import { Dropdown } from 'primereact/dropdown';
import { InputNumber } from 'primereact/inputnumber';
import { Calendar } from 'primereact/calendar';
import {
  useMasterDefinitions,
  useMasterData,
  useCreateMasterData,
  useUpdateMasterData,
  useDeleteMasterData,
  useToggleMasterData,
  MasterDefinition,
  MasterData,
  ExtraField,
} from '@/hooks/master/useDynamicMaster';

export const DynamicMasterData = () => {
  const toastRef = useRef<Toast>(null);
  const [selectedDefId, setSelectedDefId] = useState<number>(0);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [showDialog, setShowDialog] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formData, setFormData] = useState<Record<string, any>>({ name: '', abbr: '' });

  const { data: definitions = [] } = useMasterDefinitions();
  const selectedDef = useMemo(() => definitions.find((d) => d.id === selectedDefId), [definitions, selectedDefId]);
  const extraFields: ExtraField[] = selectedDef?.json_definition?.extra_fields || [];

  const { data: dataPage, isLoading } = useMasterData(selectedDefId, { search, page, limit: 20 });
  const createMutation = useCreateMasterData();
  const updateMutation = useUpdateMasterData();
  const deleteMutation = useDeleteMasterData();
  const toggleMutation = useToggleMasterData();

  const defOptions = useMemo(
    () => definitions.map((d) => ({
      label: d.name,
      value: d.id,
      parent: d.parent?.name,
    })),
    [definitions]
  );

  const openAdd = () => {
    const init: Record<string, any> = { name: '', abbr: '' };
    extraFields.forEach((f) => { init[f.key] = f.type === 'boolean' ? false : ''; });
    setFormData(init);
    setEditingId(null);
    setShowDialog(true);
  };

  const openEdit = useCallback((row: MasterData) => {
    setFormData({
      name: row.name,
      abbr: row.abbr || '',
      ...(row.json_definition || {}),
    });
    setEditingId(row.id);
    setShowDialog(true);
  }, []);

  const handleDelete = useCallback(async (row: MasterData) => {
    if (!confirm(`Delete "${row.name}"?`)) return;
    try {
      await deleteMutation.mutateAsync(row.id);
      toastRef.current?.show({ severity: 'success', summary: 'Deleted', detail: `"${row.name}" deleted` });
    } catch (e: any) {
      toastRef.current?.show({ severity: 'error', summary: 'Error', detail: e.response?.data?.message || 'Delete failed' });
    }
  }, [deleteMutation]);

  const handleToggle = useCallback(async (row: MasterData) => {
    try {
      await toggleMutation.mutateAsync(row.id);
    } catch {
      toastRef.current?.show({ severity: 'error', summary: 'Error', detail: 'Toggle failed' });
    }
  }, [toggleMutation]);

  const handleSubmit = useCallback(async (e: React.FormEvent) => {
    e.preventDefault();
    const { name, abbr, ...rest } = formData;
    const payload = {
      name,
      abbr: abbr || undefined,
      master_definition_id: selectedDefId,
      json_definition: extraFields.length > 0 ? rest : undefined,
    };
    try {
      if (editingId) {
        await updateMutation.mutateAsync({ id: editingId, data: payload });
        toastRef.current?.show({ severity: 'success', summary: 'Updated', detail: `"${name}" updated` });
      } else {
        await createMutation.mutateAsync(payload);
        toastRef.current?.show({ severity: 'success', summary: 'Created', detail: `"${name}" added` });
      }
      setShowDialog(false);
    } catch (e: any) {
      toastRef.current?.show({ severity: 'error', summary: 'Error', detail: e.response?.data?.message || 'Save failed' });
    }
  }, [formData, editingId, selectedDefId, extraFields, createMutation, updateMutation]);

  const renderField = (field: ExtraField) => {
    const val = formData[field.key];
    const set = (v: any) => setFormData(p => ({ ...p, [field.key]: v }));
    switch (field.type) {
      case 'number':
        return <InputNumber value={val} onValueChange={(e) => set(e.value)} className="w-100" />;
      case 'date':
        return <Calendar value={val ? new Date(val) : null} onChange={(e) => set(e.value)} className="w-100" dateFormat="dd/mm/yy" />;
      case 'boolean':
        return (
          <div className="d-flex align-items-center gap-2 pt-1">
            <InputSwitch checked={!!val} onChange={(e) => set(e.value)} />
            <span className="small text-muted">{val ? 'Yes' : 'No'}</span>
          </div>
        );
      case 'select':
        const opts = (field.options || []).map((o) => ({ label: o.label, value: o.value }));
        return <Dropdown value={val} options={opts} onChange={(e) => set(e.value)} className="w-100" placeholder="Select..." />;
      default:
        return <InputText value={val || ''} onChange={(e) => set(e.target.value)} className="w-100" />;
    }
  };

  const totalPages = dataPage ? Math.ceil(dataPage.total / 20) : 1;

  return (
    <div className="p-4">
      <Toast ref={toastRef} />

      <div className="d-flex justify-content-between align-items-start mb-4">
        <div>
          <h1 className="h3 mb-1">Master Data</h1>
          <p className="text-muted small mb-0">
            Select a master type and manage its records.
          </p>
        </div>
      </div>

      {/* Master selector */}
      <div className="card border-0 shadow-sm p-3 mb-4">
        <div className="row g-3 align-items-end">
          <div className="col-md-5">
            <label className="form-label fw-semibold small text-muted">SELECT MASTER TYPE</label>
            <Dropdown
              value={selectedDefId || null}
              options={defOptions}
              onChange={(e) => { setSelectedDefId(e.value); setPage(1); setSearch(''); }}
              placeholder="Choose a master (e.g. Country, State...)"
              className="w-100" filter
              itemTemplate={(opt) => (
                <div>
                  <div className="fw-semibold">{opt.label}</div>
                  {opt.parent && <div className="text-muted" style={{ fontSize: '0.72rem' }}>under {opt.parent}</div>}
                </div>
              )}
            />
          </div>
          {selectedDefId > 0 && (
            <>
              <div className="col-md-4">
                <label className="form-label fw-semibold small text-muted">SEARCH</label>
                <span className="p-input-icon-left w-100">
                  <i className="pi pi-search" />
                  <InputText value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }}
                    placeholder={`Search ${selectedDef?.name}...`} className="w-100" />
                </span>
              </div>
              <div className="col-md-3">
                <Button label={`Add ${selectedDef?.name}`} icon="pi pi-plus" severity="success"
                  className="w-100" onClick={openAdd} />
              </div>
            </>
          )}
        </div>
      </div>

      {/* No master selected */}
      {!selectedDefId && (
        <div className="text-center py-5 text-muted">
          <i className="pi pi-arrow-up fs-2 d-block mb-2" />
          Select a master type above to view and manage its records
        </div>
      )}

      {/* Data table */}
      {selectedDefId > 0 && (
        <div className="card border-0 shadow-sm">
          <div className="card-header bg-white d-flex justify-content-between align-items-center py-3">
            <span className="fw-semibold">
              <i className="pi pi-table me-2 text-primary" />
              {selectedDef?.name} Records
            </span>
            <span className="badge bg-primary rounded-pill">{dataPage?.total ?? 0} total</span>
          </div>
          <div className="table-responsive">
            <table className="table table-hover mb-0">
              <thead className="table-light">
                <tr>
                  <th className="px-3 py-2" style={{ width: 50 }}>#</th>
                  <th className="px-3 py-2">Code</th>
                  <th className="px-3 py-2">Name</th>
                  <th className="px-3 py-2">Abbreviation</th>
                  {extraFields.map((f) => (
                    <th key={f.key} className="px-3 py-2">{f.label}</th>
                  ))}
                  <th className="px-3 py-2">Status</th>
                  <th className="px-3 py-2">Actions</th>
                </tr>
              </thead>
              <tbody>
                {isLoading && (
                  <tr><td colSpan={5 + extraFields.length} className="text-center py-4 text-muted">Loading...</td></tr>
                )}
                {!isLoading && (dataPage?.data?.length ?? 0) === 0 && (
                  <tr>
                    <td colSpan={5 + extraFields.length} className="text-center py-5 text-muted">
                      <i className="pi pi-inbox fs-2 d-block mb-2" />
                      No records found. Click "Add {selectedDef?.name}" to add one.
                    </td>
                  </tr>
                )}
                {Array.isArray(dataPage?.data) && dataPage?.data?.map((row, idx) => (
                  <tr key={row.id}>
                    <td className="px-3 py-2 text-muted small">{(page - 1) * 20 + idx + 1}</td>
                    <td className="px-3 py-2">
                      <code className="bg-light px-2 py-1 rounded text-primary small">{row.code}</code>
                    </td>
                    <td className="px-3 py-2 fw-semibold">{row.name}</td>
                    <td className="px-3 py-2 text-muted">{row.abbr || '—'}</td>
                    {extraFields.map((f) => (
                      <td key={f.key} className="px-3 py-2">
                        {row.json_definition?.[f.key] !== undefined && row.json_definition?.[f.key] !== ''
                          ? f.type === 'boolean'
                            ? <div className="d-flex align-items-center gap-2">
                                {row.json_definition[f.key] ? (
                                  <>
                                    <CheckCircle size={14} style={{ color: '#28a745' }} />
                                    <span style={{ color: '#28a745', fontWeight: 600 }}>Yes</span>
                                  </>
                                ) : (
                                  <>
                                    <XCircle size={14} style={{ color: '#dc3545' }} />
                                    <span style={{ color: '#dc3545', fontWeight: 600 }}>No</span>
                                  </>
                                )}
                              </div>
                            : String(row.json_definition[f.key])
                          : <span className="text-muted small">—</span>}
                      </td>
                    ))}
                    <td className="px-3 py-2">
                      <InputSwitch checked={row.is_active} onChange={() => handleToggle(row)} />
                    </td>
                    <td className="px-3 py-2">
                      <div className="d-flex gap-1">
                        <Button icon="pi pi-pencil" severity="info" size="small" rounded text
                          tooltip="Edit" onClick={() => openEdit(row)} />
                        <Button icon="pi pi-trash" severity="danger" size="small" rounded text
                          tooltip="Delete" onClick={() => handleDelete(row)} />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="card-footer bg-white d-flex justify-content-between align-items-center py-2">
              <span className="text-muted small">
                Page {page} of {totalPages} — {dataPage?.total} records
              </span>
              <div className="d-flex gap-1">
                <Button icon="pi pi-chevron-left" size="small" outlined disabled={page === 1}
                  onClick={() => setPage(p => p - 1)} />
                <Button icon="pi pi-chevron-right" size="small" outlined disabled={page >= totalPages}
                  onClick={() => setPage(p => p + 1)} />
              </div>
            </div>
          )}
        </div>
      )}

      {/* Add/Edit Dialog */}
      <Dialog visible={showDialog} onHide={() => setShowDialog(false)}
        header={editingId ? `Edit ${selectedDef?.name}` : `Add New ${selectedDef?.name}`}
        modal style={{ width: '480px' }}
        contentStyle={{ overflowY: 'auto', maxHeight: 'calc(90vh - 130px)' }}>
        <form onSubmit={handleSubmit}>
          <div className="row g-3">
            <div className="col-8">
              <label className="form-label fw-semibold">Name <span className="text-danger">*</span></label>
              <InputText value={formData.name || ''} onChange={(e) => setFormData(p => ({ ...p, name: e.target.value }))}
                placeholder={`Enter ${selectedDef?.name} name`} className="w-100" required />
            </div>
            <div className="col-4">
              <label className="form-label fw-semibold">Abbr.</label>
              <InputText value={formData.abbr || ''} onChange={(e) => setFormData(p => ({ ...p, abbr: e.target.value }))}
                placeholder="Short form" className="w-100" />
            </div>

            {/* Extra fields */}
            {extraFields.length > 0 && (
              <>
                <div className="col-12">
                  <hr className="my-1" />
                  <small className="text-muted text-uppercase fw-semibold">Additional Details</small>
                </div>
                {extraFields.map((field) => (
                  <div key={field.key} className="col-12">
                    <label className="form-label fw-semibold">
                      {field.label}
                      {field.required && <span className="text-danger ms-1">*</span>}
                    </label>
                    {renderField(field)}
                  </div>
                ))}
              </>
            )}

            <div className="col-12 d-flex gap-2 pt-1">
              <Button label={editingId ? 'Save Changes' : `Add ${selectedDef?.name}`} icon="pi pi-check"
                type="submit" loading={createMutation.isPending || updateMutation.isPending} className="flex-grow-1" />
              <Button label="Cancel" icon="pi pi-times" severity="secondary" type="button"
                onClick={() => setShowDialog(false)} />
            </div>
          </div>
        </form>
      </Dialog>
    </div>
  );
};
