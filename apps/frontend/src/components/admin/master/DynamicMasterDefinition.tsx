'use client';

import { useRef, useState, useMemo, useCallback } from 'react';
import { Button } from 'primereact/button';
import { Dialog } from 'primereact/dialog';
import { Toast } from 'primereact/toast';
import { Tag } from 'primereact/tag';
import { Toolbar } from 'primereact/toolbar';
import { InputText } from 'primereact/inputtext';
import { InputTextarea } from 'primereact/inputtextarea';
import { Dropdown } from 'primereact/dropdown';
import { InputSwitch } from 'primereact/inputswitch';
import { Badge } from 'primereact/badge';
import { useRouter } from 'next/navigation';
import { useLocale } from 'next-intl';
import {
  useMasterDefinitions,
  useCreateMasterDefinition,
  useUpdateMasterDefinition,
  useDeleteMasterDefinition,
  useToggleMasterDefinition,
  MasterDefinition,
} from '@/hooks/master/useDynamicMaster';
import { ReusableDataTable } from '@/components/DataTable/ReusableDataTable';
import { ReusableDataTableConfig, RowAction } from '@/components/DataTable/types';

const emptyForm = {
  name: '',
  code: '',
  description: '',
  icon: 'bi-table',
  is_active: true,
  is_system: false,
  allow_import: true,
  display_order: 0,
  tenant_id: null as number | null,
};

