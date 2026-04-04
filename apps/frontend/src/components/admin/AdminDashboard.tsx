'use client';

import { useState, useMemo } from 'react';
import { useUsers, useRoles, usePermissions } from '@/hooks/useAdminData';
import { useAuth } from '@/hooks/useAuth';
import { ProtectedRoute } from '@/components/ProtectedRoute';

interface Role {
  id: number;
  name: string;
  _count?: {
    users: number;
  };
}

interface Permission {
  id: number;
  code: string;
}

interface User {
  id: string;
  email: string;
  user_type: string;
  role?: {
    name: string;
  };
  is_email_verified: number;
  last_login_at: string | null;
}

export const AdminDashboard = () => {
  const { user, loading: authLoading } = useAuth();
  const [selectedCardIndex, setSelectedCardIndex] = useState<number>(0);
  const [tenantFilter, setTenantFilter] = useState<string>('all');
  // Data table state
  const [searchTerm, setSearchTerm] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage] = useState(10);
  const [sortColumn, setSortColumn] = useState<string>('id');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');

  const {
    data: usersData,
    isLoading: usersLoading,
    error: usersError
  } = useUsers();
  const {
    data: rolesData,
    isLoading: rolesLoading,
    error: rolesError
  } = useRoles();

  const {
    data: permissionsData,
    isLoading: permsLoading,
    error: permsError
  } = usePermissions();

  const isLoading = authLoading || usersLoading || rolesLoading || permsLoading;
  const hasError = usersError || rolesError || permsError;

  if (isLoading) {
    return (
      <div className="d-flex justify-content-center align-items-center" style={{ minHeight: '80vh' }}>
        <div className="spinner-border" role="status">
          <span className="visually-hidden">Loading dashboard...</span>
        </div>
      </div>
    );
  }

  if (hasError) {
    return (
      <div className="alert alert-danger m-4" role="alert">
        <h4 className="alert-heading">Error Loading Dashboard</h4>
        <p>Failed to load admin data. Please try again.</p>
        <hr />
        <p className="mb-0">
          <small>
            Users: {usersError ? 'Failed' : 'OK'} |
            Roles: {rolesError ? 'Failed' : 'OK'} |
            Permissions: {permsError ? 'Failed' : 'OK'}
          </small>
        </p>
      </div>
    );
  }

  const users: User[] = usersData || [];
  const roles: Role[] = rolesData || [];
  const permissions: Permission[] = permissionsData || [];

  // Dynamic card configuration
  const dashboardCards = [
    {
      title: "Project",
      value: users.length,
      className: "cc-1",
      filterType: "all"
    },
    {
      title: "Department",
      value: roles.length,
      className: "cc-2",
      filterType: "roles"
    },
    {
      title: "Sub Department",
      value: 248,
      className: "cc-3",
      filterType: "assignments"
    },
    
    {
      title: "Modules",
      value: 42,
      className: "cc-5",
      filterType: "modules"
    },
    {
      title: "Sub Modules",
      value: permissions.length,
      className: "cc-6",
      filterType: "permissions"
    },
    {
      title: "Masters",
      value: 6,
      className: "cc-7",
      filterType: "overrides"
    },
    {
      title: "Users",
      value: 18,
      className: "cc-4",
      filterType: "transfers"
    }
  ];

  // Filter users based on selected card
  const getFilteredUsers = () => {
    const selectedCard = dashboardCards[selectedCardIndex];
    let filtered = [...users];

    switch (selectedCard.filterType) {
      case "roles":
        filtered = users.filter(u => u.role);
        break;
      case "assignments":
        filtered = users.slice(0, Math.min(users.length, 5));
        break;
      case "transfers":
        filtered = users.slice(0, Math.min(users.length, 3));
        break;
      case "permissions":
        filtered = users.filter(u => u.is_email_verified === 1);
        break;
      case "overrides":
        filtered = users.slice(0, Math.min(users.length, 2));
        break;
      case "projects":
        filtered = users.slice(0, Math.min(users.length, 4));
        break;
      default:
        filtered = users;
    }

    return filtered.slice(0, 10);
  };

  const filteredUsers = getFilteredUsers();
  const selectedCard = dashboardCards[selectedCardIndex];

  return (
    <ProtectedRoute requiredRole="admin">
      <div className="container-fluid py-4 px-4">

        <div className="row mb-3 justify-content-end">
          <div className="col-md-3">
            <select
              className="form-select"
              value={tenantFilter}
              onChange={(e) => setTenantFilter(e.target.value)}
            >
              <option value="all">All Tenants</option>
              <option value="tenant1">Single Window System</option>
              <option value="tenant2">Forest Department</option>
              <option value="tenant3">Urban Department</option>
            </select>
          </div>
        </div>
        {/* Stats Cards */}
        <div className="row gap-1 card-wrapper mt-5">
          {dashboardCards.map((card, index) => (
            <div
              key={index}
              className="col mb-4"
              onClick={() => setSelectedCardIndex(index)}
              style={{ cursor: 'pointer' }}
            >
              <div
                className={`custom-card ${card.className}`}
                style={{
                  opacity: selectedCardIndex === index ? 1 : 0.7,
                  transform: selectedCardIndex === index ? 'scale(1.05)' : 'scale(1)',
                  transition: 'all 0.3s ease',
                  boxShadow: selectedCardIndex === index ? '0 4px 12px rgba(0,0,0,0.15)' : 'none'
                }}
              >
                <div className="title-text">{card.title}</div>
                <div className="d-flex align-items-center justify-content-between">
                  <div className="value-text">{card.value}</div>
                  <a className="arrow-circle" href='javascript:void(0);'>
                    <svg width="32" height="32" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
                      <path d="M17.6667 11L22.6667 16M22.6667 16L17.6667 21M22.6667 16H9.33333M31 16C31 24.2843 24.2843 31 16 31C7.71573 31 1 24.2843 1 16C1 7.71567 7.71573 1 16 1C24.2843 1 31 7.71567 31 16Z" stroke="#B4A37A" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </a>
                </div>
              </div>
            </div>
          ))}
        </div>

        <div className="row mb-4 d-none">
          <div className="col-md-4 mb-3">
            <div className="card shadow-sm h-100">
              <div className="card-body">
                <div className="d-flex align-items-center">
                  <div className="flex-shrink-0">
                    <div className="bg-primary text-white p-3 rounded">
                      <i className="bi bi-people-fill fs-4"></i>
                    </div>
                  </div>
                  <div className="ms-3">
                    <div className="text-muted small">Total Users</div>
                    <div className="h3 mb-0">{users.length}</div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="col-md-4 mb-3">
            <div className="card shadow-sm h-100">
              <div className="card-body">
                <div className="d-flex align-items-center">
                  <div className="flex-shrink-0">
                    <div className="bg-success text-white p-3 rounded">
                      <i className="bi bi-person-badge fs-4"></i>
                    </div>
                  </div>
                  <div className="ms-3">
                    <div className="text-muted small">Total Roles</div>
                    <div className="h3 mb-0">{roles.length}</div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="col-md-4 mb-3">
            <div className="card shadow-sm h-100">
              <div className="card-body">
                <div className="d-flex align-items-center">
                  <div className="flex-shrink-0">
                    <div className="bg-warning text-white p-3 rounded">
                      <i className="bi bi-shield-lock fs-4"></i>
                    </div>
                  </div>
                  <div className="ms-3">
                    <div className="text-muted small">Total Permissions</div>
                    <div className="h3 mb-0">{permissions.length}</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Users Table */}
        <div className="card shadow-sm mb-4">
          <div className="card-header d-flex justify-content-between align-items-center p-3">
            <h5 className="mb-0 fs-6">
              Users - <span style={{ color: '#000000', fontWeight: 700 }}>{selectedCard.title}</span>
            </h5>
            <small className="text-muted">Last 10 users related to {selectedCard.title}</small>
          </div>
          <div className="card-body p-0">
            <div className="table-responsive">
              <table className="table table-hover mb-0">
                <thead className="bg-light">
                  <tr>
                    <th>ID</th>
                    <th>Email</th>
                    <th>User Type</th>
                    <th>Role</th>
                    <th>Status</th>
                    <th>Last Login</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredUsers.map((user: User) => (
                    <tr key={user.id}>
                      <td>#{user.id}</td>
                      <td>{user.email}</td>
                      <td>
                        <span className="badge bg-info">{user.user_type}</span>
                      </td>
                      <td>
                        <span className="badge bg-secondary">{user.role?.name || 'N/A'}</span>
                      </td>
                      <td>
                        {user.is_email_verified ? (
                          <span className="badge bg-success">Verified</span>
                        ) : (
                          <span className="badge bg-warning">Pending</span>
                        )}
                      </td>
                      <td>
                        {user.last_login_at ?
                          new Date(user.last_login_at).toLocaleDateString() :
                          'Never'
                        }
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </ProtectedRoute>
  );
};