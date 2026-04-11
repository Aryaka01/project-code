"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { Tag } from "primereact/tag";
import { useDataTableManager } from "@/hooks/useDataTableManager";
import { ReusableDataTable } from "@/components/DataTable/ReusableDataTable";
import { ReusableDataTableConfig, RowAction } from "@/components/DataTable/types";
import apiClient from "@/lib/api-client";
import {
  SCOPE_TYPE_OPTIONS,
  ScopeType,
  UserManagementScope,
  UserManagementScopePayload,
  useCreateUserManagementScope,
  useDeleteUserManagementScope,
  useUpdateUserManagementScope,
  useUserManagementScopes,
} from "@/hooks/userManagement/useUserManagementScope";

type ScopeFormState = {
  assignment_id: string;
  scope_type: ScopeType;
  scope_id: string;
  scope_label: string;
  tenant_id: string;
  project_id: string;
  is_active: boolean;
};

const initialFormState: ScopeFormState = {
  assignment_id: "",
  scope_type: "DISTRICT",
  scope_id: "",
  scope_label: "",
  tenant_id: "",
  project_id: "",
  is_active: true,
};

const buildAssignmentIdentifier = (
  id?: number | null,
  roleId?: number | null,
  transferOrderNo?: string | null,
) => {
  if (id == null) return "";
  const safeRoleId = roleId != null && Number.isFinite(roleId) ? String(roleId) : "NA";
  const safeTransferOrderNo =
    transferOrderNo && transferOrderNo.trim().length > 0
      ? transferOrderNo.trim()
      : "NA";

  return `ASG-${id}-R${safeRoleId}-TO-${safeTransferOrderNo}`;
};

type SelectOption = {
  value: string;
  label: string;
};

type ProjectSelectOption = SelectOption & {
  tenantId?: number;
};

const isRecord = (value: unknown): value is Record<string, unknown> => {
  return typeof value === "object" && value !== null;
};

const extractArrayFromResponse = (payload: unknown): Record<string, unknown>[] => {
  if (Array.isArray(payload)) {
    return payload.filter(isRecord);
  }

  if (isRecord(payload)) {
    const data = payload.data;
    if (Array.isArray(data)) return data.filter(isRecord);

    const items = payload.items;
    if (Array.isArray(items)) return items.filter(isRecord);
  }

  return [];
};

const getFirstString = (item: Record<string, unknown>, keys: string[]): string | null => {
  for (const key of keys) {
    const value = item[key];
    if (typeof value === "string" && value.trim().length > 0) {
      return value.trim();
    }
  }
  return null;
};

const getFirstNumber = (item: Record<string, unknown>, keys: string[]): number | null => {
  for (const key of keys) {
    const value = item[key];
    if (typeof value === "number" && Number.isFinite(value)) {
      return value;
    }
    if (typeof value === "string" && value.trim().length > 0) {
      const parsed = Number(value);
      if (Number.isFinite(parsed)) return parsed;
    }
  }
  return null;
};

const toOptionalNumber = (value: string): number | undefined => {
  if (!value.trim()) return undefined;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
};

const toRequiredNumber = (value: string): number | null => {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return null;
  return parsed;
};

const extractErrorMessage = (error: unknown, fallback: string): string => {
  if (typeof error === "object" && error !== null) {
    const response = (error as { response?: { data?: { message?: string | string[] } } }).response;
    const message = response?.data?.message;
    if (typeof message === "string" && message.trim().length > 0) return message;
    if (Array.isArray(message) && message.length > 0) return message.join(", ");
  }
  return fallback;
};

const formatDate = (value?: string | null) => {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  return date.toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
};