export const DynamicMasterDefinition = () => {
  const locale = useLocale();
  const router = useRouter();
  const { data: masters = [], isLoading } = useMasterDefinitions();
  const createMutation = useCreateMasterDefinition();
  const updateMutation = useUpdateMasterDefinition();
  const deleteMutation = useDeleteMasterDefinition();
  const toggleMutation = useToggleMasterDefinition();

  const toastRef = useRef<Toast>(null);
  const [showDialog, setShowDialog] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [formData, setFormData] = useState({ ...emptyForm });

  const tableConfig: ReusableDataTableConfig<MasterDefinition> = useMemo(
    () => ({
      columns: [
        { field: 'id', header: 'ID', width: '5%', filterType: 'none' },
        {
          field: 'name',
          header: 'Master Name',
          width: '20%',
          filterType: 'text',
          body: (row) => (
            <div className="d-flex align-items-center gap-2">
              <i className={`${row.icon || 'bi-table'} text-primary`} />
              <span className="fw-semibold">{row.name}</span>
              {row.is_system && <Badge value="System" severity="warning" />}
            </div>
          ),
        },
        {
          field: 'code',
          header: 'Code',
          width: '12%',
          filterType: 'text',
          body: (row) => <code className="bg-light px-2 py-1 rounded small">{row.code}</code>,
        },
        {
          field: 'tenant_id',
          header: 'Scope',
          width: '10%',
          filterType: 'none',
          body: (row) =>
            row.tenant_id ? (
              <Tag value={`Tenant #${row.tenant_id}`} severity="info" />
            ) : (
              <Tag value="Global" severity="success" />
            ),
        },
        {
          field: '_count' as any,
          header: 'Columns / Rows',
          width: '14%',
          filterType: 'none',
          body: (row) => (
            <span className="small text-muted">
              <b className="text-primary">{row._count?.columns ?? 0}</b> cols &nbsp;·&nbsp;
              <b className="text-success">{row._count?.data ?? 0}</b> rows
            </span>
          ),
        },
        {
          field: 'is_active',
          header: 'Status',
          width: '9%',
          filterType: 'select',
          filterOptions: [{ label: 'Active', value: true }, { label: 'Inactive', value: false }],
          body: (row) => (
            <Tag value={row.is_active ? 'Active' : 'Inactive'} severity={row.is_active ? 'success' : 'danger'} />
          ),
        },
      ],
      dataKey: 'id',
      rows: 15,
      rowsPerPageOptions: [10, 15, 25, 50],
      globalFilterFields: ['name', 'code'],
      selectable: false,
      paginator: true,
      stripedRows: true,
      showGridlines: true,
      emptyMessage: 'No master definitions found.',
    }),
    []
  );

  const rowActions: RowAction<MasterDefinition>[] = useMemo(
    () => [
      {
        icon: 'pi pi-list',
        label: 'Columns',
        severity: 'info',
        tooltip: 'Manage Columns',
        onClick: (row) => router.push(`/${locale}/admin/dynamic-master/columns?masterId=${row.id}`),
      },
      {
        icon: 'pi pi-database',
        label: 'Data',
        severity: 'success',
        tooltip: 'View Data',
        onClick: (row) => router.push(`/${locale}/admin/dynamic-master/data?masterId=${row.id}`),
      },
      {
        icon: 'pi pi-pencil',
        label: 'Edit',
        severity: 'secondary',
        tooltip: 'Edit',
        onClick: (row) => handleEdit(row),
        visible: (row) => !row.is_system,
      },
      {
        icon: 'pi pi-eye',
        label: 'Toggle',
        severity: row => row.is_active ? 'warn' : 'success',
        tooltip: 'Toggle Active',
        onClick: (row) => handleToggle(row),
        visible: (row) => !row.is_system,
      },
      {
        icon: 'pi pi-trash',
        label: 'Delete',
        severity: 'danger',
        tooltip: 'Delete',
        onClick: (row) => handleDelete(row),
        visible: (row) => !row.is_system,
      },
    ],
    [locale, router]
  );

  const handleEdit = useCallback((row: MasterDefinition) => {
    setFormData({
      name: row.name,
      code: row.code,
      description: row.description || '',
      icon: row.icon || 'bi-table',
      is_active: row.is_active,
      is_system: row.is_system,
      allow_import: row.allow_import,
      display_order: row.display_order,
      tenant_id: row.tenant_id,
    });
    setEditingId(row.id);
    setShowDialog(true);
  }, []);

  const handleDelete = useCallback(
    async (row: MasterDefinition) => {
      if (!confirm(`Delete "${row.name}"? This will also delete all columns and data.`)) return;
      try {
        await deleteMutation.mutateAsync(row.id);
        toastRef.current?.show({ severity: 'success', summary: 'Deleted', detail: `${row.name} deleted` });
      } catch (e: any) {
        toastRef.current?.show({ severity: 'error', summary: 'Error', detail: e.response?.data?.message || 'Delete failed' });
      }
    },
    [deleteMutation]
  );

  const handleToggle = useCallback(
    async (row: MasterDefinition) => {
      try {
        await toggleMutation.mutateAsync(row.id);
        toastRef.current?.show({ severity: 'success', summary: 'Updated', detail: `${row.name} status changed` });
      } catch {
        toastRef.current?.show({ severity: 'error', summary: 'Error', detail: 'Toggle failed' });
      }
    },
    [toggleMutation]
  );

  const handleSubmit = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      try {
        const payload = { ...formData, code: formData.code.toUpperCase() };
        if (editingId) {
          await updateMutation.mutateAsync({ id: editingId, data: payload });
          toastRef.current?.show({ severity: 'success', summary: 'Updated', detail: 'Master definition updated' });
        } else {
          await createMutation.mutateAsync(payload);
          toastRef.current?.show({ severity: 'success', summary: 'Created', detail: 'Master definition created' });
        }
        setShowDialog(false);
        setFormData({ ...emptyForm });
        setEditingId(null);
      } catch (e: any) {
        toastRef.current?.show({ severity: 'error', summary: 'Error', detail: e.response?.data?.message || 'Save failed' });
      }
    },
    [formData, editingId, createMutation, updateMutation]
  );

  return (
    <div className="p-4">
      <Toast ref={toastRef} />
      <div className="mb-3">
        <h1 className="h3 mb-1">Dynamic Master Definitions</h1>
        <p className="text-muted small mb-3">Masters ka blueprint — naam, code, aur tenant define karo. Columns agle step mein.</p>
        <Toolbar
          left={
            <Button label="Add Master" icon="pi pi-plus" severity="success"
              onClick={() => { setFormData({ ...emptyForm }); setEditingId(null); setShowDialog(true); }} />
          }
          right={
            <div className="d-flex gap-2">
              <Button label="Column Setup" icon="pi pi-list" severity="info" outlined
                onClick={() => router.push(`/${locale}/admin/dynamic-master/columns`)} />
              <Button label="Master Data" icon="pi pi-database" severity="secondary" outlined
                onClick={() => router.push(`/${locale}/admin/dynamic-master/data`)} />
            </div>
          }
        />
      </div>

      <ReusableDataTable<MasterDefinition>
        data={masters}
        config={tableConfig}
        loading={isLoading}
        rowActions={rowActions}
      />

      <Dialog visible={showDialog} onHide={() => setShowDialog(false)}
        header={editingId ? 'Edit Master Definition' : 'Add Master Definition'}
        modal style={{ width: '520px' }}>
        <form onSubmit={handleSubmit}>
          <div className="row g-3">
            <div className="col-md-8">
              <label className="form-label fw-semibold">Master Name <span className="text-danger">*</span></label>
              <InputText value={formData.name} onChange={(e) => setFormData(p => ({ ...p, name: e.target.value }))}
                placeholder="e.g. District Master" className="w-100" required />
            </div>
            <div className="col-md-4">
              <label className="form-label fw-semibold">Code <span className="text-danger">*</span></label>
              <InputText value={formData.code} onChange={(e) => setFormData(p => ({ ...p, code: e.target.value.toUpperCase() }))}
                placeholder="DISTRICT" className="w-100" required />
              <small className="text-muted">Unique, auto-uppercase</small>
            </div>
            <div className="col-12">
              <label className="form-label fw-semibold">Description</label>
              <InputTextarea value={formData.description} rows={2}
                onChange={(e) => setFormData(p => ({ ...p, description: e.target.value }))}
                placeholder="Brief description..." className="w-100" />
            </div>
            <div className="col-md-6">
              <label className="form-label fw-semibold">Icon (Bootstrap)</label>
              <InputText value={formData.icon} onChange={(e) => setFormData(p => ({ ...p, icon: e.target.value }))}
                placeholder="bi-map" className="w-100" />
            </div>
            <div className="col-md-6">
              <label className="form-label fw-semibold">Display Order</label>
              <InputText type="number" value={String(formData.display_order)}
                onChange={(e) => setFormData(p => ({ ...p, display_order: Number(e.target.value) }))}
                className="w-100" />
            </div>
            <div className="col-12">
              <div className="d-flex gap-4 flex-wrap">
                <div className="d-flex align-items-center gap-2">
                  <InputSwitch checked={formData.is_active}
                    onChange={(e) => setFormData(p => ({ ...p, is_active: e.value }))} />
                  <span className="small">Active</span>
                </div>
                <div className="d-flex align-items-center gap-2">
                  <InputSwitch checked={formData.allow_import}
                    onChange={(e) => setFormData(p => ({ ...p, allow_import: e.value }))} />
                  <span className="small">Allow CSV Import</span>
                </div>
                <div className="d-flex align-items-center gap-2">
                  <InputSwitch checked={formData.is_system}
                    onChange={(e) => setFormData(p => ({ ...p, is_system: e.value }))} />
                  <span className="small">System (cannot delete)</span>
                </div>
              </div>
            </div>
            <div className="col-12 d-flex gap-2 pt-2">
              <Button label={editingId ? 'Update' : 'Create'} icon="pi pi-check" type="submit"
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
