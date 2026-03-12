"use client";

import { useMemo, useState } from "react";
import { useRouter } from "@/navigation";
import { useAuth } from "@/hooks/useAuth";
import { RowAction } from "@/components/DataTable/types";
import { ReusableDataTableConfig } from "@/components/DataTable/types";
import { DashboardApplicationsTable } from "@/components/(department)/dashboard/common/DashboardApplicationsTable";
import { resolveWorkflowDashboardRouteByRole } from "@/lib/workflow-role-routing";
import {
  WorkflowInboxItem,
  useWorkflowInboxData,
} from "@/hooks/department/workflow/useWorkflowInboxData";

type WorkflowInboxDashboardProps = {
  title: string;
  subtitle: string;
  emptyMessage?: string;
};

type WorkflowTab = {
  label: string;
  value: string;
};

const ROLE_WORKFLOW_TABS: Record<number, WorkflowTab[]> = {
  7: [
    { label: "Pending", value: "pending" },
    { label: "Forwarded", value: "forwarded" },
    { label: "Forward to Approver", value: "forward_to_approver" },
  ],
  3: [
    { label: "Pending", value: "pending" },
    { label: "Completed", value: "completed" },
    { label: "History", value: "history" },
  ],
  33: [
    { label: "Pending", value: "pending" },
    { label: "Approved", value: "approved" },
    { label: "Rejected", value: "rejected" },
  ],
};

const tableConfig: ReusableDataTableConfig<WorkflowInboxItem> = {
  dataKey: "submissionId",
  rows: 10,
  rowsPerPageOptions: [10, 20, 50, 100],
  globalFilterFields: [
    "submissionId",
    "investorName",
    "unitName",
    "serviceName",
    "statusLabel",
  ],
  paginator: true,
  showHeader: true,
  stripedRows: true,
  showGridlines: true,
  emptyMessage: "No pending applications.",
  columns: [
    {
      field: "submissionId",
      header: "Submission ID",
      sortable: true,
      filterType: "number",
      width: "10%",
    },
    {
      field: "investorName",
      header: "Investor",
      sortable: true,
      filterType: "text",
      width: "16%",
    },
    {
      field: "unitName",
      header: "Unit",
      sortable: true,
      filterType: "text",
      width: "18%",
    },
    {
      field: "serviceName",
      header: "Service",
      sortable: true,
      filterType: "text",
      width: "16%",
    },
    {
      field: "receivedDate",
      header: "Received Date",
      sortable: true,
      filterType: "date",
      width: "12%",
      body: (row: WorkflowInboxItem) =>
        row.receivedDate ? new Date(row.receivedDate).toLocaleDateString() : "-",
    },
    {
      field: "currentStep",
      header: "Current Step",
      sortable: true,
      filterType: "number",
      width: "8%",
    },
    {
      field: "dueAt",
      header: "Due/SLA",
      sortable: true,
      filterType: "date",
      width: "12%",
      body: (row: WorkflowInboxItem) =>
        row.dueAt
          ? `${new Date(row.dueAt).toLocaleDateString()}${
              row.slaBreached ? " (Breach)" : ""
            }`
          : "-",
    },
    {
      field: "statusLabel",
      header: "Status",
      sortable: true,
      filterType: "text",
      width: "8%",
    },
  ],
};

export default function WorkflowInboxDashboard({
  title,
  subtitle,
  emptyMessage = "No pending applications.",
}: WorkflowInboxDashboardProps) {
  const { user } = useAuth();
  const roleId = Number(user?.roleId || 0);
  const router = useRouter();
  const tabs = ROLE_WORKFLOW_TABS[roleId] || ROLE_WORKFLOW_TABS[3];
  const [activeTab, setActiveTab] = useState<string>(tabs[0]?.value || "pending");
  const { data, isLoading } = useWorkflowInboxData({
    page: 1,
    limit: 200,
    tab: activeTab,
  });
  const items = data?.items || [];
  const baseRoute =
    resolveWorkflowDashboardRouteByRole(roleId) || "/department/workflow";
  const resolvedConfig: ReusableDataTableConfig<WorkflowInboxItem> = useMemo(
    () => ({
      ...tableConfig,
      emptyMessage,
    }),
    [emptyMessage],
  );
  const rowActions: RowAction<WorkflowInboxItem>[] = useMemo(
    () => [
      {
        icon: "pi pi-eye",
        label: "Open",
        severity: "info",
        onClick: (row) =>
          router.push(row.actionUrl || `${baseRoute}/${row.submissionId}`),
        tooltip: "Open Workflow",
      },
    ],
    [router, baseRoute],
  );
  const selectedTabLabel =
    tabs.find((tab) => tab.value === activeTab)?.label || "Pending";
  const selectedCount = Number(data?.items?.length || 0);
  const totalCount = Number(data?.counts?.total || 0);

  return (
    <main className="container-fluid px-4 pb-4">
      <div className="mb-3">
        <h3 className="mb-1">{title}</h3>
        <p className="text-muted mb-0">{subtitle}</p>
      </div>
      <div className="d-flex flex-wrap gap-2 mb-3">
        {tabs.map((tab) => (
          <button
            key={tab.value}
            type="button"
            className={`btn btn-sm ${
              activeTab === tab.value ? "btn-primary" : "btn-outline-secondary"
            }`}
            onClick={() => setActiveTab(tab.value)}
          >
            {tab.label}
          </button>
        ))}
      </div>
      <div className="row g-3 mb-3">
        <div className="col-sm-6 col-lg-3">
          <div className="card border-0 shadow-sm p-3">
            <div className="text-muted small">{selectedTabLabel}</div>
            <div className="h4 mb-0">{selectedCount}</div>
          </div>
        </div>
        <div className="col-sm-6 col-lg-3">
          <div className="card border-0 shadow-sm p-3">
            <div className="text-muted small">Total</div>
            <div className="h4 mb-0">{totalCount}</div>
          </div>
        </div>
      </div>
      <DashboardApplicationsTable<WorkflowInboxItem>
        title={`${selectedTabLabel} Workflow`}
        description="Actionable workflow items for the logged-in role."
        rows={items}
        loading={isLoading}
        tableConfig={resolvedConfig}
        rowActions={rowActions}
        activeStatusLabel={activeTab}
      />
    </main>
  );
}
