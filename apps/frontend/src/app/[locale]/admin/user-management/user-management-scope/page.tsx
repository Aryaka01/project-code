"use client";

import {
  ScopeType,
  ScopeOption,
} from "@/hooks/userManagement/useUserManagementScope";

export default function UserManagementScopePage() {
  return (
    <div>
      <h1>User Management Scope</h1>
      <p>This page is under development.</p>
    </div>
  );
}
                        }
                      />
                    </th>
                    <th>
                      <select
                        className="form-select scope-control-sm"
                        value={columnFilters.status}
                        onChange={(e) =>
                          setColumnFilters((prev) => ({
                            ...prev,
                            status: e.target.value as "ALL" | "ACTIVE" | "INACTIVE",
                          }))
                        }
                      >
                        <option value="ALL">All</option>
                        <option value="ACTIVE">Active</option>
                        <option value="INACTIVE">Inactive</option>
                      </select>
                    </th>
                    <th>
                      <Calendar
                        value={columnFilters.created_date}
                        onChange={(e) =>
                          setColumnFilters((prev) => ({
                            ...prev,
                            created_date: (e.value as Date | null) ?? null,
                          }))
                        }
                        showIcon
                        placeholder="Date"
                        dateFormat="M d, yy"
                        inputClassName="scope-control-sm"
                        className="w-100"
                      />
                    </th>
                    <th>
                      <input
                        className="form-control scope-control-sm"
                        placeholder="Search"
                        value={columnFilters.updated_date}
                        onChange={(e) =>
                          setColumnFilters((prev) => ({
                            ...prev,
                            updated_date: e.target.value,
                          }))
                        }
                      />
                    </th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {filteredScopes.map((scope) => (
                    <tr
                      key={scope.id}
                      className={selectedScopeIds.includes(scope.id) ? "scope-row-selected" : ""}
                    >
                      <td>
                        <div className="d-flex justify-content-center">
                          <input
                            className="form-check-input"
                            type="checkbox"
                            checked={selectedScopeIds.includes(scope.id)}
                            onChange={(e) => handleRowSelection(scope.id, e.target.checked)}
                            aria-label={`Select scope ${scope.id}`}
                          />
                        </div>
                      </td>
                      <td>{scope.id}</td>
                      <td>{scope.assignment_id}</td>
                      <td>
                        <span className="badge scope-type-badge">{scope.scope_type}</span>
                      </td>
                      <td>{scope.scope_id}</td>
                      <td>{scope.scope_label || "-"}</td>
                      <td>{scope.tenant_id ?? "-"}</td>
                      <td>{scope.project_id ?? "-"}</td>
                      <td>
                        <span
                          className={`badge rounded-pill px-3 py-2 ${
                            scope.is_active ? "scope-status-active" : "scope-status-inactive"
                          }`}
                        >
                          {scope.is_active ? "Active" : "Inactive"}
                        </span>
                      </td>
                      <td>{formatDateLabel(scope.created_at)}</td>
                      <td>{formatDateLabel(scope.updated_at)}</td>
                      <td className="text-end">
                        {(() => {
                          const editColor = "#22a6f2";
                          const toggleColor = scope.is_active ? "#f97316" : "#22c55e";
                          const deleteColor = "#ef4444";

                          return (
                        <div className="d-inline-flex align-items-center gap-2">
                          <button
                            className="btn p-0 d-inline-flex align-items-center justify-content-center rounded-circle bg-white scope-action-btn"
                            data-label="Edit"
                            style={{
                              width: "40px",
                              height: "40px",
                              border: `1.5px solid ${editColor}`,
                              color: editColor,
                            }}
                            onClick={() => openEditModal(scope)}
                            disabled={loadingAction}
                            title="Edit"
                          >
                            <i
                              className="bi bi-pencil"
                              style={{ fontSize: "20px", color: editColor }}
                            ></i>
                          </button>
                          <button
                            className="btn p-0 d-inline-flex align-items-center justify-content-center rounded-circle bg-white scope-action-btn"
                            data-label={scope.is_active ? "Deactivate" : "Activate"}
                            style={{
                              width: "40px",
                              height: "40px",
                              border: `1.5px solid ${toggleColor}`,
                              color: toggleColor,
                            }}
                            onClick={() => handleToggleActive(scope)}
                            disabled={loadingAction}
                            title={scope.is_active ? "Deactivate" : "Activate"}
                          >
                            <i
                              className={scope.is_active ? "bi bi-x-lg" : "bi bi-check-lg"}
                              style={{ fontSize: "20px", color: toggleColor }}
                            ></i>
                          </button>
                          <button
                            className="btn p-0 d-inline-flex align-items-center justify-content-center rounded-circle bg-white scope-action-btn"
                            data-label="Delete"
                            style={{
                              width: "40px",
                              height: "40px",
                              border: `1.5px solid ${deleteColor}`,
                              color: deleteColor,
                            }}
                            onClick={() => handleDelete(scope)}
                            disabled={loadingAction}
                            title="Delete"
                          >
                            <i
                              className="bi bi-trash"
                              style={{ fontSize: "20px", color: deleteColor }}
                            ></i>
                          </button>
                        </div>
                          );
                        })()}
                      </td>
                    </tr>
                  ))}
                  {filteredScopes.length === 0 && (
                    <tr>
                      <td colSpan={12} className="text-center py-4 text-muted">
                        No scope records found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {showModal && <div className="modal-backdrop fade show"></div>}
      <div
        className={`modal fade ${showModal ? "show d-block" : ""}`}
        style={{ display: showModal ? "block" : "none" }}
        tabIndex={-1}
        aria-hidden={!showModal}
      >
        <div className="modal-dialog modal-lg modal-dialog-centered">
          <div className="modal-content">
            <div className="modal-header">
              <h5 className="modal-title">
                {editingScope ? "Edit Management Scope" : "Add Management Scope"}
              </h5>
              <button type="button" className="btn-close" onClick={closeModal}></button>
            </div>

            <form onSubmit={handleSubmit}>
              <div className="modal-body">
                <div className="row g-3">
                  <div className="col-md-6">
                    <label className="form-label">Assignment ID *</label>
                    <input
                      className="form-control"
                      value={formData.assignment_id}
                      onChange={(e) =>
                        setFormData((prev) => ({ ...prev, assignment_id: e.target.value }))
                      }
                      placeholder="Enter assignment id"
                      required
                    />
                  </div>

                  <div className="col-md-6">
                    <label className="form-label">Scope Type *</label>
                    <select
                      className="form-select"
                      value={formData.scope_type}
                      onChange={(e) =>
                        setFormData((prev) => ({
                          ...prev,
                          scope_type: e.target.value as ScopeType,
                        }))
                      }
                      required
                    >
                      {SCOPE_TYPE_OPTIONS.map((type) => (
                        <option key={type} value={type}>
                          {type}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="col-md-6">
                    <label className="form-label">Scope ID *</label>
                    <input
                      type="number"
                      className="form-control"
                      value={formData.scope_id}
                      onChange={(e) =>
                        setFormData((prev) => ({ ...prev, scope_id: e.target.value }))
                      }
                      placeholder="Numeric scope id"
                      required
                    />
                  </div>

                  <div className="col-md-6">
                    <label className="form-label">Scope Label / Reason</label>
                    <input
                      className="form-control"
                      value={formData.scope_label}
                      onChange={(e) =>
                        setFormData((prev) => ({ ...prev, scope_label: e.target.value }))
                      }
                      placeholder="Optional reason"
                    />
                  </div>

                  <div className="col-md-6">
                    <label className="form-label">Tenant ID</label>
                    <input
                      type="number"
                      className="form-control"
                      value={formData.tenant_id}
                      onChange={(e) =>
                        setFormData((prev) => ({ ...prev, tenant_id: e.target.value }))
                      }
                      placeholder="Optional tenant id"
                    />
                  </div>

                  <div className="col-md-6">
                    <label className="form-label">Project ID</label>
                    <input
                      type="number"
                      className="form-control"
                      value={formData.project_id}
                      onChange={(e) =>
                        setFormData((prev) => ({ ...prev, project_id: e.target.value }))
                      }
                      placeholder="Optional project id"
                    />
                  </div>

                  <div className="col-md-6">
                    <label className="form-label">Created Date</label>
                    <input
                      type="date"
                      className="form-control"
                      value={
                        editingScope?.created_at
                          ? toDateInputValue(editingScope.created_at)
                          : toDateInputValue(new Date().toISOString())
                      }
                      disabled
                    />
                  </div>

                  <div className="col-md-6 d-flex align-items-end">
                    <div className="form-check form-switch mt-2">
                      <input
                        id="scope-active-toggle"
                        className="form-check-input"
                        type="checkbox"
                        checked={formData.is_active}
                        onChange={(e) =>
                          setFormData((prev) => ({ ...prev, is_active: e.target.checked }))
                        }
                      />
                      <label className="form-check-label ms-2" htmlFor="scope-active-toggle">
                        {formData.is_active ? "Active" : "Inactive"}
                      </label>
                    </div>
                  </div>
                </div>
              </div>

              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={closeModal}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={loadingAction}>
                  {loadingAction
                    ? "Saving..."
                    : editingScope
                      ? "Update Scope"
                      : "Create Scope"}
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
      <style jsx>{`
        .scope-page {
          --bg-page: #eef1f5;
          --border-light: #d7dbe2;
          --text-primary: #0f172a;
          --text-muted: #64748b;
          --head-bg: #2f3136;
          --accent-yellow: #e3d400;
          --btn-dark: #34363b;
          --btn-blue: #2563eb;
          background: var(--bg-page);
          color: var(--text-primary);
          font-size: 1.02rem;
        }
        .scope-title {
          font-size: 2rem;
          font-weight: 700;
          color: var(--text-primary);
        }
        .scope-add-btn {
          background: var(--btn-dark);
          color: #fff;
          border: 1px solid var(--btn-dark);
          border-radius: 10px;
          padding: 0.55rem 1rem;
          font-weight: 600;
        }
        .scope-add-btn:hover {
          background: #2a2c31;
          border-color: #2a2c31;
          color: #fff;
        }
        .scope-clear-btn {
          background: #f8fbff;
          color: var(--btn-blue);
          border: 1px solid #3b82f6;
          border-radius: 10px;
          padding: 0.55rem 1rem;
          font-weight: 600;
        }
        .scope-clear-btn:hover {
          background: #edf4ff;
          color: #1d4ed8;
          border-color: #2563eb;
        }
        .scope-page :global(.card) {
          border: 1px solid var(--border-light);
          background: #f3f5f8;
        }
        .scope-page :global(.form-label) {
          color: #334155;
          font-weight: 600;
          font-size: 0.95rem;
        }
        .scope-control {
          height: 40px;
          border-radius: 10px;
          border: 1px solid #c8ced7;
          background: #f7f9fc;
          color: #334155;
        }
        .scope-control::placeholder {
          color: #8b95a7;
        }
        .scope-page :global(.p-calendar) {
          width: 100%;
        }
        .scope-page :global(.p-datepicker-trigger) {
          border: 1px solid #c8ced7;
          border-left: 0;
          background: #f7f9fc;
          color: #6b7280;
          border-radius: 0 10px 10px 0;
        }
        .scope-table {
          border: 1px solid var(--border-light);
        }
        .scope-table-head th {
          background: var(--head-bg);
          color: #fff;
          border: 1px solid #3b3d43;
          border-bottom: 2px solid var(--accent-yellow);
          font-size: 1.03rem;
          font-weight: 700;
          text-transform: uppercase;
        }
        .scope-table-filters th {
          background: #eef1f5;
          border: 1px solid var(--border-light);
          border-bottom: 1px solid var(--border-light);
          text-transform: none;
          font-weight: 500;
          padding: 10px;
        }
        .scope-control-sm {
          height: 34px;
          border-radius: 8px;
          border: 1px solid #c8ced7;
          background: #f8fafc;
          color: #334155;
          font-size: 0.96rem;
        }
        .scope-control-sm::placeholder {
          color: #8b95a7;
        }
        .scope-page :global(.p-calendar .scope-control-sm) {
          padding-right: 2.25rem;
        }
        .scope-table tbody td {
          border: 1px solid var(--border-light);
          background: #f0f3f7;
          color: #1f2937;
          font-size: 1.02rem;
        }
        .scope-table tbody tr:nth-child(even) td {
          background: #eaedf2;
        }
        .scope-row-selected td {
          background: #dbeafe !important;
        }
        .scope-page :global(.form-check-input) {
          width: 1.15rem;
          height: 1.15rem;
          border: 1.5px solid #cbd5e1;
        }
        .scope-page :global(.form-check-input:checked) {
          background-color: #3b82f6;
          border-color: #3b82f6;
        }
        .scope-type-badge {
          background: #dbeafe;
          color: #1d4ed8;
          font-weight: 600;
          border-radius: 999px;
        }
        .scope-status-active {
          background: #1f8f58;
          color: #fff;
        }
        .scope-status-inactive {
          background: #64748b;
          color: #fff;
        }
        .scope-action-btn {
          position: relative;
          transition: transform 0.16s ease, box-shadow 0.16s ease;
        }
        .scope-action-btn:hover:not(:disabled) {
          transform: scale(1.08);
          box-shadow: 0 2px 8px rgba(15, 23, 42, 0.14);
        }
        .scope-action-btn::after {
          content: attr(data-label);
          position: absolute;
          left: 50%;
          bottom: calc(100% + 6px);
          transform: translateX(-50%) scale(0.96);
          background: #111827;
          color: #fff;
          border-radius: 6px;
          padding: 4px 8px;
          font-size: 0.76rem;
          line-height: 1;
          white-space: nowrap;
          opacity: 0;
          pointer-events: none;
          z-index: 30;
          transition: opacity 0.16s ease, transform 0.16s ease;
        }
        .scope-action-btn:hover:not(:disabled)::after {
          opacity: 1;
          transform: translateX(-50%) scale(1);
        }
      `}</style>
    </div>
  );
}
