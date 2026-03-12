"use client";

import { useMemo } from "react";
import { useRouter } from "@/navigation";
import { useAuth } from "@/hooks/useAuth";
import Role7DashboardPage from "@/components/(department)/dashboard/role7/Role7DashboardPage";
import { useWorkflowInboxData } from "@/hooks/department/workflow/useWorkflowInboxData";

type DashboardCard = {
  label: string;
  value: number;
};

function RoleSummaryCards({
  title,
  subtitle,
  cards,
  onOpenWorkflow,
}: {
  title: string;
  subtitle: string;
  cards: DashboardCard[];
  onOpenWorkflow: () => void;
}) {
  return (
    <main className="container-fluid px-4 pb-4">
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-4">
        <div>
          <h1 className="h4 fw-bold mb-1">{title}</h1>
          <p className="text-muted mb-0">{subtitle}</p>
        </div>
        <button type="button" className="btn btn-primary" onClick={onOpenWorkflow}>
          Open Workflow Inbox
        </button>
      </div>
      <div className="row g-3">
        {cards.map((card) => (
          <div className="col-sm-6 col-lg-4" key={card.label}>
            <div className="card border-0 shadow-sm p-3 h-100">
              <div className="text-muted small">{card.label}</div>
              <div className="h3 mb-0 mt-2">{card.value}</div>
            </div>
          </div>
        ))}
      </div>
    </main>
  );
}

export default function DepartmentDashboardPage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const roleId = Number(user?.roleId || 0);

  const pendingQuery = useWorkflowInboxData({
    tab: "pending",
    page: 1,
    limit: 1,
    enabled: !loading && (roleId === 3 || roleId === 33),
  });
  const completedQuery = useWorkflowInboxData({
    tab: "completed",
    page: 1,
    limit: 1,
    enabled: !loading && roleId === 3,
  });
  const historyQuery = useWorkflowInboxData({
    tab: "history",
    page: 1,
    limit: 1,
    enabled: !loading && roleId === 3,
  });
  const approvedQuery = useWorkflowInboxData({
    tab: "approved",
    page: 1,
    limit: 1,
    enabled: !loading && roleId === 33,
  });
  const rejectedQuery = useWorkflowInboxData({
    tab: "rejected",
    page: 1,
    limit: 1,
    enabled: !loading && roleId === 33,
  });

  const openWorkflow = () => router.push("/department/workflow");
  const countOf = (n?: number, fallback?: number) =>
    Number.isFinite(Number(n)) ? Number(n) : Number(fallback || 0);

  const role3Cards = useMemo<DashboardCard[]>(
    () => [
      {
        label: "Pending",
        value: countOf(pendingQuery.data?.total, pendingQuery.data?.items?.length),
      },
      {
        label: "Completed",
        value: countOf(completedQuery.data?.total, completedQuery.data?.items?.length),
      },
      {
        label: "History",
        value: countOf(historyQuery.data?.total, historyQuery.data?.items?.length),
      },
    ],
    [
      pendingQuery.data?.total,
      pendingQuery.data?.items?.length,
      completedQuery.data?.total,
      completedQuery.data?.items?.length,
      historyQuery.data?.total,
      historyQuery.data?.items?.length,
    ],
  );

  const role33Cards = useMemo<DashboardCard[]>(
    () => [
      {
        label: "Pending Approvals",
        value: countOf(pendingQuery.data?.total, pendingQuery.data?.items?.length),
      },
      {
        label: "Approved",
        value: countOf(approvedQuery.data?.total, approvedQuery.data?.items?.length),
      },
      {
        label: "Rejected",
        value: countOf(rejectedQuery.data?.total, rejectedQuery.data?.items?.length),
      },
    ],
    [
      pendingQuery.data?.total,
      pendingQuery.data?.items?.length,
      approvedQuery.data?.total,
      approvedQuery.data?.items?.length,
      rejectedQuery.data?.total,
      rejectedQuery.data?.items?.length,
    ],
  );

  if (roleId === 7) {
    return <Role7DashboardPage />;
  }

  if (roleId === 3) {
    return (
      <RoleSummaryCards
        title="Department Dashboard"
        subtitle="Department workflow overview."
        cards={role3Cards}
        onOpenWorkflow={openWorkflow}
      />
    );
  }

  if (roleId === 33) {
    return (
      <RoleSummaryCards
        title="Approver Dashboard"
        subtitle="Approver workflow overview."
        cards={role33Cards}
        onOpenWorkflow={openWorkflow}
      />
    );
  }

  return (
    <main className="container-fluid px-4 pb-4">
      <div className="alert alert-info mb-0">Dashboard is not configured for this role.</div>
    </main>
  );
}