export default function UserManagementScopePage() {
  const { data: scopes = [], isLoading, isError, error } = useUserManagementScopes();
  const createScope = useCreateUserManagementScope();
  const updateScope = useUpdateUserManagementScope();
  const deleteScope = useDeleteUserManagementScope();

  const {
    data: tableData,
    selectedRows,
    filters,
    globalFilter,
    handleSelectionChange,
    handleGlobalFilterChange,
    handleFiltersChange,
    clearFilters,
  } = useDataTableManager<UserManagementScope>(scopes);

  const sortedTableData = useMemo(() => {
    return [...tableData].sort((a, b) => Number(a.id) - Number(b.id));
  }, [tableData]);

  const displayIdById = useMemo(() => {
    return new Map(sortedTableData.map((row, index) => [Number(row.id), index + 1]));
  }, [sortedTableData]);

  const [showModal, setShowModal] = useState(false);
  const [editingScope, setEditingScope] = useState<UserManagementScope | null>(null);
  const [formData, setFormData] = useState<ScopeFormState>(initialFormState);
  const [assignmentOptions, setAssignmentOptions] = useState<SelectOption[]>([]);
  const [tenantOptions, setTenantOptions] = useState<SelectOption[]>([]);
  const [projectOptions, setProjectOptions] = useState<ProjectSelectOption[]>([]);
  const [scopeOptionsByType, setScopeOptionsByType] = useState<
    Partial<Record<ScopeType, SelectOption[]>>
  >({});
  const [isFormOptionsLoading, setIsFormOptionsLoading] = useState(false);
  const [scopeOptionsLoading, setScopeOptionsLoading] = useState<
    Partial<Record<ScopeType, boolean>>
  >({});

  const loadingAction = createScope.isPending || updateScope.isPending || deleteScope.isPending;

  const assignmentSelectOptions = useMemo(() => {
    if (!formData.assignment_id.trim()) return assignmentOptions;
    if (assignmentOptions.some((option) => option.value === formData.assignment_id)) {
      return assignmentOptions;
    }
    return [
      { value: formData.assignment_id, label: formData.assignment_id },
      ...assignmentOptions,
    ];
  }, [assignmentOptions, formData.assignment_id]);

  const tenantSelectOptions = useMemo(() => {
    if (!formData.tenant_id.trim()) return tenantOptions;
    if (tenantOptions.some((option) => option.value === formData.tenant_id)) {
      return tenantOptions;
    }
    return [{ value: formData.tenant_id, label: formData.tenant_id }, ...tenantOptions];
  }, [tenantOptions, formData.tenant_id]);

  const filteredProjectOptions = useMemo(() => {
    const selectedTenantId = toOptionalNumber(formData.tenant_id);
    const filtered =
      selectedTenantId == null
        ? projectOptions
        : projectOptions.filter((option) => option.tenantId === selectedTenantId);

    if (!formData.project_id.trim()) return filtered;
    if (filtered.some((option) => option.value === formData.project_id)) return filtered;

    return [{ value: formData.project_id, label: `Project #${formData.project_id}` }, ...filtered];
  }, [projectOptions, formData.project_id, formData.tenant_id]);

  const currentScopeOptions = useMemo(() => {
    const mapped = scopeOptionsByType[formData.scope_type] ?? [];
    if (!formData.scope_id.trim()) return mapped;
    if (mapped.some((option) => option.value === formData.scope_id)) return mapped;

    return [
      {
        value: formData.scope_id,
        label: formData.scope_label.trim() || `Scope #${formData.scope_id}`,
      },
      ...mapped,
    ];
  }, [formData.scope_id, formData.scope_label, formData.scope_type, scopeOptionsByType]);

  const scopeLabelOptions = useMemo(
    () => currentScopeOptions,
    [currentScopeOptions],
  );

  const loadBaseOptions = useCallback(async () => {
    try {
      setIsFormOptionsLoading(true);

      const [assignmentsResult, tenantsResult, projectsResult] = await Promise.allSettled([
        apiClient.get("/user-role-assignments"),
        apiClient.get("/tenants"),
        apiClient.get("/projects"),
      ]);

      if (assignmentsResult.status === "fulfilled") {
        const rows = extractArrayFromResponse(assignmentsResult.value.data);
        const normalized = rows
          .map((item) => {
            const id = getFirstNumber(item, ["id"]);
            if (id == null) return null;
            const roleId = getFirstNumber(item, ["role_id", "roleId"]);
            const transferOrderNo = getFirstString(item, [
              "transfer_order_no",
              "transferOrderNo",
            ]);
            const identifierFromApi = getFirstString(item, [
              "assignment_identifier",
              "assignmentIdentifier",
            ]);

            const assignmentIdentifier =
              identifierFromApi || buildAssignmentIdentifier(id, roleId, transferOrderNo);

            return {
              value: assignmentIdentifier,
              label: assignmentIdentifier,
              sortId: id,
            };
          })
          .filter(
            (
              option,
            ): option is SelectOption & {
              sortId: number;
            } => option !== null,
          )
          .sort((a, b) => a.sortId - b.sortId)
          .map(({ value, label }) => ({ value, label }));

        setAssignmentOptions(normalized);
      }

      if (tenantsResult.status === "fulfilled") {
        const rows = extractArrayFromResponse(tenantsResult.value.data);
        const normalized = rows
          .map((item) => {
            const id = getFirstNumber(item, ["id"]);
            if (id == null) return null;
            return { value: String(id), label: String(id) };
          })
          .filter((option): option is SelectOption => option !== null)
          .sort((a, b) => Number(a.value) - Number(b.value));

        setTenantOptions(normalized);
      }

      if (projectsResult.status === "fulfilled") {
        const rows = extractArrayFromResponse(projectsResult.value.data);
        const normalized = rows
          .map((item): ProjectSelectOption | null => {
            const id = getFirstNumber(item, ["id"]);
            if (id == null) return null;

            const name = getFirstString(item, ["name", "label", "title"]) ?? `Project #${id}`;
            const code = getFirstString(item, ["code"]);
            const tenantId = getFirstNumber(item, ["tenant_id", "tenantId"]);

            const option: ProjectSelectOption = {
              value: String(id),
              label: code ? `${name} (${code})` : name,
            };
            if (tenantId != null) {
              option.tenantId = tenantId;
            }
            return option;
          })
          .filter((option): option is ProjectSelectOption => option !== null)
          .sort((a, b) => Number(a.value) - Number(b.value));

        setProjectOptions(normalized);
      }
    } finally {
      setIsFormOptionsLoading(false);
    }
  }, []);

  const loadScopeOptions = useCallback(async (scopeType: ScopeType) => {
    if (scopeOptionsByType[scopeType]) return;

    try {
      setScopeOptionsLoading((prev) => ({ ...prev, [scopeType]: true }));

      let rows: Record<string, unknown>[] = [];

      try {
        const response = await apiClient.get("/admin/user-management/assignment-scope-options", {
          params: { scopeType },
        });
        rows = extractArrayFromResponse(response.data);
      } catch {
        const endpointByType: Record<ScopeType, string> = {
          STATE: "/master/states",
          DISTRICT: "/master/districts",
          BLOCK: "/master/blocks",
          TEHSIL: "/tehsils",
          CIRCLE: "/admin/circle-options",
          DIVISION: "/master/ujs-divisions",
          VILLAGE: "/villages",
          PROJECT: "/projects",
        };

        const fallbackResponse = await apiClient.get(endpointByType[scopeType]);
        rows = extractArrayFromResponse(fallbackResponse.data);
      }

      const normalized = rows
        .map((item) => {
          const idNumber = getFirstNumber(item, ["id", "value", "scope_id"]);
          const idValue = idNumber == null ? null : String(idNumber);
          if (!idValue || toRequiredNumber(idValue) == null) return null;

          const name =
            getFirstString(item, ["name", "label", "scope_label", "title"]) ?? `Scope #${idValue}`;
          const code = getFirstString(item, ["code", "value"]);
          return {
            value: idValue,
            label: code && code !== name ? `${name} (${code})` : name,
          };
        })
        .filter((option): option is SelectOption => option !== null)
        .sort((a, b) => Number(a.value) - Number(b.value));

      setScopeOptionsByType((prev) => ({ ...prev, [scopeType]: normalized }));
    } finally {
      setScopeOptionsLoading((prev) => ({ ...prev, [scopeType]: false }));
    }
  }, [scopeOptionsByType]);

  useEffect(() => {
    if (!showModal) return;
    void loadBaseOptions();
  }, [showModal, loadBaseOptions]);

  useEffect(() => {
    if (!showModal) return;
    void loadScopeOptions(formData.scope_type);
  }, [formData.scope_type, loadScopeOptions, showModal]);

  useEffect(() => {
    if (!showModal || !formData.project_id) return;
    if (filteredProjectOptions.some((option) => option.value === formData.project_id)) return;

    setFormData((prev) => ({ ...prev, project_id: "" }));
  }, [filteredProjectOptions, formData.project_id, showModal]);

  const openCreateModal = () => {
    setEditingScope(null);
    setFormData(initialFormState);
    setShowModal(true);
  };

  const openEditModal = (scope: UserManagementScope) => {
    setEditingScope(scope);
    setFormData({
      assignment_id: scope.assignment_id,
      scope_type: scope.scope_type,
      scope_id: String(scope.scope_id),
      scope_label: scope.scope_label ?? "",
      tenant_id: scope.tenant_id != null ? String(scope.tenant_id) : "",
      project_id: scope.project_id != null ? String(scope.project_id) : "",
      is_active: scope.is_active,
    });
    setShowModal(true);
  };

  const closeModal = () => {
    setShowModal(false);
    setEditingScope(null);
    setFormData(initialFormState);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const scopeId = toRequiredNumber(formData.scope_id);

    if (!formData.assignment_id.trim()) {
      alert("Please select a valid assignment.");
      return;
    }

    if (scopeId == null || scopeId <= 0) {
      alert("Scope ID should be a valid number.");
      return;
    }

    const payload: UserManagementScopePayload = {
      assignment_id: formData.assignment_id.trim(),
      scope_type: formData.scope_type,
      scope_id: scopeId,
      scope_label: formData.scope_label.trim() || undefined,
      tenant_id: toOptionalNumber(formData.tenant_id),
      project_id: toOptionalNumber(formData.project_id),
      is_active: formData.is_active,
    };

    try {
      if (editingScope) {
        await updateScope.mutateAsync({ id: editingScope.id, data: payload });
      } else {
        await createScope.mutateAsync(payload);
      }
      closeModal();
    } catch (submitError) {
      alert(extractErrorMessage(submitError, "Failed to save scope"));
    }
  };

  const handleToggleActive = async (scope: UserManagementScope) => {
    try {
      await updateScope.mutateAsync({
        id: scope.id,
        data: { is_active: !scope.is_active },
      });
    } catch (toggleError) {
      alert(extractErrorMessage(toggleError, "Failed to update scope status"));
    }
  };

  const handleDelete = async (scope: UserManagementScope) => {
    const isConfirmed = window.confirm(`Delete scope #${scope.id}?`);
    if (!isConfirmed) return;

    try {
      await deleteScope.mutateAsync(scope.id);
    } catch (removeError) {
      alert(extractErrorMessage(removeError, "Failed to delete scope"));
    }
  };

  const tableConfig: ReusableDataTableConfig<UserManagementScope> = useMemo(
    () => ({
      columns: [
        {
          field: "id",
          header: "ID",
          width: "6%",
          filterType: "none",
          body: (row) => displayIdById.get(Number(row.id)) ?? row.id,
        },
        {
          field: "assignment_id",
          header: "Assignment ID",
          width: "18%",
          filterType: "text",
          body: (row) =>
            row.assignment_id ||
            row.assignment_identifier ||
            row.assignment?.assignment_identifier ||
            buildAssignmentIdentifier(
              row.assignment?.id,
              row.assignment?.role_id,
              row.assignment?.transfer_order_no,
            ) ||
            "-",
        },
        {
          field: "scope_type",
          header: "Scope Type",
          width: "12%",
          filterType: "select",
          filterOptions: SCOPE_TYPE_OPTIONS.map((scopeType) => ({
            label: scopeType,
            value: scopeType,
          })),
          body: (row) => <b>{row.scope_type}</b>,
        },
        {
          field: "scope_id",
          header: "Scope ID",
          width: "9%",
          filterType: "number",
        },
        {
          field: "scope_label",
          header: "Scope Label",
          width: "18%",
          filterType: "text",
          body: (row) => row.scope_label || "-",
        },
        {
          field: "tenant_id",
          header: "Tenant ID",
          width: "9%",
          filterType: "none",
          body: (row) => row.tenant_id ?? "-",
        },
        {
          field: "project_id",
          header: "Project ID",
          width: "9%",
          filterType: "none",
          body: (row) => row.project_id ?? "-",
        },
        {
          field: "is_active",
          header: "Status",
          width: "9%",
          filterType: "select",
          filterOptions: [
            { label: "Active", value: true },
            { label: "Inactive", value: false },
          ],
          body: (row) => (
            <Tag
              value={row.is_active ? "Active" : "Inactive"}
              severity={row.is_active ? "success" : "danger"}
            />
          ),
        },
        {
          field: "created_at",
          header: "Created Date",
          width: "12%",
          filterType: "date",
          body: (row) => formatDate(row.created_at),
        },
        {
          field: "updated_at",
          header: "Updated",
          width: "10%",
          filterType: "none",
          body: (row) => formatDate(row.updated_at),
        },
      ],
      dataKey: "id",
      rows: 5,
      rowsPerPageOptions: [5, 10, 25, 50],
      paginator: true,
      stripedRows: true,
      selectable: true,
      selectionMode: "multiple",
      globalFilterFields: [
        "id",
        "assignment_id",
        "assignment_identifier",
        "scope_type",
        "scope_id",
        "scope_label",
        "tenant_id",
        "project_id",
      ],
      showGridlines: true,
      emptyMessage: "No scope records found.",
    }),
    [displayIdById],
  );

  const rowActions: RowAction<UserManagementScope>[] = useMemo(
    () => [
      {
        icon: "pi pi-pencil",
        label: "Edit",
        severity: "info",
        onClick: openEditModal,
      },
      {
        icon: "pi pi-check",
        label: "Activate",
        severity: "success",
        onClick: handleToggleActive,
        visible: (scope) => !scope.is_active,
      },
      {
        icon: "pi pi-times",
        label: "Deactivate",
        severity: "warn",
        onClick: handleToggleActive,
        visible: (scope) => scope.is_active,
      },
      {
        icon: "pi pi-trash",
        label: "Delete",
        severity: "error",
        onClick: handleDelete,
      },
    ],
    [],
  );

  return (
    <div className="p-4">
      {isError && (
        <div className="alert alert-danger mb-3">
          {extractErrorMessage(error, "Failed to load user management scopes")}
        </div>
      )}

      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3 p-3 rounded border bg-light">
        <button
          type="button"
          className="btn btn-dark d-inline-flex align-items-center gap-2"
          onClick={(event) => {
            event.preventDefault();
            event.stopPropagation();
            openCreateModal();
          }}
        >
          <i className="pi pi-plus" />
          Add Scope
        </button>
        <button
          type="button"
          className="btn btn-outline-primary d-inline-flex align-items-center gap-2"
          onClick={() => {
            clearFilters();
            handleGlobalFilterChange("");
            handleFiltersChange({});
          }}
        >
          <i className="pi pi-filter-slash" />
          Clear Filters
        </button>
      </div>

      <ReusableDataTable
        data={sortedTableData}
        config={tableConfig}
        loading={isLoading}
        selectedRows={selectedRows}
        onSelectionChange={handleSelectionChange}
        onFiltersChange={handleFiltersChange}
        onGlobalFilterChange={handleGlobalFilterChange}
        externalFilters={filters}
        externalGlobalFilter={globalFilter}
        rowActions={rowActions}
      />

      {showModal && (
        <div
          className="modal d-block"
          tabIndex={-1}
          role="dialog"
          aria-modal="true"
          style={{ backgroundColor: "rgba(0, 0, 0, 0.45)" }}
          onClick={closeModal}
        >
          <div
            className="modal-dialog modal-dialog-centered modal-lg"
            role="document"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="modal-content">
              <div className="modal-header">
                <h5 className="modal-title">
                  {editingScope ? `Edit Scope #${editingScope.id}` : "Add User Management Scope"}
                </h5>
                <button type="button" className="btn-close" aria-label="Close" onClick={closeModal} />
              </div>
              <div className="modal-body">
                <form onSubmit={handleSubmit}>
          <div className="row g-3">
            <div className="col-md-6">
              <label className="form-label">Assignment (ID-Role-Transfer) *</label>
              <select
                className="form-select"
                value={formData.assignment_id}
                onChange={(event) =>
                  setFormData((prev) => ({
                    ...prev,
                    assignment_id: event.target.value,
                  }))
                }
                required
                disabled={isFormOptionsLoading && assignmentSelectOptions.length === 0}
              >
                <option value="">Select Assignment</option>
                {assignmentSelectOptions.map((option) => (
                  <option key={`assignment-${option.value}`} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="col-md-6">
              <label className="form-label">Scope Type *</label>
              <select
                className="form-select"
                value={formData.scope_type}
                onChange={(event) =>
                  setFormData((prev) => ({
                    ...prev,
                    scope_type: event.target.value as ScopeType,
                    scope_id: "",
                    scope_label: "",
                  }))
                }
                required
              >
                {SCOPE_TYPE_OPTIONS.map((scopeType) => (
                  <option key={scopeType} value={scopeType}>
                    {scopeType}
                  </option>
                ))}
              </select>
            </div>

            <div className="col-md-6">
              <label className="form-label">Scope ID *</label>
              <select
                className="form-select"
                value={formData.scope_id}
                onChange={(event) => {
                  const selectedValue = event.target.value;
                  const selectedOption = currentScopeOptions.find(
                    (option) => option.value === selectedValue,
                  );
                  setFormData((prev) => ({
                    ...prev,
                    scope_id: selectedValue,
                    scope_label: selectedOption?.label ?? "",
                  }));
                }}
                required
                disabled={(scopeOptionsLoading[formData.scope_type] ?? false) && currentScopeOptions.length === 0}
              >
                <option value="">
                  {scopeOptionsLoading[formData.scope_type] ? "Loading scope options..." : "Select Scope ID"}
                </option>
                {currentScopeOptions.map((option) => (
                  <option key={`scope-id-${formData.scope_type}-${option.value}`} value={option.value}>
                    {option.value} - {option.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="col-md-6">
              <label className="form-label">Scope Label</label>
              <select
                className="form-select"
                value={formData.scope_id}
                onChange={(event) => {
                  const selectedId = event.target.value;
                  const selectedOption = scopeLabelOptions.find(
                    (option) => option.value === selectedId,
                  );
                  setFormData((prev) => ({
                    ...prev,
                    scope_id: selectedId,
                    scope_label: selectedOption?.label ?? prev.scope_label,
                  }));
                }}
              >
                <option value="">Select Scope Label</option>
                {scopeLabelOptions.map((option) => (
                  <option key={`scope-label-${formData.scope_type}-${option.value}`} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="col-md-6">
              <label className="form-label">Tenant ID</label>
              <select
                className="form-select"
                value={formData.tenant_id}
                onChange={(event) =>
                  setFormData((prev) => ({
                    ...prev,
                    tenant_id: event.target.value,
                    project_id:
                      prev.project_id &&
                      projectOptions.some(
                        (option) =>
                          option.value === prev.project_id &&
                          String(option.tenantId ?? "") === event.target.value,
                      )
                        ? prev.project_id
                        : "",
                  }))
                }
                disabled={isFormOptionsLoading && tenantSelectOptions.length === 0}
              >
                <option value="">Select Tenant</option>
                {tenantSelectOptions.map((option) => (
                  <option key={`tenant-${option.value}`} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="col-md-6">
              <label className="form-label">Project ID</label>
              <select
                className="form-select"
                value={formData.project_id}
                onChange={(event) =>
                  setFormData((prev) => ({
                    ...prev,
                    project_id: event.target.value,
                  }))
                }
                disabled={isFormOptionsLoading && filteredProjectOptions.length === 0}
              >
                <option value="">Select Project</option>
                {filteredProjectOptions.map((option) => (
                  <option key={`project-${option.value}`} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="col-12">
              <div className="form-check form-switch">
                <input
                  id="scope-is-active"
                  className="form-check-input"
                  type="checkbox"
                  checked={formData.is_active}
                  onChange={(event) =>
                    setFormData((prev) => ({
                      ...prev,
                      is_active: event.target.checked,
                    }))
                  }
                />
                <label className="form-check-label" htmlFor="scope-is-active">
                  Active
                </label>
              </div>
            </div>
          </div>

                  <div className="d-flex justify-content-end gap-2 mt-4">
                    <button type="button" className="btn btn-outline-secondary" onClick={closeModal}>
                      Cancel
                    </button>
                    <button type="submit" className="btn btn-primary" disabled={loadingAction}>
                      {loadingAction ? "Saving..." : editingScope ? "Update Scope" : "Create Scope"}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
