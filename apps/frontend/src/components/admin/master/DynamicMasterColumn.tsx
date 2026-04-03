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
import { InputTextarea } from 'primereact/inputtextarea';
import { useSearchParams } from 'next/navigation';
import {
  useMasterDefinitions,
  useMasterColumns,
  useCreateMasterColumn,
  useUpdateMasterColumn,
  useDeleteMasterColumn,
  MasterColumnDefinition,
} from '@/hooks/master/useDynamicMaster';
import { ReusableDataTable } from '@/components/DataTable/ReusableDataTable';
import { ReusableDataTableConfig, RowAction } from '@/components/DataTable/types';

const DATA_TYPES = [
  { label: 'TEXT', value: 'TEXT' },
  { label: 'NUMBER', value: 'NUMBER' },
  { label: 'BOOLEAN', value: 'BOOLEAN' },
  { label: 'DATE', value: 'DATE' },
  { label: 'SELECT', value: 'SELECT' },
  { label: 'MULTI_SELECT', value: 'MULTI_SELECT' },
  { label: 'FILE', value: 'FILE' },
];

const TYPE_COLORS: Record<string, any> = {
  TEXT: 'success', NUMBER: 'info', BOOLEAN: 'warning',
  DATE: 'secondary', SELECT: 'danger', MULTI_SELECT: 'danger', FILE: null,
};

const emptyForm = {
  column_key: '', column_label: '', data_type: 'TEXT',
  is_required: false, is_unique: false, is_searchable: false,
  is_listable: true, is_filterable: false, display_order: 0,
  default_value: '', placeholder: '',
  options_source: 'NONE' as 'NONE' | 'STATIC' | 'MASTER',
  static_options: '',
  master_code: '', value_col: 'id', label_col: 'name', filter_by: '',
};

