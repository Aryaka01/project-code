export const WORKFLOW_DASHBOARD_ROUTE_BY_ROLE: Record<number, string> = {
  3: "/department/workflow",
  7: "/department/workflow",
  33: "/department/workflow",
};

export function resolveWorkflowDashboardRouteByRole(roleId?: number | null) {
  const numericRoleId = Number(roleId || 0);
  if (!Number.isFinite(numericRoleId) || numericRoleId <= 0) return null;
  return WORKFLOW_DASHBOARD_ROUTE_BY_ROLE[numericRoleId] || null;
}

export function resolveWorkflowDetailRouteByRole(
  roleId?: number | null,
  submissionId?: number | null,
) {
  const base = resolveWorkflowDashboardRouteByRole(roleId);
  const id = Number(submissionId || 0);
  if (!base || !Number.isFinite(id) || id <= 0) return null;
  return `${base}/${id}`;
}
