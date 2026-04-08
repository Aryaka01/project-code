"use client";

import { useRef, useState, useMemo, useCallback, useEffect } from "react";
import { Button } from "primereact/button";
import { Dialog } from "primereact/dialog";
import { Toast } from "primereact/toast";
import { Tag } from "primereact/tag";
import { Toolbar } from "primereact/toolbar";
import { InputText } from "primereact/inputtext";
import { useDataTableManager } from "@/hooks/useDataTableManager";
import apiClient from "@/lib/api-client";

import {
  useRoles,
  useCreateRole,
  useUpdateRole,
  useDeleteRole,
} from "@/hooks/userManagement/useRoles";

import { ReusableDataTable } from "@/components/DataTable/ReusableDataTable";
import {
  ReusableDataTableConfig,
  RowAction,
} from "@/components/DataTable/types";

/* ------------------------- */
/* Interfaces */
/* ------------------------- */

interface Tenant {
  id: number;
  name: string;
}

export interface Role {
  id: number;
  name: string;
  description?: string;
  tenant_id?: number;
  parent_id?: number | null;
  level?: number;
  is_system: boolean;
  created_at: string;
  updated_at: string;
  roleProjects?: {
    project: any;
  }[];
}

/* ------------------------- */
/* Component */
/* ------------------------- */