export const DynamicMasterColumn = () => {
  const searchParams = useSearchParams();
  const initialMasterId = Number(searchParams.get('masterId')) || 0;

  const { data: definitions = [] } = useMasterDefinitions();
  const [selectedMasterId, setSelectedMasterId] = useState<number>(initialMasterId);
  const { data: columns = [], isLoading } = useMasterColumns(selectedMasterId);
  const createMutation = useCreateMasterColumn();
  const updateMutation = useUpdateMasterColumn();
  const deleteMutation = useDeleteMasterColumn();

  const toastRef = useRef<Toast>(null);
  const [showDialog, setShowDialog] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [formData, setFormData] = useState({ ...emptyForm });

  const masterOptions = useMemo(
    () => definitions.map((d) => ({ label: `${d.name} (${d.code})`, value: d.id })),
    [definitions]
  );

  const selectedMaster = useMemo(
    () => definitions.find((d) => d.id === selectedMasterId),
    [definitions, selectedMasterId]
  );

  const tableConfig: ReusableDataTableConfig<MasterColumnDefinition> = useMemo(
    () => ({
      columns: [
        { field: 'display_order', header: '#', width: '5%', filterType: 'none' },
        {
          field: 'column_key',
          header: 'Key',
          width: '14%',
          filterType: 'text',
          body: (row) => <code className="bg-light px-2 py-1 rounded small">{row.column_key}</code>,
        },
        { field: 'column_label', header: 'Label', width: '16%', filterType: 'text' },
        {
          field: 'data_type',
          header: 'Type',
          width: '12%',
          filterType: 'none',
          body: (row) => <Tag value={row.data_type} severity={TYPE_COLORS[row.data_type]} />,
        },
        {
          field: 'is_required',
          header: 'Required',
          width: '9%',
          filterType: 'none',
          body: (row) => row.is_required ? <Tag value="Yes" severity="danger" /> : <span className="text-muted small">—</span>,
        },
        {
          field: 'is_searchable',
          header: 'Searchable',
          width: '10%',
          filterType: 'none',
          body: (row) => row.is_searchable ? <Tag value="Yes" severity="success" /> : <span className="text-muted small">—</span>,
        },
        {
          field: 'options',
          header: 'Reference',
          width: '18%',
          filterType: 'none',
          body: (row) => {
            if (!row.options) return <span className="text-muted small">—</span>;
            const o = row.options as any;
            return o.source === 'MASTER'
              ? <Tag value={`→ ${o.master_code}`} severity="warning" />
              : <Tag value="Static list" severity="info" />;
          },
        },
      ],
      dataKey: 'id',
      rows: 20,
      rowsPerPageOptions: [10, 20, 50],
      globalFilterFields: ['column_key', 'column_label'],
      selectable: false,
      paginator: true,
      stripedRows: true,
      showGridlines: true,
      emptyMessage: 'No columns defined yet. Add the first column.',
    }),
    []
  );

  const rowActions: RowAction<MasterColumnDefinition>[] = useMemo(
    () => [
      {
        icon: 'pi pi-pencil', label: 'Edit', severity: 'info', tooltip: 'Edit',
        onClick: (row) => handleEdit(row),
      },
      {
        icon: 'pi pi-trash', label: 'Delete', severity: 'danger', tooltip: 'Delete',
        onClick: (row) => handleDelete(row),
      },
    ],
    []
  );

  const handleEdit = useCallback((row: MasterColumnDefinition) => {
    const opts = row.options as any;
    setFormData({
      column_key: row.column_key,
      column_label: row.column_label,
      data_type: row.data_type,
      is_required: row.is_required,
      is_unique: row.is_unique,
      is_searchable: row.is_searchable,
      is_listable: row.is_listable,
      is_filterable: row.is_filterable,
      display_order: row.display_order,
      default_value: row.default_value || '',
      placeholder: row.placeholder || '',
      options_source: !opts ? 'NONE' : opts.source,
      static_options: opts?.source === 'STATIC' ? JSON.stringify(opts.items || []) : '',
      master_code: opts?.master_code || '',
      value_col: opts?.value_col || 'id',
      label_col: opts?.label_col || 'name',
      filter_by: opts?.filter_by || '',
    });
    setEditingId(row.id);
    setShowDialog(true);
  }, []);

  const handleDelete = useCallback(
    async (row: MasterColumnDefinition) => {
      if (!confirm(`Delete column "${row.column_label}"?`)) return;
      try {
        await deleteMutation.mutateAsync(row.id);
        toastRef.current?.show({ severity: 'success', summary: 'Deleted', detail: `Column deleted` });
      } catch (e: any) {
        toastRef.current?.show({ severity: 'error', summary: 'Error', detail: e.response?.data?.message || 'Delete failed' });
      }
    },
    [deleteMutation]
  );

  const buildOptions = () => {
    if (formData.options_source === 'NONE') return undefined;
    if (formData.options_source === 'STATIC') {
      try {
        const items = JSON.parse(formData.static_options);
        return { source: 'STATIC', items };
      } catch { return { source: 'STATIC', items: [] }; }
    }
    return {
      source: 'MASTER',
      master_code: formData.master_code,
      value_col: formData.value_col,
      label_col: formData.label_col,
      ...(formData.filter_by && { filter_by: formData.filter_by }),
    };
  };

  const handleSubmit = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      if (!selectedMasterId) return;
      const payload = {
        master_id: selectedMasterId,
        column_key: formData.column_key,
        column_label: formData.column_label,
        data_type: formData.data_type,
        is_required: formData.is_required,
        is_unique: formData.is_unique,
        is_searchable: formData.is_searchable,
        is_listable: formData.is_listable,
        is_filterable: formData.is_filterable,
        display_order: formData.display_order,
        default_value: formData.default_value || undefined,
        placeholder: formData.placeholder || undefined,
        options: buildOptions(),
      };
      try {
        if (editingId) {
          await updateMutation.mutateAsync({ id: editingId, data: payload });
          toastRef.current?.show({ severity: 'success', summary: 'Updated', detail: 'Column updated' });
        } else {
          await createMutation.mutateAsync(payload);
          toastRef.current?.show({ severity: 'success', summary: 'Created', detail: 'Column added' });
        }
        setShowDialog(false);
        setFormData({ ...emptyForm });
        setEditingId(null);
      } catch (e: any) {
        toastRef.current?.show({ severity: 'error', summary: 'Error', detail: e.response?.data?.message || 'Save failed' });
      }
    },
    [formData, editingId, selectedMasterId, createMutation, updateMutation]
  );

  const needsOptions = formData.data_type === 'SELECT' || formData.data_type === 'MULTI_SELECT';

  return (
    <div className="p-4">
      <Toast ref={toastRef} />
      <h1 className="h3 mb-1">Column Definition</h1>
      <p className="text-muted small mb-3">Har master ke liye columns define karo — type, required, searchable, aur reference.</p>

      <div className="d-flex align-items-center gap-3 mb-3">
        <div style={{ minWidth: 280 }}>
          <Dropdown value={selectedMasterId} options={masterOptions}
            onChange={(e) => setSelectedMasterId(e.value)}
            placeholder="Select Master" className="w-100" filter />
        </div>
        {selectedMaster && (
          <Tag value={selectedMaster.is_system ? '🔒 System' : '✏ Custom'} severity={selectedMaster.is_system ? 'warning' : 'info'} />
        )}
        <Button label="Add Column" icon="pi pi-plus" severity="success" disabled={!selectedMasterId}
          onClick={() => { setFormData({ ...emptyForm }); setEditingId(null); setShowDialog(true); }} />
      </div>

      {selectedMasterId ? (
        <ReusableDataTable<MasterColumnDefinition>
          data={columns} config={tableConfig} loading={isLoading} rowActions={rowActions}
        />
      ) : (
        <div className="text-center py-5 text-muted">
          <i className="pi pi-arrow-up fs-4 mb-2 d-block" />
          Select a master from the dropdown above
        </div>
      )}

      <Dialog visible={showDialog} onHide={() => setShowDialog(false)}
        header={editingId ? 'Edit Column' : `Add Column — ${selectedMaster?.name}`}
        modal style={{ width: '580px' }}>
        <form onSubmit={handleSubmit}>
          <div className="row g-3">
            <div className="col-md-6">
              <label className="form-label fw-semibold">Column Key <span className="text-danger">*</span></label>
              <InputText value={formData.column_key}
                onChange={(e) => setFormData(p => ({ ...p, column_key: e.target.value }))}
                placeholder="e.g. state_id" className="w-100" required disabled={!!editingId} />
              <small className="text-muted">snake_case. JSONB mein yahi key hogi.</small>
            </div>
            <div className="col-md-6">
              <label className="form-label fw-semibold">Label <span className="text-danger">*</span></label>
              <InputText value={formData.column_label}
                onChange={(e) => setFormData(p => ({ ...p, column_label: e.target.value }))}
                placeholder="e.g. State" className="w-100" required />
            </div>
            <div className="col-md-6">
              <label className="form-label fw-semibold">Data Type <span className="text-danger">*</span></label>
              <Dropdown value={formData.data_type} options={DATA_TYPES}
                onChange={(e) => setFormData(p => ({ ...p, data_type: e.value }))}
                className="w-100" />
            </div>
            <div className="col-md-3">
              <label className="form-label fw-semibold">Order</label>
              <InputText type="number" value={String(formData.display_order)}
                onChange={(e) => setFormData(p => ({ ...p, display_order: Number(e.target.value) }))}
                className="w-100" />
            </div>
            <div className="col-md-3">
              <label className="form-label fw-semibold">Default</label>
              <InputText value={formData.default_value}
                onChange={(e) => setFormData(p => ({ ...p, default_value: e.target.value }))}
                className="w-100" />
            </div>

            {/* Flags */}
            <div className="col-12">
              <div className="bg-light rounded p-2 d-flex flex-wrap gap-3">
                {([
                  ['is_required', 'Required'],
                  ['is_unique', 'Unique'],
                  ['is_searchable', 'Searchable'],
                  ['is_listable', 'Listable'],
                  ['is_filterable', 'Filterable'],
                ] as [keyof typeof formData, string][]).map(([key, label]) => (
                  <div key={key} className="d-flex align-items-center gap-2">
                    <InputSwitch checked={formData[key] as boolean}
                      onChange={(e) => setFormData(p => ({ ...p, [key]: e.value }))} />
                    <span className="small">{label}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Options config — only for SELECT / MULTI_SELECT */}
            {needsOptions && (
              <>
                <div className="col-12">
                  <label className="form-label fw-semibold">Options Source</label>
                  <Dropdown value={formData.options_source}
                    options={[{ label: 'None', value: 'NONE' }, { label: 'Static List', value: 'STATIC' }, { label: 'Master Reference', value: 'MASTER' }]}
                    onChange={(e) => setFormData(p => ({ ...p, options_source: e.value }))}
                    className="w-100" />
                </div>
                {formData.options_source === 'STATIC' && (
                  <div className="col-12">
                    <label className="form-label fw-semibold">Items (JSON Array)</label>
                    <InputTextarea value={formData.static_options} rows={3}
                      onChange={(e) => setFormData(p => ({ ...p, static_options: e.target.value }))}
                      placeholder='[{"value":"URBAN","label":"Urban"},{"value":"RURAL","label":"Rural"}]'
                      className="w-100" />
                  </div>
                )}
                {formData.options_source === 'MASTER' && (
                  <div className="col-12 row g-2">
                    <div className="col-4">
                      <label className="form-label small fw-semibold">Master Code</label>
                      <InputText value={formData.master_code}
                        onChange={(e) => setFormData(p => ({ ...p, master_code: e.target.value.toUpperCase() }))}
                        placeholder="STATE" className="w-100" />
                    </div>
                    <div className="col-3">
                      <label className="form-label small fw-semibold">Value Col</label>
                      <InputText value={formData.value_col}
                        onChange={(e) => setFormData(p => ({ ...p, value_col: e.target.value }))}
                        className="w-100" />
                    </div>
                    <div className="col-3">
                      <label className="form-label small fw-semibold">Label Col</label>
                      <InputText value={formData.label_col}
                        onChange={(e) => setFormData(p => ({ ...p, label_col: e.target.value }))}
                        className="w-100" />
                    </div>
                    <div className="col-2">
                      <label className="form-label small fw-semibold">Filter By</label>
                      <InputText value={formData.filter_by}
                        onChange={(e) => setFormData(p => ({ ...p, filter_by: e.target.value }))}
                        placeholder="state_id" className="w-100" />
                    </div>
                  </div>
                )}
              </>
            )}

            <div className="col-12 d-flex gap-2 pt-1">
              <Button label={editingId ? 'Update' : 'Add Column'} icon="pi pi-check" type="submit"
                loading={createMutation.isPending || updateMutation.isPending} className="flex-grow-1" />
              <Button label="Cancel" icon="pi pi-times" severity="secondary" type="button"
                onClick={() => setShowDialog(false)} />
            </div>
          </div>
        </form>
      </Dialog>
    </div>
  );
};
