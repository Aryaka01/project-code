"use client";

import { useRef, useState, useMemo, useCallback, useEffect } from "react";
import { Button } from "primereact/button";
import { Dialog } from "primereact/dialog";
import { Toast } from "primereact/toast";
import { Tag } from "primereact/tag";
import { Toolbar } from "primereact/toolbar";
import { InputText } from "primereact/inputtext";
import { AxiosError } from "axios";
import "primereact/resources/themes/lara-light-blue/theme.css";
import "primereact/resources/primereact.min.css";
import "primeicons/primeicons.css";
import apiClient from "@/lib/api-client";
import { useDataTableManager } from "@/hooks/useDataTableManager";
import { ReusableDataTable } from "@/components/DataTable/ReusableDataTable";
import {
  ReusableDataTableConfig,
  RowAction,
} from "@/components/DataTable/types";

interface Tenant {
  id: number;
  name: string;
  slug: string;
}

interface Module {
  id: number;
  module_ID?: string;
  code: string;
  name: string;
  name_hindi?: string;
  route?: string;
  icon?: string;
  portal: "ADMIN" | "DEPARTMENT" | "APPLICANT";
  order: number;
  is_leaf: boolean;
  is_active: boolean;
  parent_id?: number;
  tenant_id?: number;
  updated_at: string;
  parent?: Module | null;
}

const portalOptions = [
  { value: "ADMIN", label: "Admin" },
  { value: "DEPARTMENT", label: "Department" },
  { value: "APPLICANT", label: "Applicant" },
];

