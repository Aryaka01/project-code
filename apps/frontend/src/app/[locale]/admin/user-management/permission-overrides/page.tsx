"use client";

import { useRef, useState, useMemo, useCallback } from "react";
import { Button } from "primereact/button";
import { Dialog } from "primereact/dialog";
import { Toast } from "primereact/toast";
import { Tag } from "primereact/tag";
import { Toolbar } from "primereact/toolbar";
import { InputText } from "primereact/inputtext";

import { useAuth } from "@/hooks/useAuth";
import { useDataTableManager } from "@/hooks/useDataTableManager";

import {
    useUserAssignmentPermissionOverrides,
    useCreateUserAssignmentPermissionOverride,
    useUpdateUserAssignmentPermissionOverride,
    useDeleteUserAssignmentPermissionOverride,
} from "@/hooks/userManagement/useUserAssignmentPermissionOverrides";

import { ReusableDataTable } from "@/components/DataTable/ReusableDataTable";
import { ReusableDataTableConfig, RowAction } from "@/components/DataTable/types";

/* ======================================================================= */

export default function PermissionOverridesPage() {
    const toastRef = useRef<Toast>(null);
    const { user } = useAuth();

    const { data = [], isLoading } =
        useUserAssignmentPermissionOverrides();

    const createOverride = useCreateUserAssignmentPermissionOverride();
    const updateOverride = useUpdateUserAssignmentPermissionOverride();
    const deleteOverride = useDeleteUserAssignmentPermissionOverride();

    const [showDialog, setShowDialog] = useState(false);
    const [editing, setEditing] = useState<any>(null);

    const [formData, setFormData] = useState<{
        assignment_id: string;
        permission_id: string;
        effect: "ALLOW" | "DENY";
        reason: string;
        is_active: boolean;
    }>({
        assignment_id: "",
        permission_id: "",
        effect: "ALLOW",
        reason: "",
        is_active: true,
    });

    /* ------------------------- */
    /* DataTable Manager */
    /* ------------------------- */

    const {
        data: tableData,
        filters,
        globalFilter,
        handleGlobalFilterChange,
        handleFiltersChange,
        clearFilters,
    } = useDataTableManager(data);

    /* ------------------------- */
    /* created_by logic */
    /* ------------------------- */

    const assignedById: number | null =
        editing?.created_by != null
            ? Number(editing.created_by)
            : user?.id != null
                ? Number(user.id)
                : null;

    /* ------------------------- */
    /* Handlers */
    /* ------------------------- */

    const resetForm = () => {
        setFormData({
            assignment_id: "",
            permission_id: "",
            effect: "ALLOW",
            reason: "",
            is_active: true,
        });
        setEditing(null);
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        if (!formData.assignment_id || !formData.permission_id) {
            toastRef.current?.show({
                severity: "warn",
                summary: "Validation",
                detail: "Assignment ID and Permission ID are required",
            });
            return;
        }

        try {
            if (editing) {
                await updateOverride.mutateAsync({
                    id: editing.id,
                    data: {
                        effect: formData.effect,
                        reason: formData.reason || undefined,
                        is_active: formData.is_active,
                    },
                });
            } else {
                await createOverride.mutateAsync({
                    assignment_id: Number(formData.assignment_id),
                    permission_id: Number(formData.permission_id),
                    effect: formData.effect,
                    reason: formData.reason || undefined,
                    is_active: formData.is_active,
                    created_by: assignedById,
                });
            }

            toastRef.current?.show({
                severity: "success",
                summary: "Success",
                detail: editing ? "Override updated" : "Override created",
            });

            setShowDialog(false);
            resetForm();
        } catch {
            toastRef.current?.show({
                severity: "error",
                summary: "Error",
                detail: "Operation failed",
            });
        }
    };

    const handleEdit = (row: any) => {
        setEditing(row);
        setFormData({
            assignment_id: String(row.assignment_id), // show numeric value
            permission_id: String(row.permission_id), // show numeric value
            effect: row.effect,
            reason: row.reason || "",
            is_active: row.is_active,
        });
        setShowDialog(true);
    };

    const handleToggle = useCallback(
        async (row: any) => {
            await updateOverride.mutateAsync({
                id: row.id,
                data: { is_active: !row.is_active },
            });
        },
        [updateOverride],
    );

    const handleDelete = async (row: any) => {
        if (!window.confirm("Delete this override?")) return;
        await deleteOverride.mutateAsync(row.id);
    };

    /* ------------------------- */
    /* Table Config (match Permissions) */
    /* ------------------------- */

    const tableConfig: ReusableDataTableConfig<any> = useMemo(
        () => ({
            columns: [
                { field: "id", header: "ID", width: "5%", filterType: "none" },

                { field: "assignment_id", header: "Assignment", width: "10%" },

                { field: "permission_id", header: "Permission", width: "10%" },

                {
                    field: "effect",
                    header: "Effect",
                    width: "8%",
                    filterType: "select",
                    filterOptions: [
                        { label: "ALLOW", value: "ALLOW" },
                        { label: "DENY", value: "DENY" },
                    ],
                    body: (r) => <b>{r.effect}</b>,
                },

                {
                    field: "reason",
                    header: "Reason",
                    width: "25%",
                    body: (r) => (
                        <span
                            style={{
                                whiteSpace: "nowrap",
                                overflow: "hidden",
                                textOverflow: "ellipsis",
                                display: "block",
                            }}
                            title={r.reason}
                        >
                            {r.reason || "-"}
                        </span>
                    ),
                },

                {
                    field: "is_active",
                    header: "Status",
                    width: "8%",
                    filterType: "select",
                    filterOptions: [
                        { label: "Active", value: true },
                        { label: "Inactive", value: false },
                    ],
                    body: (r) => (
                        <Tag
                            value={r.is_active ? "Active" : "Inactive"}
                            severity={r.is_active ? "success" : "danger"}
                        />
                    ),
                },

                {
                    field: "created_at",
                    header: "Created Date",
                    width: "12%",
                    filterType: "date",
                    body: (r) =>
                        new Date(r.created_at).toLocaleDateString("en-US", {
                            year: "numeric",
                            month: "short",
                            day: "numeric",
                        }),
                },

                {
                    field: "updated_at",
                    header: "Updated Date",
                    width: "12%",
                    filterType: "date",
                    body: (r) =>
                        new Date(r.updated_at).toLocaleDateString("en-US", {
                            year: "numeric",
                            month: "short",
                            day: "numeric",
                        }),
                },

                { field: "created_by", header: "Created By", width: "8%" },
            ],

            dataKey: "id",
            rows: 10,
            paginator: true,
            stripedRows: true,
            showGridlines: true,
            emptyMessage: "No overrides found.",
        }),
        [],
    );

    /* ------------------------- */
    /* Row Actions (same colors as Permissions) */
    /* ------------------------- */

    const rowActions: RowAction<any>[] = [
        {
            icon: "pi pi-pencil",
            label: "Edit",
            severity: "info",
            onClick: handleEdit,
        },
        {
            icon: "pi pi-check",
            label: "Activate",
            severity: "success",
            onClick: handleToggle,
            visible: (row) => !row.is_active,
        },
        {
            icon: "pi pi-times",
            label: "Deactivate",
            severity: "warn",
            onClick: handleToggle,
            visible: (row) => row.is_active,
        },
        {
            icon: "pi pi-trash",
            label: "Delete",
            severity: "error",
            onClick: handleDelete,
        },
    ];

    /* ------------------------- */
    /* Render */
    /* ------------------------- */

    return (
        <div className="p-4">
            <Toast ref={toastRef} />

            <Toolbar
                left={
                    <Button
                        label="Add Override"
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
                externalFilters={filters}
                externalGlobalFilter={globalFilter}
                rowActions={rowActions}
            />

            {/* ================= Dialog ================= */}
            <Dialog
                visible={showDialog}
                onHide={() => {
                    resetForm();
                    setShowDialog(false);
                }}
                header={editing ? "Edit Override" : "Add Override"}
                modal
                style={{ width: "35vw" }}
            >
                <form onSubmit={handleSubmit}>
                    <div className="row">
                        <div className="col-md-6 mb-3">
                            <label>Assignment ID *</label>
                            <InputText
                                type="number"
                                className="w-100"
                                value={formData.assignment_id}
                                onChange={(e) =>
                                    setFormData((p) => ({ ...p, assignment_id: e.target.value }))
                                }
                            />
                        </div>

                        <div className="col-md-6 mb-3">
                            <label>Permission ID *</label>
                            <InputText
                                type="number"
                                className="w-100"
                                value={formData.permission_id}
                                onChange={(e) =>
                                    setFormData((p) => ({ ...p, permission_id: e.target.value }))
                                }
                            />
                        </div>

                        <div className="col-md-6 mb-3">
                            <label>Effect</label>
                            <select
                                className="form-select"
                                value={formData.effect}

                                onChange={(e) =>
                                    setFormData((p) => ({
                                        ...p,
                                        effect: e.target.value as "ALLOW" | "DENY",
                                    }))
                                }

                            >
                                <option value="ALLOW">ALLOW</option>
                                <option value="DENY">DENY</option>
                            </select>
                        </div>

                        <div className="col-md-6 mb-3">
                            <label>Reason</label>
                            <InputText
                                className="w-100"
                                value={formData.reason}
                                onChange={(e) =>
                                    setFormData((p) => ({ ...p, reason: e.target.value }))
                                }
                            />
                        </div>

                        <div className="col-md-12 mb-3">
                            <label>
                                <input
                                    type="checkbox"
                                    checked={formData.is_active}
                                    onChange={(e) =>
                                        setFormData((p) => ({
                                            ...p,
                                            is_active: e.target.checked,
                                        }))
                                    }
                                />{" "}
                                Active
                            </label>
                        </div>
                    </div>

                    <div className="d-flex justify-content-end gap-2">
                        <Button
                            label="Cancel"
                            severity="secondary"
                            onClick={() => setShowDialog(false)}
                        />
                        <Button
                            label={editing ? "Update" : "Create"}
                            type="submit"
                        />
                    </div>
                </form>
            </Dialog>
        </div>
    );
}
