import { DepartmentSidebarMenuItem } from "./types";

export const getRole237DepartmentMenus = (): DepartmentSidebarMenuItem[] => [
  { name: "Dashboard", iconKey: "dashboard", href: "/department/fb-dashboard" },
  { name: "Review/ Approval", iconKey: "reports", href: "/department/reports" },
  { name: "Compliance", iconKey: "reports", href: "/department/reports" },
  { name: "Audit", iconKey: "reports", href: "/department/reports" },
  { name: "Appeal", iconKey: "reports", href: "/department/reports" },
  { name: "Grievance Resolution", iconKey: "reports", href: "/department/reports" },
  { name: "Monitoring Dashboards", iconKey: "reports", href: "http://187.77.185.197:8089/superset/dashboard/12/?native_filters_key=2s5opFAmrSs&standalone=1" },

];
