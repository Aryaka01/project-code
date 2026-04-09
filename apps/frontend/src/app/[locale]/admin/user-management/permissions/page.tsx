"use client";

import { useRef, useState, useMemo, useCallback, useEffect } from "react";
import { Button } from "primereact/button";
import { Dialog } from "primereact/dialog";
import { Toast } from "primereact/toast";
import { Tag } from "primereact/tag";
import { Toolbar } from "primereact/toolbar";
import { InputText } from "primereact/inputtext";
import { Dropdown } from "primereact/dropdown";

import { useDataTableManager } from "@/hooks/useDataTableManager";
import apiClient from "@/lib/api-client";


import {
  usePermissions,
  useCreatePermission,
  useUpdatePermission,
  useDeletePermission,
} from "@/hooks/userManagement/usePermissions";


import { ReusableDataTable } from "@/components/DataTable/ReusableDataTable";
import {
  ReusableDataTableConfig,
  RowAction,
} from "@/components/DataTable/types";

/* ------------------------- */
/* Interfaces */
/* ------------------------- */

export interface Permission {
  id: number;
  module_id: number;
  action: string;
  description?: string;
  is_active: boolean;
  created_at: string;

  module?: {
    id: number;
    code: string;
    name: string;
  };
}

/* ------------------------- */
/* Component */
/* ------------------------- */

export default function PermissionsPage() {
  const toastRef = useRef<Toast>(null);

  const { data: permissions = [], isLoading } = usePermissions();
  const createPermission = useCreatePermission();
  const updatePermission = useUpdatePermission();
  const deletePermission = useDeletePermission();

  const [modules, setModules] = useState<any[]>([]);
  const [showDialog, setShowDialog] = useState(false);
  const [editingPermission, setEditingPermission] =
    useState<Permission | null>(null);

  const [formData, setFormData] = useState({
    module_id: "",
    action: "",
    description: "",
    is_active: true,
  });

  /* ------------------------- */
  /* Fetch Modules */
  /* ------------------------- */

  useEffect(() => {
    const fetchModules = async () => {
      try {
        const res = await apiClient.get("/modules");
        setModules(res.data || []);
      } catch {
        toastRef.current?.show({
          severity: "error",
          summary: "Error",
          detail: "Failed to load modules",
        });
      }
    };

    fetchModules();
  }, []);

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
  } = useDataTableManager<Permission>(permissions);

  /* ------------------------- */
  /* Reset */
  /* ------------------------- */

  const resetForm = useCallback(() => {
    setFormData({
      module_id: "",
      action: "",
      description: "",
      is_active: true,
    });
    setEditingPermission(null);
  }, []);

  /* ------------------------- */
  /* Submit */
  /* ------------------------- */

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const payload = {
      module_id: Number(formData.module_id),
      action: formData.action,
      description: formData.description || undefined,
      is_active: Boolean(formData.is_active),
    };

    try {
      if (editingPermission) {
        await updatePermission.mutateAsync({
          id: editingPermission.id,
          data: payload,
        });
        toastRef.current?.show({
          severity: "success",
          summary: "Success",
          detail: "Permission updated successfully",
        });
      } else {
        await createPermission.mutateAsync(payload);
        toastRef.current?.show({
          severity: "success",
          summary: "Success",
          detail: "Permission created successfully",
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

  const handleEdit = useCallback((permission: Permission) => {
    setEditingPermission(permission);
    setFormData({
      module_id: permission.module_id.toString(),
      action: permission.action,
      description: permission.description || "",
      is_active: permission.is_active,
    });
    setShowDialog(true);
  }, []);

  const handleDelete = useCallback(
    async (permission: Permission) => {
      if (!confirm(`Delete permission ${permission.action}?`)) return;

      try {
        await deletePermission.mutateAsync(permission.id);
        toastRef.current?.show({
          severity: "success",
          summary: "Deleted",
          detail: "Permission deleted successfully",
        });
      } catch (err: any) {
        toastRef.current?.show({
          severity: "error",
          summary: "Error",
          detail: err?.response?.data?.message,
        });
      }
    },
    [deletePermission],
  );

  /* ------------------------- */
  /* Table Config */
  /* ------------------------- */

  const tableConfig: ReusableDataTableConfig<Permission> = useMemo(
    () => ({
      columns: [
        { field: "id", header: "ID", width: "6%" },

        {
          field: "module_id",
          header: "Module",
          width: "15%",
          body: (p) => p.module?.name || "-",
        },

        {
          field: "action",
          header: "Action",
          width: "10%",
        },

        {
          field: "description",
          header: "Description",
          width: "20%",
          body: (p) => p.description || "-",
        },

        {
          field: "is_active",
          header: "Status",
          width: "10%",
          body: (p) => (
            <Tag value={p.is_active ? "Active" : "Inactive"} severity={p.is_active ? "success" : "danger"} />
          ),
        },

        {
          field: "created_at",
          header: "Created At",
          width: "10%",
          body: (p) =>
            new Date(p.created_at).toLocaleDateString("en-US", {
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
      globalFilterFields: ["action", "description"],
      stripedRows: true,
      showGridlines: true,
      emptyMessage: "No permissions found.",
    }),
    [modules],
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
            label="Add Permission"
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
        header={<div className="ey-dialog-title">{editingPermission ? "Edit Permission" : "Add Permission"}</div>}
        modal
        className="ey-dialog"
        style={{ width: "50vw" }}
      >
        <form onSubmit={handleSubmit}>
          <div className="row">

            <div className="col-md-6 mb-3">
              <label className="form-label">Module *</label>
              <select
                className="form-select mb-3"
                value={formData.module_id}
                required
                onChange={(e) =>
                  setFormData((prev) => ({
                    ...prev,
                    module_id: e.target.value,
                  }))
                }
              >
                <option value="">Select Module</option>
                {modules.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="col-md-6 mb-3">
              <label className="form-label">Action *</label>
              <InputText
                className="w-100"
                required
                value={formData.action}
                onChange={(e) =>
                  setFormData((prev) => ({
                    ...prev,
                    action: e.target.value.toUpperCase(),
                  }))
                }
              />
            </div>

            <div className="col-md-12 mb-3">
              <label className="form-label">Description</label>
              <InputText
                className="w-100"
                value={formData.description}
                onChange={(e) =>
                  setFormData((prev) => ({
                    ...prev,
                    description: e.target.value,
                  }))
                }
              />
            </div>
          </div>

          <div className="d-flex gap-3 justify-content-end mt-3 pt-3 border-top">
            <Button label="Cancel" severity="secondary" onClick={() => setShowDialog(false)} />
            <Button type="submit" label={editingPermission ? "Update" : "Create"} />
          </div>
        </form>
      </Dialog>
    </div>
  );
}