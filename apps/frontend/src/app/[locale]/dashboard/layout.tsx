import { ProtectedRoute } from '@/components/ProtectedRoute';
import { AdminSidebar } from '@/components/admin/AdminSidebar';
import DashboardHeader from '@/components/dashboard/DashboardHeader';
import '@/components/admin/style.css';

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <ProtectedRoute requiredRole="admin">
      <div className="d-flex w-100 overflow-hidden">
        <AdminSidebar />
        <div className="d-flex flex-column flex-grow-1 overflow-hidden">
          <DashboardHeader />
          <main>{children}</main>
        </div>
      </div>
    </ProtectedRoute>
  );
}
