'use client';

import { useRef, useState, useMemo, useCallback } from 'react';
import { Button } from 'primereact/button';
import { Dialog } from 'primereact/dialog';
import { Toast } from 'primereact/toast';
import { Tag } from 'primereact/tag';
import { InputText } from 'primereact/inputtext';
import { InputSwitch } from 'primereact/inputswitch';
import { Dropdown } from 'primereact/dropdown';
import {
  useMasterDefinitions,
  useCreateMasterDefinition,
  useUpdateMasterDefinition,
  useDeleteMasterDefinition,
  useToggleMasterDefinition,
  MasterDefinition,
  ExtraField,
} from '@/hooks/master/useDynamicMaster';
import {
  useDepartmentsForMasterDefinition,
  useProjectsForMasterDefinition,
  useSubDepartmentsForMasterDefinition,
} from '@/hooks/master/useMasterDefinitionDropdowns';
import { useTenants } from '@/hooks/common/useTenants';

const FIELD_TYPES = [
  { label: 'Text', value: 'text' },
  { label: 'Number', value: 'number' },
  { label: 'Date', value: 'date' },
  { label: 'Yes / No', value: 'boolean' },
  { label: 'Dropdown', value: 'select' },
];

const emptyForm = {
  name: '',
  abbr: '',
  parent_code: '',
  is_active: true,
  tenant_id: null,
  project_id: null,
  department_id: null,
  sub_department_id: null,
};

// Preview generated code (mirrors backend logic)
const previewCode = (name: string) => {
  if (!name.trim()) return 'M_???_001';
  const namePart = name.toUpperCase().trim().replace(/[^A-Z0-9]+/g, '_').replace(/^_+|_+$/g, '');
  return `M_${namePart}_001`;
};

const emptyField: ExtraField = { key: '', label: '', type: 'text', required: false };