export default function ModulePage() {
  const toastRef = useRef<Toast>(null);
  const [modules, setModules] = useState<Module[]>([]);
  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showDialog, setShowDialog] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [formData, setFormData] = useState({
    module_ID: "",
    code: "",
    name: "",
    name_hindi: "",
    route: "",
    icon: "",
    portal: "ADMIN" as "ADMIN" | "DEPARTMENT" | "APPLICANT",
    order: "0",
    is_leaf: true,
    is_active: true,
    parent_id: "",
    tenant_id: "",
  });

  const {
    data: tableData,
    selectedRows,
    filters,
    globalFilter,
    handleSelectionChange,
    handleGlobalFilterChange,
    handleFiltersChange,
    clearFilters,
  } = useDataTableManager<Module>(modules);

  // Helper function to reset form
  const resetForm = useCallback(() => {
    setFormData({
      module_ID: "",
      code: "",
      name: "",
      name_hindi: "",
      route: "",
      icon: "",
      portal: "ADMIN",
      order: "0",
      is_leaf: true,
      is_active: true,
      parent_id: "",
      tenant_id: "",
    });
    setEditingId(null);
  }, []);

  // Fetch both modules and tenants
  const fetchData = useCallback(async () => {
    try {
      setIsLoading(true);
      const [modulesRes, tenantsRes] = await Promise.all([
        apiClient.get("/modules"),
        apiClient.get("/tenants"),
      ]);

      setModules(modulesRes.data || []);
      setTenants(tenantsRes.data || []);
    } catch (error: unknown) {
      const axiosError = error as AxiosError<{ message: string }>;
      console.error("Failed to fetch data:", error);
      toastRef.current?.show({
        severity: "error",
        summary: "Error",
        detail: axiosError.response?.data?.message || "Error fetching data",
      });
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Helper function to generate module code from name
  const generateModuleCode = useCallback((name: string): string => {
    if (!name) return "";

    // Extract first letter of each word, uppercase
    const words = name.split(/\s+/).filter((w) => w.length > 0);
    const abbrev = words.map((word) => word[0].toUpperCase()).join('');

    return abbrev;
  }, []);

  const handleInputChange = useCallback(
    (
      e: React.ChangeEvent<
        HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
      >,
    ) => {
      const { name, value, type } = e.target as
        | HTMLInputElement
        | HTMLTextAreaElement
        | HTMLSelectElement;
      const checked = (e.target as HTMLInputElement).checked;

      setFormData((prev) => {
        const updated = {
          ...prev,
          [name]: type === "checkbox" ? checked : value,
        };

        // Auto-generate code when name changes (only for new modules)
        if (!editingId && name === 'name') {
          if (value) {
            updated.code = generateModuleCode(value);
          }
        }

        return updated;
      });
    },
    [editingId, generateModuleCode],
  );

  const handleEdit = useCallback((module: Module) => {
    setFormData({
      module_ID: module.module_ID || "",
      code: module.code,
      name: module.name,
      name_hindi: module.name_hindi || "",
      route: module.route || "",
      icon: module.icon || "",
      portal: module.portal,
      order: module.order.toString(),
      is_leaf: module.is_leaf,
      is_active: module.is_active,
      parent_id: module.parent_id ? module.parent_id.toString() : "",
      tenant_id: module.tenant_id ? module.tenant_id.toString() : "",
    });
    setEditingId(module.id);
    setShowDialog(true);
  }, []);

  const handleDelete = useCallback(
    async (module: Module) => {
      if (confirm(`Are you sure you want to delete ${module.name}?`)) {
        try {
          await apiClient.delete(`/modules/${module.id}`);
          toastRef.current?.show({
            severity: "success",
            summary: "Success",
            detail: "Module deleted successfully",
          });
          fetchData();
        } catch (error: unknown) {
          const axiosError = error as AxiosError<{ message: string }>;
          toastRef.current?.show({
            severity: "error",
            summary: "Error",
            detail:
              axiosError.response?.data?.message || "Error deleting module",
          });
        }
      }
    },
    [fetchData],
  );

  const handleToggle = useCallback(
    async (module: Module) => {
      try {
        const submitData: Record<string, unknown> = {
          code: module.code,
          name: module.name,
          portal: module.portal,
          order: module.order,
          is_leaf: module.is_leaf,
          is_active: !module.is_active,
          tenant_id: module.tenant_id,
        };
        if (module.name_hindi) submitData.name_hindi = module.name_hindi;
        if (module.route) submitData.route = module.route;
        if (module.icon) submitData.icon = module.icon;
        if (module.parent_id) submitData.parent_id = module.parent_id;

        await apiClient.patch(`/modules/${module.id}`, submitData);
        toastRef.current?.show({
          severity: "success",
          summary: "Success",
          detail: `Module ${module.is_active ? "deactivated" : "activated"} successfully`,
        });
        fetchData();
      } catch (error: unknown) {
        const axiosError = error as AxiosError<{ message: string }>;
        toastRef.current?.show({
          severity: "error",
          summary: "Error",
          detail:
            axiosError.response?.data?.message ||
            "Error updating module status",
        });
      }
    },
    [fetchData],
  );

  const handleSubmit = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      try {
        if (!formData.tenant_id) {
          toastRef.current?.show({
            severity: "error",
            summary: "Error",
            detail: "Please select a tenant",
          });
          return;
        }

        const submitData: Record<string, unknown> = {
          code: formData.code,
          name: formData.name,
          portal: formData.portal,
          order: parseInt(formData.order) || 0,
          is_leaf: formData.is_leaf,
          is_active: formData.is_active,
          tenant_id: parseInt(formData.tenant_id, 10),
        };

        if (formData.name_hindi) submitData.name_hindi = formData.name_hindi;
        if (formData.route) submitData.route = formData.route;
        if (formData.icon) submitData.icon = formData.icon;
        if (formData.parent_id)
          submitData.parent_id = parseInt(formData.parent_id);

        if (editingId) {
          await apiClient.patch(`/modules/${editingId}`, submitData);
          toastRef.current?.show({
            severity: "success",
            summary: "Success",
            detail: "Module updated successfully",
          });
        } else {
          await apiClient.post("/modules", submitData);
          toastRef.current?.show({
            severity: "success",
            summary: "Success",
            detail: "Module created successfully",
          });
        }

        resetForm();
        setShowDialog(false);
        fetchData();
      } catch (error: unknown) {
        const axiosError = error as AxiosError<{ message: string }>;
        toastRef.current?.show({
          severity: "error",
          summary: "Error",
          detail: axiosError.response?.data?.message || "Error saving module",
        });
      }
    },
    [formData, editingId, resetForm, fetchData],
  );

  // Filter modules that can be parents (exclude current module when editing)
  const availableParents = modules.filter(
    (m) => !editingId || m.id !== editingId,
  );

  // Memoized table config
  const tableConfig: ReusableDataTableConfig<Module> = useMemo(
    () => ({
      columns: [
        { field: "id", header: "ID", width: "5%", filterType: "none" },
        {
          field: "module_ID",
          header: "Module ID",
          width: "10%",
          filterType: "text",
          body: (row) => (
            <span className="badge bg-warning text-dark">{row.module_ID || "-"}</span>
          ),
        },
        {
          field: "code",
          header: "Code",
          width: "10%",
          filterType: "text",
          body: (row) => (
            <span className="badge bg-light text-dark border">{row.code}</span>
          ),
        },
        {
          field: "name",
          header: "Module Name",
          width: "25%",
          filterType: "text",
          body: (row) => (
            <div>
              <span className="font-semibold">{row.name}</span>
              {row.name_hindi && (
                <div className="small text-muted">{row.name_hindi}</div>
              )}
              {row.route && (
                <div className="small text-info">Route: {row.route}</div>
              )}
            </div>
          ),
        },
        {
          field: "portal",
          header: "Portal",
          width: "12%",
          filterType: "select",
          filterOptions: portalOptions,
          body: (row) => (
            <Tag
              value={row.portal}
              severity={
                row.portal === "ADMIN"
                  ? "danger"
                  : row.portal === "DEPARTMENT"
                    ? "info"
                    : "warning"
              }
            />
          ),
        },
        {
          field: "parent",
          header: "Parent",
          width: "12%",
          filterType: "none",
          body: (row) => <span>{row.parent?.name || "-"}</span>,
        },
        {
          field: "is_active",
          header: "Status",
          width: "10%",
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
          field: "updated_at",
          header: "Last Updated",
          width: "12%",
          filterType: "date",
          body: (row) => new Date(row.updated_at).toLocaleDateString(),
        },
      ],
      dataKey: "id",
      rows: 10,
      rowsPerPageOptions: [5, 10, 25, 50],
      globalFilterFields: ["name", "code"],
      selectable: true,
      selectionMode: "multiple",
      paginator: true,
      stripedRows: true,
      showGridlines: true,
      emptyMessage: "No modules found.",
    }),
    [],
  );

  // Memoized row actions
  const rowActions: RowAction<Module>[] = useMemo(
    () => [
      {
        icon: "pi pi-pencil",
        label: "Edit",
        severity: "info",
        onClick: (module) => handleEdit(module),
        tooltip: "Edit",
      },
      {
        icon: "pi pi-check",
        label: "Activate",
        severity: "success",
        onClick: (module) => handleToggle(module),
        tooltip: "Activate",
        visible: (module) => !module.is_active,
      },
      {
        icon: "pi pi-times",
        label: "Deactivate",
        severity: "warn",
        onClick: (module) => handleToggle(module),
        tooltip: "Deactivate",
        visible: (module) => module.is_active,
      },
      {
        icon: "pi pi-trash",
        label: "Delete",
        severity: "error",
        onClick: (module) => handleDelete(module),
        tooltip: "Delete",
      },
    ],
    [handleEdit, handleToggle, handleDelete],
  );

  const leftToolbarTemplate = useCallback(
    () => (
      <Button
        label="Add Module"
        icon="pi pi-plus"
        severity="success"
        onClick={() => {
          resetForm();
          setShowDialog(true);
        }}
      />
    ),
    [resetForm],
  );

  const rightToolbarTemplate = useCallback(
    () => (
      <Button
        label="Clear Filters"
        icon="pi pi-filter-slash"
        severity="secondary"
        outlined
        onClick={() => {
          clearFilters();
          handleGlobalFilterChange("");
          handleFiltersChange({});
        }}
      />
    ),
    [clearFilters, handleGlobalFilterChange, handleFiltersChange],
  );

  return (
    <div className="p-4">
      <Toast ref={toastRef} />
      <div className="mb-4">
        <h1 className="h2 mb-3">Modules Management</h1>
        <Toolbar
          left={leftToolbarTemplate}
          right={rightToolbarTemplate}
          className="mb-3"
        />
      </div>

      <ReusableDataTable
        data={tableData}
        config={tableConfig}
        loading={isLoading}
        selectedRows={selectedRows}
        onSelectionChange={handleSelectionChange}
        onFiltersChange={handleFiltersChange}
        onGlobalFilterChange={handleGlobalFilterChange}
        rowActions={rowActions}
        externalFilters={filters}
        externalGlobalFilter={globalFilter}
      />

      <Dialog
        visible={showDialog}
        onHide={() => {
          resetForm();
          setShowDialog(false);
        }}
        header={editingId ? "Edit Module" : "Add New Module"}
        modal
        style={{ width: "50vw" }}
        breakpoints={{ "960px": "75vw", "640px": "90vw" }}
      >
        <form onSubmit={handleSubmit}>
          {/* Tenant Selection - First Field */}
          <div className="mb-3">
            <label htmlFor="tenant_id" className="form-label">
              Tenant *
            </label>
            <select
              id="tenant_id"
              name="tenant_id"
              value={formData.tenant_id}
              onChange={handleInputChange}
              className="form-select"
              required
            >
              <option value="">Select a tenant</option>
              {tenants.map((tenant) => (
                <option key={tenant.id} value={tenant.id.toString()}>
                  {tenant.name}
                </option>
              ))}
            </select>
          </div>

          {/* Parent Module Selection */}
          <div className="mb-3">
            <label htmlFor="parent_id" className="form-label">
              Parent Module
            </label>
            <select
              id="parent_id"
              name="parent_id"
              value={formData.parent_id}
              onChange={handleInputChange}
              className="form-select"
            >
              <option value="">No Parent</option>
              {availableParents.map((module) => (
                <option key={module.id} value={module.id.toString()}>
                  {module.name} ({module.code})
                </option>
              ))}
            </select>
          </div>

          {/* Portal Selection */}
          <div className="mb-3">
            <label htmlFor="portal" className="form-label">
              Portal *
            </label>
            <select
              id="portal"
              name="portal"
              value={formData.portal}
              onChange={handleInputChange}
              className="form-select"
              required
            >
              {portalOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>

          {/* Module Name */}
          <div className="mb-3">
            <label htmlFor="name" className="form-label">
              Module Name *
            </label>
            <InputText
              id="name"
              name="name"
              value={formData.name}
              onChange={handleInputChange}
              placeholder="Enter module name"
              className="w-100"
              required
            />
          </div>

          {/* Module ID */}
          <div className="mb-3">
            <label htmlFor="module_ID" className="form-label">
              Module ID
            </label>
            <InputText
              id="module_ID"
              name="module_ID"
              value={formData.module_ID}
              disabled
              placeholder={editingId ? "" : "Auto-generated"}
              className="w-100"
            />
            <small className="text-muted">
              {editingId ? "Auto-generated identifier" : "Auto-generated on creation"}
            </small>
          </div>

          {/* Module Code */}
          <div className="mb-3">
            <label htmlFor="code" className="form-label">
              Module Code {!editingId ? "*" : ""}
            </label>
            <InputText
              id="code"
              name="code"
              value={formData.code}
              onChange={handleInputChange}
              placeholder={!editingId ? "Auto-generated from module name" : "Enter module code"}
              className="w-100"
              disabled={!editingId}
              required={editingId ? false : true}
            />
            <small className="text-muted">
              {!editingId
                ? "Automatically generated as first letter of each word (e.g., 'User Management' → 'UM')"
                : "Unique identifier (cannot be changed)"}
            </small>
          </div>

          {/* Name in Hindi */}
          <div className="mb-3">
            <label htmlFor="name_hindi" className="form-label">
              Name in Hindi
            </label>
            <InputText
              id="name_hindi"
              name="name_hindi"
              value={formData.name_hindi}
              onChange={handleInputChange}
              placeholder="हिंदी में नाम दर्ज करें"
              className="w-100"
            />
          </div>

          {/* Module Path (Route) */}
          <div className="mb-3">
            <label htmlFor="route" className="form-label">
              Module Path
            </label>
            <InputText
              id="route"
              name="route"
              value={formData.route}
              onChange={handleInputChange}
              placeholder="/admin/dashboard"
              className="w-100"
            />
          </div>

          {/* Select Icon (Empty Dropdown) */}
          <div className="mb-3">
            <label htmlFor="icon" className="form-label">
              Select Icon
            </label>
            <select
              id="icon"
              name="icon"
              value={formData.icon}
              onChange={handleInputChange}
              className="form-select"
            >
              <option value="">Choose an icon...</option>
              {/* Icon options can be added here in future */}
            </select>
          </div>

          {/* Order and Is Leaf Checkbox */}
          <div className="row">
            <div className="col-md-6 mb-3">
              <label htmlFor="order" className="form-label">
                Order
              </label>
              <InputText
                id="order"
                type="number"
                name="order"
                value={formData.order}
                onChange={handleInputChange}
                placeholder="0"
                className="w-100"
                min="0"
              />
            </div>
            <div className="col-md-6 mb-3">
              <div className="form-check pt-5">
                <input
                  id="is_leaf"
                  className="form-check-input"
                  type="checkbox"
                  name="is_leaf"
                  checked={formData.is_leaf}
                  onChange={handleInputChange}
                />
                <label className="form-check-label" htmlFor="is_leaf">
                  Does this module have no sub-modules?
                </label>
              </div>
            </div>
          </div>

          {/* Active Status */}
          <div className="form-check mb-4">
            <input
              id="is_active"
              className="form-check-input"
              type="checkbox"
              name="is_active"
              checked={formData.is_active}
              onChange={handleInputChange}
            />
            <label className="form-check-label" htmlFor="is_active">
              Active
            </label>
          </div>

          {/* Submit Buttons */}
          <div className="d-flex gap-2 justify-content-end">
            <Button
              label="Cancel"
              severity="secondary"
              onClick={() => {
                resetForm();
                setShowDialog(false);
              }}
            />
            <Button label={editingId ? "Update" : "Create"} type="submit" />
          </div>
        </form>
      </Dialog>
    </div>
  );
}
