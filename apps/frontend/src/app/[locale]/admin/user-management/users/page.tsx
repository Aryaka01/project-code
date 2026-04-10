"use client";

import { useRef, useState, useMemo, useEffect } from "react";
import { Button } from "primereact/button";
import { Dialog } from "primereact/dialog";
import { Toast } from "primereact/toast";
import { Toolbar } from "primereact/toolbar";
import { InputText } from "primereact/inputtext";
import { Dropdown } from "primereact/dropdown";
import { Checkbox } from "primereact/checkbox";

import { useDataTableManager } from "@/hooks/useDataTableManager";
import apiClient from "@/lib/api-client";

import {
  useUsers,
  useCreateUser,
  useUpdateUser,
  User,
  UserType,
} from "@/hooks/userManagement/useUsers";

import { useRoles } from "@/hooks/userManagement/useRoles";
import {useDepartments , useSubDepartments} from "@/hooks/master/useMasterData";

import { ReusableDataTable } from "@/components/DataTable/ReusableDataTable";
import { ReusableDataTableConfig } from "@/components/DataTable/types";

export default function UsersPage() {
  const toastRef = useRef<Toast>(null);

  const { data: users = [], isLoading } = useUsers();
  const { data: roles = [] } = useRoles();

  const { data: departments = [] } = useDepartments();
  const { data: subDepartments = [] } = useSubDepartments();

  const createUser = useCreateUser();
  const updateUser = useUpdateUser();

  const [tenants, setTenants] = useState<any[]>([]);
  const [projects, setProjects] = useState<any[]>([]);

  const [showDialog, setShowDialog] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);

  const [formData, setFormData] = useState({
    email: "",
    password: "",
    user_type: UserType.INVESTOR,

    role_id: null as number | null,
    tenant_id: null as number | null,
    project_id: null as number | null,

    department_id: null as number | null,
    sub_department_id: null as number | null,

    first_name: "",
    last_name: "",
    full_name: "",

    dept_id: null as number | null,

    is_active: true,
    is_email_verified: 0,
  });

  /* ---------------- FETCH TENANTS & PROJECTS ---------------- */

  useEffect(() => {
    const fetchData = async () => {
      const [tenantRes, projectRes] = await Promise.all([
        apiClient.get("/tenants"),
        apiClient.get("/projects"),
      ]);
      setTenants(tenantRes.data || []);
      setProjects(projectRes.data || []);
    };
    fetchData();
  }, []);

  /* ---------------- ROLE AUTO FILL ---------------- */

  useEffect(() => {
    if (!formData.role_id) return;

    const selectedRole = roles.find(
      (r: any) => r.id === formData.role_id
    );

    if (selectedRole) {
      setFormData((prev) => ({
        ...prev,
        tenant_id: selectedRole.tenant_id ?? null,
        project_id: selectedRole.project_id ?? null,
      }));
    }
  }, [formData.role_id, roles]);

  /* ---------------- TABLE ---------------- */

  const { data: tableData } = useDataTableManager<User>(users);

  const tableConfig: ReusableDataTableConfig<User> = useMemo(
    () => ({
      columns: [
        { field: "id", header: "ID" },
        { field: "email", header: "Email" },
        { field: "user_type", header: "Type" },
      ],
      dataKey: "id",
    }),
    []
  );

  /* ---------------- SUBMIT ---------------- */

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const payload = {
      email: formData.email,
      password: formData.password,
      user_type: formData.user_type,

      role_id: formData.role_id,
      tenant_id: formData.tenant_id,
      project_id: formData.project_id,

      department_id: formData.department_id,
      sub_department_id: formData.sub_department_id,

      ...(formData.user_type === UserType.INVESTOR && {
        first_name: formData.first_name,
        last_name: formData.last_name,
      }),

      ...(formData.user_type === UserType.DEPARTMENT && {
        full_name: formData.full_name,
        dept_id: formData.dept_id,
      }),

      is_active: formData.is_active,
      is_email_verified: formData.is_email_verified,
    };

    try {
      if (editingUser) {
        await updateUser.mutateAsync({
          id: editingUser.id,
          data: payload,
        });
      } else {
        await createUser.mutateAsync(payload);
      }

      toastRef.current?.show({
        severity: "success",
        summary: "Success",
        detail: "Saved successfully",
      });

      setShowDialog(false);
    } catch (err: any) {
      toastRef.current?.show({
        severity: "error",
        summary: "Error",
        detail: err?.response?.data?.message,
      });
    }
  };

  /* ---------------- RENDER ---------------- */

  return (
    <div className="p-4">
      <Toast ref={toastRef} />

      <Toolbar
        left={
          <Button
            label="Add User"
            icon="pi pi-plus"
            onClick={() => setShowDialog(true)}
          />
        }
      />

      <ReusableDataTable data={tableData} config={tableConfig} />

      <Dialog
        visible={showDialog}
        onHide={() => setShowDialog(false)}
        header="User"
        modal
        style={{ width: "40vw" }}
      >
        <form onSubmit={handleSubmit} className="flex flex-column gap-3">

          {/* EMAIL */}
          <InputText
            placeholder="Email"
            value={formData.email}
            onChange={(e) =>
              setFormData({ ...formData, email: e.target.value })
            }
          />

          {/* PASSWORD */}
          <InputText
            type="password"
            placeholder="Password"
            value={formData.password}
            onChange={(e) =>
              setFormData({ ...formData, password: e.target.value })
            }
          />

          {/* USER TYPE */}
          <Dropdown
            value={formData.user_type}
            options={Object.values(UserType)}
            onChange={(e) =>
              setFormData({ ...formData, user_type: e.value })
            }
          />

          {/* ROLE */}
          <Dropdown
            value={formData.role_id}
            options={roles}
            optionLabel="name"
            optionValue="id"
            placeholder="Role"
            onChange={(e) =>
              setFormData({ ...formData, role_id: e.value })
            }
          />

          {/* TENANT */}
          <InputText
            value={
              tenants.find((t) => t.id === formData.tenant_id)?.name || ""
            }
            disabled
          />

          {/* PROJECT */}
          <InputText
            value={
              projects.find((p) => p.id === formData.project_id)?.name || ""
            }
            disabled
          />

          {/* DEPARTMENT */}
          <Dropdown
            value={formData.department_id}
            options={departments}
            optionLabel="name"
            optionValue="id"
            placeholder="Department"
            onChange={(e) =>
              setFormData({
                ...formData,
                department_id: Number(e.value),
                sub_department_id: null,
              })
            }
          />

          {/* SUB-DEPARTMENT */}
          <Dropdown
            value={formData.sub_department_id}
            options={subDepartments.filter(
              (s: any) =>
                s.json_definition?.department_id === formData.department_id
            )}
            optionLabel="name"
            optionValue="id"
            placeholder="Sub Department"
            disabled={!formData.department_id}
            onChange={(e) =>
              setFormData({
                ...formData,
                sub_department_id: Number(e.value),
              })
            }
          />

          {/* INVESTOR */}
          {formData.user_type === UserType.INVESTOR && (
            <>
              <InputText
                placeholder="First Name"
                value={formData.first_name}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    first_name: e.target.value,
                  })
                }
              />
              <InputText
                placeholder="Last Name"
                value={formData.last_name}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    last_name: e.target.value,
                  })
                }
              />
            </>
          )}

          {/* DEPARTMENT USER */}
          {formData.user_type === UserType.DEPARTMENT && (
            <>
              <InputText
                placeholder="Full Name"
                value={formData.full_name}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    full_name: e.target.value,
                  })
                }
              />

              <Dropdown
                value={formData.dept_id}
                options={departments}
                optionLabel="name"
                optionValue="id"
                placeholder="Dept ID"
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    dept_id: Number(e.value),
                  })
                }
              />
            </>
          )}

          {/* ACTIVE */}
          <div className="flex align-items-center gap-2">
            <Checkbox
              checked={formData.is_active}
              onChange={(e) =>
                setFormData({
                  ...formData,
                  is_active: e.checked ?? false,
                })
              }
            />
            <label>Is Active</label>
          </div>

          {/* EMAIL VERIFIED */}
          <div className="flex align-items-center gap-2">
            <Checkbox
              checked={formData.is_email_verified === 1}
              onChange={(e) =>
                setFormData({
                  ...formData,
                  is_email_verified: e.checked ? 1 : 0,
                })
              }
            />
            <label>Email Verified</label>
          </div>

          <Button type="submit" label="Save" />
        </form>
      </Dialog>
    </div>
  );
}