export default function RolesPage() {
  const toastRef = useRef<Toast>(null);

  const { data: roles = [], isLoading } = useRoles();
  const createRole = useCreateRole();
  const updateRole = useUpdateRole();
  const deleteRole = useDeleteRole();

  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [showDialog, setShowDialog] = useState(false);
  const [editingRole, setEditingRole] = useState<Role | null>(null);

  const [formData, setFormData] = useState({
    name: "",
    description: "",
    tenant_id: "",
    parent_id: "",
    level: 0,
    projectIds: [] as number[],
  });

  /* ------------------------- */
  /* Fetch Tenants */
  /* ------------------------- */

  useEffect(() => {
    const fetchTenants = async () => {
      try {
        const res = await apiClient.get("/tenants");
        setTenants(res.data || []);
      } catch {
        toastRef.current?.show({
          severity: "error",
          summary: "Error",
          detail: "Failed to load tenants",
        });
      }
    };

    fetchTenants();
  }, []);

  /* ------------------------- */
  /* Parent Role Handler */
  /* ------------------------- */

  const handleParentChange = (parentId: string) => {
    const parentRole = roles.find((r: Role) => r.id === Number(parentId));

    setFormData((prev) => ({
      ...prev,
      parent_id: parentId,
      level: parentRole?.level !== undefined ? parentRole.level + 1 : 0,
    }));
  };

  /* ------------------------- */
  /* DataTable Manager */
  /* ------------------------- */

  const {
    data: tableData,
    selectedRows,
    filters,
    globalFilter,
    handleSelectionChange,
    handleGlobalFilterChange,
    handleFiltersChange,
    clearFilters,
  } = useDataTableManager<Role>(roles);

  /* ------------------------- */
  /* Helpers */
  /* ------------------------- */

  const resetForm = useCallback(() => {
    setFormData({
      name: "",
      description: "",
      tenant_id: "",
      parent_id: "",
      level: 0,
      projectIds: [],
    });
    setEditingRole(null);
  }, []);

  /* ------------------------- */
  /* Submit */
  /* ------------------------- */

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const payload = {
      name: formData.name,
      description: formData.description || undefined,
      tenant_id: formData.tenant_id ? Number(formData.tenant_id) : undefined,
      parent_id: formData.parent_id ? Number(formData.parent_id) : null,
      level: formData.level,
    };

    try {
      if (editingRole) {
        await updateRole.mutateAsync({
          id: editingRole.id,
          data: payload,
        });
        toastRef.current?.show({
          severity: "success",
          summary: "Success",
          detail: "Role updated successfully",
        });
      } else {
        await createRole.mutateAsync(payload);
        toastRef.current?.show({
          severity: "success",
          summary: "Success",
          detail: "Role created successfully",
        });
      }

      resetForm();
      setShowDialog(false);
    } catch (err: any) {
      toastRef.current?.show({
        severity: "error",
        summary: "Error",
        detail: err?.response?.data?.message || "Operation failed",
      });
    }
  };

  /* ------------------------- */
  /* Edit / Delete */
  /* ------------------------- */

  const handleEdit = useCallback((role: Role) => {
    setEditingRole(role);
    setFormData({
      name: role.name,
      description: role.description || "",
      tenant_id: role.tenant_id?.toString() || "",
      parent_id: role.parent_id?.toString() || "",
      level: role.level ?? 0,
      projectIds: role.roleProjects?.map((rp) => rp.project?.id) || [],
    });
    setShowDialog(true);
  }, []);

  const handleDelete = useCallback(
    async (role: Role) => {
      if (role.is_system) {
        toastRef.current?.show({
          severity: "warn",
          summary: "Not Allowed",
          detail: "System roles cannot be deleted",
        });
        return;
      }

      if (!confirm(`Are you sure you want to delete ${role.name}?`)) return;

      try {
        await deleteRole.mutateAsync(role.id);
        toastRef.current?.show({
          severity: "success",
          summary: "Deleted",
          detail: "Role deleted successfully",
        });
      } catch (err: any) {
        toastRef.current?.show({
          severity: "error",
          summary: "Error",
          detail: err?.response?.data?.message,
        });
      }
    },
    [deleteRole],
  );

  /* ------------------------- */
  /* Table Config */
  /* ------------------------- */

  const tableConfig: ReusableDataTableConfig<Role> = useMemo(
    () => ({
      columns: [
        { field: "id", header: "ID", width: "5%" },
        {
          field: "name",
          header: "Role Name",
          filterType: "text",
          width: "10%",
          body: (r) => <span className="font-semibold">{r.name}</span>,
        },
        {
          field: "description",
          header: "Description",
          width: "15%",
          body: (r) => r.description || "-",
        },
        {
          field: "tenant_id",
          header: "Tenant",
          width: "10%",

          body: (r) => {
            const tenant = tenants.find((t: Tenant) => t.id === r.tenant_id);
            return tenant?.name || "-";
          },
        },
        {
          field: "projects",
          header: "Projects",
          width: "10%",
          body: (r) => {
            const projects =
              r.roleProjects?.map((rp) => rp.project?.name).filter(Boolean) ||
              [];
            if (!projects.length) return "-";
            return (
              <div className="flex flex-wrap gap-1">
                {projects.map((name, idx) => (
                  <Tag key={idx} value={name} severity="info" />
                ))}
              </div>
            );
          },
        },
        {
          field: "parent_id",
          header: "Parent",
          width: "10%",
          body: (r) => r.parent_id || "-",
        },
        {
          field: "level",
          header: "Level",
          width: "5%",
          body: (r) => r.level || "-",
        },
        {
          field: "is_system",
          header: "Type",
          width: "10%",
          body: (r) => (
            <Tag
              value={r.is_system ? "System" : "Custom"}
              severity={r.is_system ? "danger" : "info"}
            />
          ),
        },
        {
          field: "created_at",
          header: "Created Date",
          width: "10%",
          body: (r) =>
            new Date(r.created_at).toLocaleDateString("en-US", {
              year: "numeric",
              month: "short",
              day: "numeric",
            }),
        },
      ],
      dataKey: "id",
      rows: 10,
      paginator: true,
      selectable: true,
      selectionMode: "multiple",
      globalFilterFields: ["name", "description"],
      stripedRows: true,
      showGridlines: true,
      emptyMessage: "No roles found.",
    }),
    [tenants],
  );

  /* ------------------------- */
  /* Render */
  /* ------------------------- */

  return (
    <div className="p-4">
      <Toast ref={toastRef} />

      <Toolbar
        left={
          <Button
            label="Add Role"
            icon="pi pi-plus"
            severity="success"
            onClick={() => {
              resetForm();
              setShowDialog(true);
            }}
          />
        }
        right={
          <Button
            label="Clear Filters"
            icon="pi pi-filter-slash"
            outlined
            onClick={() => {
              clearFilters();
              handleGlobalFilterChange("");
              handleFiltersChange({});
            }}
          />
        }
        className="mb-3"
      />

      <ReusableDataTable
        data={tableData}
        config={tableConfig}
        loading={isLoading}
        selectedRows={selectedRows}
        onSelectionChange={handleSelectionChange}
        onFiltersChange={handleFiltersChange}
        onGlobalFilterChange={handleGlobalFilterChange}
        externalFilters={filters}
        externalGlobalFilter={globalFilter}
        rowActions={[
          { icon: "pi pi-pencil", label: "Edit", onClick: handleEdit },
          {
            icon: "pi pi-trash",
            label: "Delete",
            severity: "error",
            visible: (r) => !r.is_system,
            onClick: handleDelete,
          },
        ]}
      />

      <Dialog
        visible={showDialog}
        onHide={() => {
          resetForm();
          setShowDialog(false);
        }}
        header={
          <div className="ey-dialog-title">
            {editingRole ? "Edit Role" : "Add New Role"}
          </div>
        }
        modal
        className="ey-dialog"
        style={{ width: "50vw" }}
        breakpoints={{ "960px": "75vw", "640px": "90vw" }}
      >
        <form onSubmit={handleSubmit} className="text-sm">
          <div className="row">
            <div className="col-md-6 mb-3">
              <label className="form-label">Role Name *</label>
              <InputText
                value={formData.name}
                onChange={(e) =>
                  setFormData((prev) => ({ ...prev, name: e.target.value }))
                }
                className="w-100 mb-3"
                required
              />
            </div>

            <div className="col-md-6 mb-3">
              <label className="form-label">Description</label>
              <InputText
                value={formData.description}
                onChange={(e) =>
                  setFormData((prev) => ({
                    ...prev,
                    description: e.target.value,
                  }))
                }
                className="w-100 mb-3"
              />
            </div>

            <div className="col-md-6 mb-3">
              <label className="form-label">Tenant *</label>
              <select
                className="form-select mb-3"
                value={formData.tenant_id}
                required
                onChange={(e) =>
                  setFormData((prev) => ({
                    ...prev,
                    tenant_id: e.target.value,
                    parent_id: "",
                    level: 0,
                  }))
                }
              >
                <option value="">Select Tenant</option>
                {tenants.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="col-md-6 mb-3">
              <label className="form-label">Parent Role</label>
              <select
                className="form-select mb-3"
                value={formData.parent_id}
                onChange={(e) => handleParentChange(e.target.value)}
              >
                <option value="">None</option>
                {roles
                  .filter((r: Role) => !editingRole || r.id !== editingRole.id)
                  .map((r: Role) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
              </select>
            </div>

            <div className="col-md-6 mb-3">
              <label className="form-label">Level</label>
              <InputText
                value={String(formData.level)}
                disabled
                className="w-100 mb-3"
              />
            </div>
          </div>

          <div className="d-flex gap-3 justify-content-end mt-3 pt-3 border-top">
            <Button
              label="Cancel"
              severity="secondary"
              onClick={() => setShowDialog(false)}
            />
            <Button type="submit" label={editingRole ? "Update" : "Create"} />
          </div>
        </form>
      </Dialog>
    </div>
  );
}
