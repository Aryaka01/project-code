import { DepartmentSidebarMenuItem } from "./types";

export const getRole236DepartmentMenus = (): DepartmentSidebarMenuItem[] => [
  { name: "System Configuration", iconKey: "dashboard", href: "/department/workflow" },
  { name: "National Dashboard", iconKey: "reports", href: "http://187.77.185.197:8089/superset/dashboard/12/?native_filters_key=2s5opFAmrSs&standalone=1" },
  { name: "Policy/ Admin Controls", iconKey: "reports", href: "/department/reports" },
  { name: "Notifications/ Analytics/ Monitoring", iconKey: "reports", href: "/department/reports" },
  { name: "Public", iconKey: "reports", href: "/department/reports" },
  { name: "Complaint/ Grievance", iconKey: "reports", href: "/department/reports" },
];
