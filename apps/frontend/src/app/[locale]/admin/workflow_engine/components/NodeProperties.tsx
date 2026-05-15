'use client';

import React, { useEffect, useState } from 'react';
import apiClient from '@/lib/api-client';

const ACTION_OPTIONS = [
  { label: 'Forward',           status_code: 'F'   },
  { label: 'Revert',            status_code: 'RB'  },
  { label: 'Revert to Citizen', status_code: 'RBI' },
  { label: 'Payment Request',   status_code: 'PD'  },
  { label: 'Document Pending',  status_code: 'DP'  },
  { label: 'Approve',           status_code: 'A'   },
  { label: 'Reject',            status_code: 'R'   },
];

interface Props {
  node: any;
  roles: any[];
  serviceId?: string;
  onUpdate: (nodeId: string, data: any) => void;
  onClose: () => void;
}

export default function NodeProperties({ node, roles, serviceId, onUpdate, onClose }: Props) {
  const [name, setName] = useState('');
  const [roleId, setRoleId] = useState<number | null>(null);
  const [formTypeId, setFormTypeId] = useState<number | null>(null);
  const [slaHours, setSlaHours] = useState(0);
  const [selectedActions, setSelectedActions] = useState<any[]>([]); // Array of { label, status_code, payload }
  const [canVerifyDocs, setCanVerifyDocs] = useState(false);
  const [canEditForm, setCanEditForm] = useState(false);
  const [availableFields, setAvailableFields] = useState<any[]>([]);
  const [loadingFields, setLoadingFields] = useState(false);

  useEffect(() => {
    if (!node) return;
    const d = node.data || {};
    setName(d.name || '');
    setRoleId(d.role_id || null);
    setFormTypeId(d.formTypeId || null);
    setSlaHours(d.sla_hours || 0);
    setSelectedActions(d.actions || []);
    setCanVerifyDocs(d.permissions?.can_verify_docs || false);
    setCanEditForm(d.permissions?.can_edit_form || false);
  }, [node?.id]);

  useEffect(() => {
    if (serviceId && formTypeId) {
      setLoadingFields(true);
      apiClient.get(`/workflow-engine/form/${serviceId}/${formTypeId}`)
        .then(res => {
          const fields: any[] = [];
          (res.data.pages || []).forEach((p: any) => {
            (p.categories || []).forEach((c: any) => {
              (c.fields || []).forEach((f: any) => {
                fields.push({ code: f.fieldCode, label: f.label || f.fieldCode });
              });
            });
          });
          setAvailableFields(fields);
        })
        .catch(() => setAvailableFields([]))
        .finally(() => setLoadingFields(false));
    } else {
      setAvailableFields([]);
    }
  }, [serviceId, formTypeId]);

  if (!node) return null;

  const isTask = node.type === 'taskNode';
  const roleName = roles.find((r) => r.id === roleId)?.name || '';

  const toggleAction = (actionOpt: any) => {
    const exists = selectedActions.find(a => a.label === actionOpt.label);
    if (exists) {
      setSelectedActions(selectedActions.filter(a => a.label !== actionOpt.label));
    } else {
      setSelectedActions([...selectedActions, { ...actionOpt, payload: { mandatoryFields: [] } }]);
    }
  };

  const updateActionPayload = (label: string, mandatoryFields: string[]) => {
    setSelectedActions(selectedActions.map(a => 
      a.label === label ? { ...a, payload: { ...a.payload, mandatoryFields } } : a
    ));
  };

  const handleApply = () => {
    onUpdate(node.id, {
      name,
      role_id: roleId,
      role_name: roleName,
      formTypeId,
      sla_hours: slaHours,
      actions: selectedActions,
      permissions: { can_verify_docs: canVerifyDocs, can_edit_form: canEditForm },
    });
  };

  return (
    <div style={{
      width: 320, background: '#fff', borderLeft: '1px solid #e9ecef',
      padding: 16, overflowY: 'auto', flexShrink: 0,
    }}>
      <div className="d-flex justify-content-between align-items-center mb-3">
        <span className="fw-bold" style={{ fontSize: 13 }}>
          <i className="bi bi-sliders me-2"></i>Node Properties
        </span>
        <button className="btn btn-sm btn-light" onClick={onClose} style={{ fontSize: 11 }}>✕</button>
      </div>

      <div className="mb-3">
        <label className="form-label" style={{ fontSize: 11, fontWeight: 600, color: '#666' }}>Name</label>
        <input
          className="form-control form-control-sm"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g. Verifier"
        />
      </div>

      {isTask && (
        <>
          <div className="mb-3">
            <label className="form-label" style={{ fontSize: 11, fontWeight: 600, color: '#666' }}>Role</label>
            <select
              className="form-select form-select-sm"
              value={roleId || ''}
              onChange={(e) => setRoleId(e.target.value ? Number(e.target.value) : null)}
            >
              <option value="">-- Select Role --</option>
              {roles.map((r) => (
                <option key={r.id} value={r.id}>{r.name}</option>
              ))}
            </select>
          </div>

          <div className="mb-3">
            <label className="form-label" style={{ fontSize: 11, fontWeight: 600, color: '#666' }}>Form Type ID</label>
            <input
              type="number"
              className="form-control form-control-sm"
              value={formTypeId || ''}
              onChange={(e) => setFormTypeId(e.target.value ? Number(e.target.value) : null)}
              placeholder="e.g. 1"
            />
          </div>

          <div className="mb-3">
            <label className="form-label" style={{ fontSize: 11, fontWeight: 600, color: '#666' }}>SLA (hours)</label>
            <input
              type="number"
              className="form-control form-control-sm"
              value={slaHours}
              min={0}
              onChange={(e) => setSlaHours(Number(e.target.value))}
            />
          </div>

          <div className="mb-3">
            <label className="form-label" style={{ fontSize: 11, fontWeight: 600, color: '#666' }}>Actions</label>
            {ACTION_OPTIONS.map((a) => {
              const selected = selectedActions.find(sa => sa.label === a.label);
              return (
                <div key={a.label} className="border rounded p-2 mb-2 bg-light">
                  <div className="form-check">
                    <input
                      className="form-check-input"
                      type="checkbox"
                      id={`act-${a.label}`}
                      checked={!!selected}
                      onChange={() => toggleAction(a)}
                    />
                    <label className="form-check-label fw-bold" htmlFor={`act-${a.label}`} style={{ fontSize: 12 }}>
                      {a.label}
                    </label>
                  </div>
                  {selected && (
                    <div className="mt-2 ps-3 border-start ms-2">
                      <label className="d-block mb-1 text-muted" style={{ fontSize: 10, fontWeight: 700 }}>MANDATORY FIELDS</label>
                      {!formTypeId ? (
                        <div className="text-danger" style={{ fontSize: 10 }}>Set Form Type ID to select fields</div>
                      ) : loadingFields ? (
                        <div className="spinner-border spinner-border-sm" role="status"></div>
                      ) : (
                        <div style={{ maxHeight: 120, overflowY: 'auto' }}>
                          {availableFields.map(f => (
                            <div key={f.code} className="form-check">
                              <input
                                className="form-check-input"
                                type="checkbox"
                                style={{ transform: 'scale(0.8)' }}
                                checked={(selected.payload?.mandatoryFields || []).includes(f.code)}
                                onChange={(e) => {
                                  const current = selected.payload?.mandatoryFields || [];
                                  const next = e.target.checked ? [...current, f.code] : current.filter((c: string) => c !== f.code);
                                  updateActionPayload(a.label, next);
                                }}
                              />
                              <label className="form-check-label" style={{ fontSize: 11 }}>{f.label}</label>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="mb-3">
            <label className="form-label" style={{ fontSize: 11, fontWeight: 600, color: '#666' }}>Permissions</label>
            <div className="form-check">
              <input
                className="form-check-input"
                type="checkbox"
                id="perm-docs"
                checked={canVerifyDocs}
                onChange={(e) => setCanVerifyDocs(e.target.checked)}
              />
              <label className="form-check-label" htmlFor="perm-docs" style={{ fontSize: 12 }}>
                Document Verification
              </label>
            </div>
            <div className="form-check">
              <input
                className="form-check-input"
                type="checkbox"
                id="perm-edit"
                checked={canEditForm}
                onChange={(e) => setCanEditForm(e.target.checked)}
              />
              <label className="form-check-label" htmlFor="perm-edit" style={{ fontSize: 12 }}>
                Can Edit Form Fields
              </label>
            </div>
          </div>
        </>
      )}

      <button className="btn btn-dark btn-sm w-100 mt-2" onClick={handleApply}>
        Apply Changes
      </button>
    </div>
  );
}