export const DynamicMasterDefinition = () => {
  const toastRef = useRef<Toast>(null);
  const [search, setSearch] = useState('');
  const [showDialog, setShowDialog] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [formData, setFormData] = useState({ ...emptyForm });
  const [extraFields, setExtraFields] = useState<ExtraField[]>([]);
  const [activeTab, setActiveTab] = useState<'basic' | 'fields'>('basic');

  const { data: definitions = [], isLoading } = useMasterDefinitions();
  const createMutation = useCreateMasterDefinition();
  const updateMutation = useUpdateMasterDefinition();
  const deleteMutation = useDeleteMasterDefinition();
  const toggleMutation = useToggleMasterDefinition();

  // Fetch tenants, departments, projects and sub-departments for dropdowns
  const { data: tenants = [] } = useTenants({ isActive: true });
  const tenantOptions = tenants.map((t: any) => ({
    label: t.tenant_ID || `Tenant ${t.id}`,
    value: t.id,
    id: t.id,
  }));

  const { data: projectOptions = [] } = useProjectsForMasterDefinition(
    formData.tenant_id,
    showDialog
  );

  const { data: departmentOptions = [] } = useDepartmentsForMasterDefinition(
    formData.tenant_id,
    showDialog
  );

  const { data: subdepartmentOptions = [] } = useSubDepartmentsForMasterDefinition(
    formData.department_id,
    showDialog
  );

  const filtered = useMemo(() => {
    if (!search) return definitions;
    const q = search.toLowerCase();
    return definitions.filter(
      (d) => d.name.toLowerCase().includes(q) || d.code.toLowerCase().includes(q)
    );
  }, [definitions, search]);

  const parentOptions = useMemo(
    () => definitions
      .filter((d) => !editingId || d.id !== editingId)
      .map((d) => ({ label: `${d.name} (${d.code})`, value: d.code })),
    [definitions, editingId]
  );

  const openAdd = () => {
    setFormData({ ...emptyForm });
    setExtraFields([]);
    setEditingId(null);
    setActiveTab('basic');
    setShowDialog(true);
  };

  const openEdit = useCallback((row: MasterDefinition) => {
    setFormData({
      name: row.name,
      abbr: row.abbr || '',
      parent_code: row.parent_code || '',
      is_active: row.is_active,
      tenant_id: null,
      project_id: null,
      department_id: null,
      sub_department_id: null,
    });
    setExtraFields(row.json_definition?.extra_fields || []);
    setEditingId(row.id);
    setActiveTab('basic');
    setShowDialog(true);
  }, []);

  const handleDelete = useCallback(async (row: MasterDefinition) => {
    if (!confirm(`Delete master "${row.name}"? This cannot be undone.`)) return;
    try {
      await deleteMutation.mutateAsync(row.id);
      toastRef.current?.show({ severity: 'success', summary: 'Deleted', detail: `"${row.name}" deleted` });
    } catch (e: any) {
      toastRef.current?.show({ severity: 'error', summary: 'Error', detail: e.response?.data?.message || 'Delete failed' });
    }
  }, [deleteMutation]);

  const handleToggle = useCallback(async (row: MasterDefinition) => {
    try {
      await toggleMutation.mutateAsync(row.id);
    } catch (e: any) {
      toastRef.current?.show({ severity: 'error', summary: 'Error', detail: 'Toggle failed' });
    }
  }, [toggleMutation]);

  const handleSubmit = useCallback(async (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      name: formData.name,
      abbr: formData.abbr || undefined,
      parent_code: formData.parent_code || undefined,
      is_active: formData.is_active,
      json_definition: extraFields.length > 0 ? { extra_fields: extraFields } : null,
    };
    try {
      if (editingId) {
        await updateMutation.mutateAsync({ id: editingId, data: payload });
        toastRef.current?.show({ severity: 'success', summary: 'Updated', detail: `"${formData.name}" updated` });
      } else {
        await createMutation.mutateAsync(payload);
        toastRef.current?.show({ severity: 'success', summary: 'Created', detail: `"${formData.name}" created` });
      }
      setShowDialog(false);
    } catch (e: any) {
      toastRef.current?.show({ severity: 'error', summary: 'Error', detail: e.response?.data?.message || 'Save failed' });
    }
  }, [formData, extraFields, editingId, createMutation, updateMutation]);

  // Extra fields management
  const addField = () => setExtraFields(f => [...f, { ...emptyField }]);
  const removeField = (i: number) => setExtraFields(f => f.filter((_, idx) => idx !== i));
  const updateField = (i: number, key: keyof ExtraField, val: any) =>
    setExtraFields(f => f.map((field, idx) => idx === i ? { ...field, [key]: val } : field));

  return (
    <div className="p-4">
      <Toast ref={toastRef} />

      <div className="d-flex justify-content-between align-items-start mb-4">
        <div>
          <h1 className="h3 mb-1">Master Definitions</h1>
          <p className="text-muted small mb-0">
            Define master types — e.g. Country, State, District. Set extra fields that each record should have.
          </p>
        </div>
        <Button label="Add Master" icon="pi pi-plus" severity="success" onClick={openAdd} />
      </div>

      {/* Search */}
      <div className="mb-3" style={{ maxWidth: 320 }}>
        <span className="p-input-icon-left w-100">
          <i className="pi pi-search" />
          <InputText value={search} onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name or code..." className="w-100" />
        </span>
      </div>

      {/* Table */}
      <div className="card border-0 shadow-sm">
        <div className="table-responsive">
          <table className="table table-hover mb-0">
            <thead className="table-light">
              <tr>
                <th className="px-3 py-2" style={{ width: 50 }}>#</th>
                <th className="px-3 py-2">Master Name</th>
                <th className="px-3 py-2">Code</th>
                <th className="px-3 py-2">Abbreviation</th>
                <th className="px-3 py-2">Parent</th>
                <th className="px-3 py-2">Extra Fields</th>
                <th className="px-3 py-2">Records</th>
                <th className="px-3 py-2">Status</th>
                <th className="px-3 py-2">Actions</th>
              </tr>
            </thead>
            <tbody>
              {isLoading && (
                <tr><td colSpan={9} className="text-center py-4 text-muted">Loading...</td></tr>
              )}
              {!isLoading && filtered.length === 0 && (
                <tr>
                  <td colSpan={9} className="text-center py-5 text-muted">
                    <i className="pi pi-inbox fs-2 d-block mb-2" />
                    No masters found. Click "Add Master" to create one.
                  </td>
                </tr>
              )}
              {filtered.map((row, idx) => (
                <tr key={row.id}>
                  <td className="px-3 py-2 text-muted small">{idx + 1}</td>
                  <td className="px-3 py-2">
                    <div className="fw-semibold">{row.name}</div>
                    {row.parent && (
                      <div className="text-muted" style={{ fontSize: '0.72rem' }}>
                        <i className="pi pi-arrow-up me-1" />under {row.parent.name}
                      </div>
                    )}
                  </td>
                  <td className="px-3 py-2">
                    <code className="bg-light px-2 py-1 rounded text-primary">{row.code}</code>
                  </td>
                  <td className="px-3 py-2 text-muted">{row.abbr || '—'}</td>
                  <td className="px-3 py-2">
                    {row.parent
                      ? <Tag value={row.parent.code} severity="warning" />
                      : <span className="text-muted small">Root</span>}
                  </td>
                  <td className="px-3 py-2">
                    {row.json_definition?.extra_fields?.length
                      ? <Tag value={`${row.json_definition.extra_fields.length} fields`} severity="info" />
                      : <span className="text-muted small">None</span>}
                  </td>
                  <td className="px-3 py-2">
                    <span className="fw-semibold text-success">{row._count?.data ?? 0}</span>
                    <span className="text-muted small ms-1">records</span>
                  </td>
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
      </div>

      {/* Dialog */}
      <Dialog visible={showDialog} onHide={() => setShowDialog(false)}
        header={editingId ? `Edit — ${formData.name}` : 'Add New Master'}
        modal style={{ width: '600px' }}
        contentStyle={{ overflowY: 'auto', maxHeight: 'calc(90vh - 130px)' }}>

        {/* Tabs */}
        <div className="d-flex border-bottom mb-3">
          {(['basic', 'fields'] as const).map((tab) => (
            <button key={tab} type="button"
              className={`btn btn-sm px-4 py-2 rounded-0 border-0 border-bottom ${activeTab === tab ? 'border-primary text-primary fw-semibold' : 'text-muted'}`}
              style={{ borderBottomWidth: activeTab === tab ? 2 : 0, borderBottomStyle: 'solid' }}
              onClick={() => setActiveTab(tab)}>
              {tab === 'basic' ? 'Basic Info' : `Extra Fields (${extraFields.length})`}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit}>
          {activeTab === 'basic' && (
            <div className="row g-3">
              <div className="col-md-8">
                <label className="form-label fw-semibold">Master Name <span className="text-danger">*</span></label>
                <InputText value={formData.name} onChange={(e) => setFormData(p => ({ ...p, name: e.target.value }))}
                  placeholder="e.g. Country" className="w-100" required />
              </div>
              <div className="col-md-4">
                <label className="form-label fw-semibold">Abbreviation</label>
                <InputText value={formData.abbr} onChange={(e) => setFormData(p => ({ ...p, abbr: e.target.value }))}
                  placeholder="e.g. ctry" className="w-100" />
              </div>

              {/* Context Information - For Master Org/Tenant */}
              <div className="col-md-6">
                <label className="form-label fw-semibold">Tenant ID <span className="text-danger">*</span></label>
                <Dropdown
                  value={formData.tenant_id}
                  options={tenantOptions}
                  onChange={(e) => setFormData(p => ({
                    ...p,
                    tenant_id: e.value,
                    project_id: null,
                    department_id: null,
                    sub_department_id: null,
                  }))}
                  placeholder="Select Tenant"
                  className="w-100"
                  filter
                  required
                />
              </div>

              {/* Project Name - Shows projects for selected Tenant */}
              {formData.tenant_id !== null && (
                <div className="col-md-6">
                  <label className="form-label fw-semibold">Project Name</label>
                  <Dropdown
                    value={formData.project_id || null}
                    options={projectOptions}
                    onChange={(e) => setFormData(p => ({
                      ...p,
                      project_id: e.value,
                    }))}
                    placeholder="Select Project"
                    className="w-100"
                    filter
                  />
                </div>
              )}

              {/* Department - Mandatory if Tenant is selected */}
              {formData.tenant_id !== null && (
                <div className="col-md-6">
                  <label className="form-label fw-semibold">
                    Department <span className="text-danger">*</span>
                  </label>
                  <Dropdown
                    value={formData.department_id}
                    options={departmentOptions}
                    onChange={(e) => setFormData(p => ({
                      ...p,
                      department_id: e.value,
                      sub_department_id: null,
                    }))}
                    placeholder="Select Department..."
                    className="w-100"
                    filter
                    required
                  />
                </div>
              )}

              {/* Sub-Department - Dropdown, only if Department is selected */}
              {formData.department_id !== null && (
                <div className="col-md-6">
                  <label className="form-label fw-semibold">Sub-Department</label>
                  <Dropdown
                    value={formData.sub_department_id || null}
                    options={subdepartmentOptions}
                    onChange={(e) => setFormData(p => ({
                      ...p,
                      sub_department_id: e.value,
                    }))}
                    placeholder="Select Sub-Department (optional)..."
                    className="w-100"
                    filter
                  />
                </div>
              )}

              <div className="col-md-6">
                <label className="form-label fw-semibold">System Code</label>
                <div className="d-flex align-items-center gap-2 p-2 bg-light rounded border">
                  <i className="pi pi-lock text-muted small" />
                  <code className="text-primary fw-semibold">
                    {editingId
                      ? definitions.find(d => d.id === editingId)?.code
                      : previewCode(formData.name)}
                  </code>
                </div>
                <small className="text-muted">Auto-generated by system. Cannot be changed.</small>
              </div>
              <div className="col-md-6">
                <label className="form-label fw-semibold">Parent Master</label>
                <Dropdown value={formData.parent_code || null}
                  options={[{ label: '— None (Root) —', value: null }, ...parentOptions]}
                  onChange={(e) => setFormData(p => ({ ...p, parent_code: e.value || '' }))}
                  placeholder="Select parent (optional)" className="w-100" filter />
                <small className="text-muted">e.g. State's parent is Country</small>
              </div>

              <div className="col-12">
                <div className="d-flex align-items-center gap-2">
                  <InputSwitch checked={formData.is_active}
                    onChange={(e) => setFormData(p => ({ ...p, is_active: e.value }))} />
                  <span className="small fw-semibold">Active</span>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'fields' && (
            <div>
              <p className="text-muted small mb-3">
                Define extra fields for each record in this master (beyond Name and Abbreviation).
                <br />Example: For Country, you may want "Phone Code", "ISO Code", "Currency".
              </p>
              {extraFields.map((field, i) => (
                <div key={i} className="border rounded p-3 mb-2 bg-light">
                  <div className="d-flex justify-content-between align-items-center mb-2">
                    <span className="small fw-semibold text-muted">Field {i + 1}</span>
                    <Button icon="pi pi-times" severity="danger" size="small" text rounded
                      type="button" onClick={() => removeField(i)} />
                  </div>
                  <div className="row g-2">
                    <div className="col-5">
                      <label className="form-label small">Label</label>
                      <InputText value={field.label}
                        onChange={(e) => {
                          updateField(i, 'label', e.target.value);
                          if (!editingId) updateField(i, 'key', e.target.value.toLowerCase().replace(/\s+/g, '_'));
                        }}
                        placeholder="e.g. Phone Code" className="w-100" />
                    </div>
                    <div className="col-3">
                      <label className="form-label small">Key</label>
                      <InputText value={field.key}
                        onChange={(e) => updateField(i, 'key', e.target.value.toLowerCase().replace(/\s/g, '_'))}
                        placeholder="phone_code" className="w-100" />
                    </div>
                    <div className="col-3">
                      <label className="form-label small">Type</label>
                      <Dropdown value={field.type} options={FIELD_TYPES}
                        onChange={(e) => updateField(i, 'type', e.value)}
                        className="w-100" />
                    </div>
                    <div className="col-1 d-flex align-items-end pb-1">
                      <div className="text-center">
                        <small className="d-block text-muted" style={{ fontSize: '0.65rem' }}>Req.</small>
                        <InputSwitch checked={field.required || false}
                          onChange={(e) => updateField(i, 'required', e.value)} />
                      </div>
                    </div>
                  </div>
                </div>
              ))}
              <Button label="Add Field" icon="pi pi-plus" severity="secondary" type="button"
                className="w-100 mt-1" onClick={addField} outlined />
            </div>
          )}

          <div className="d-flex gap-2 pt-3 mt-3 border-top">
            <Button label={editingId ? 'Save Changes' : 'Create Master'} icon="pi pi-check" type="submit"
              loading={createMutation.isPending || updateMutation.isPending} className="flex-grow-1" />
            <Button label="Cancel" icon="pi pi-times" severity="secondary" type="button"
              onClick={() => setShowDialog(false)} />
          </div>
        </form>
      </Dialog>
    </div>
  );
};
