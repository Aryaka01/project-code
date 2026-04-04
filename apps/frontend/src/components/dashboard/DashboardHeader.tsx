'use client';

import { useState, useRef, useEffect } from 'react';
import { Link } from '@/navigation';
import Image from 'next/image';
import { useAuth } from '@/hooks/useAuth';

export default function DashboardHeader() {
    const { user, logout } = useAuth();
    const [isProfileOpen, setIsProfileOpen] = useState(false);
    const [activeSubmenu, setActiveSubmenu] = useState<string | null>(null);
    const [hoveredItem, setHoveredItem] = useState<string | null>(null);
    const profileRef = useRef<HTMLDivElement>(null);
    const submenuRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (typeof window === 'undefined') return;

        const handleClickOutside = (event: MouseEvent) => {
            if (profileRef.current && !profileRef.current.contains(event.target as Node)) {
                setIsProfileOpen(false);
            }
            if (submenuRef.current && !submenuRef.current.contains(event.target as Node)) {
                setActiveSubmenu(null);
            }
        };

        if (isProfileOpen || activeSubmenu) {
            document.addEventListener('mousedown', handleClickOutside);
        }

        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
        };
    }, [isProfileOpen, activeSubmenu]);

    const handleLogout = async () => {
        try {
            await logout();
        } catch (error) {
            console.error('Logout failed:', error);
        }
    };

    const navigationItems = [
        {
            id: 'home',
            label: 'Home',
            iconPath: '/img/icons/kp-1.svg',
            hoverIconPath: '/img/icons/profile.svg',
            href: '/',
            submenus: [
                { label: 'Overview', href: '/dashboard/overview' },
                { label: 'Analytics', href: '/dashboard/analytics' },
                { label: 'Reports', href: '/dashboard/reports' },
            ]
        },
        {
            id: 'manageTenant',
            label: 'Manage Tenant',
            iconPath: '/img/icons/kp-1.svg',
            hoverIconPath: '/img/icons/profile.svg',
            href: '/entity',
            submenus: [
                { label: 'View Entities', href: '/entity/view' },
                { label: 'Add Entity', href: '/entity/add' },
                { label: 'Entity Types', href: '/entity/types' },
                { label: 'Entity Hierarchy', href: '/entity/hierarchy' },
            ]
        },
        {
            id: 'roleAndUser',
            label: 'Role & User',
            iconPath: '/img/icons/kp-1.svg',
            hoverIconPath: '/img/icons/profile.svg',
            href: '/project',
            submenus: [
                { label: 'All Projects', href: '/project/all' },
                { label: 'Create Project', href: '/project/create' },
                { label: 'Project Templates', href: '/project/templates' },
                { label: 'Project Archive', href: '/project/archive' },
            ]
        },
        {
            id: 'manageMaster',
            label: 'Manage Master',
            iconPath: '/img/icons/kp-1.svg',
            hoverIconPath: '/img/icons/profile.svg',
            href: '/module',
            submenus: [
                { label: 'Module List', href: '/module/list' },
                { label: 'Create Module', href: '/module/create' },
                { label: 'Module Dependencies', href: '/module/dependencies' },
                { label: 'Module Settings', href: '/module/settings' },
            ]
        },
        {
            id: 'buildForm',
            label: 'Build Form',
            iconPath: '/img/icons/kp-1.svg',
            hoverIconPath: '/img/icons/profile.svg',
            href: '/role',
            submenus: [
                { label: 'All Roles', href: '/role/all' },
                { label: 'Create Role', href: '/role/create' },
                { label: 'Role Permissions', href: '/role/permissions' },
                { label: 'Role Hierarchy', href: '/role/hierarchy' },
            ]
        },
        {
            id: 'manageWorkflow',
            label: 'Manage Workflow',
            iconPath: '/img/icons/kp-1.svg',
            hoverIconPath: '/img/icons/profile.svg',
            href: '/permission',
            submenus: [
                { label: 'Permission List', href: '/permission/list' },
                { label: 'Create Permission', href: '/permission/create' },
                { label: 'Permission Groups', href: '/permission/groups' },
                { label: 'Bulk Assign', href: '/permission/bulk-assign' },
            ]
        },
        {
            id: 'reportAndDashboard',
            label: 'Report & Dashboard',
            iconPath: '/img/icons/kp-1.svg',
            hoverIconPath: '/img/icons/profile.svg',
            href: '/permission',
            submenus: [
                { label: 'Permission List', href: '/permission/list' },
                { label: 'Create Permission', href: '/permission/create' },
                { label: 'Permission Groups', href: '/permission/groups' },
                { label: 'Bulk Assign', href: '/permission/bulk-assign' },
            ]
        },
        {
            id: 'agenticAI',
            label: 'Agentic AI',
            iconPath: '/img/icons/kp-1.svg',
            hoverIconPath: '/img/icons/profile.svg',
            href: '/permission',
            submenus: [
                { label: 'Permission List', href: '/permission/list' },
                { label: 'Create Permission', href: '/permission/create' },
                { label: 'Permission Groups', href: '/permission/groups' },
                { label: 'Bulk Assign', href: '/permission/bulk-assign' },
            ]
        },
    ];

    const toggleSubmenu = (menuId: string) => {
        setActiveSubmenu(activeSubmenu === menuId ? null : menuId);
    };

    return (
        <header>
            <div className="d-flex justify-content-between align-items-center px-4 py-3">
                {/* Logo */}
                <div className="d-flex align-items-center">
                    <Link href="/" prefetch>
                        <Image
                            src="/img/logo-main.svg"
                            alt="Invest Uttarakhand"
                            width={120}
                            height={54}
                            priority
                        />
                    </Link>
                    <Link href="/" prefetch className="ms-4">
                        <Image
                            src="/img/bap.svg"
                            alt="Business Aggregator Platform 2.0"
                            width={171}
                            height={38}
                            priority
                        />
                    </Link>
                </div>
                {/* User Menu */}
                <div ref={profileRef}>
                    <div className="dropdown">
                        <button
                            className="btn btn-light d-flex align-items-center gap-2 border"
                            onClick={() => setIsProfileOpen(!isProfileOpen)}
                            style={{ borderRadius: '50px', padding: '0.5rem 1rem' }}
                        >
                            <div
                                className="bg-primary text-white rounded-circle d-flex align-items-center justify-content-center"
                                style={{ width: '32px', height: '32px', fontSize: '14px', fontWeight: 'bold' }}
                            >
                                {user?.email?.charAt(0).toUpperCase() || 'U'}
                            </div>
                            <span className="d-none d-md-inline fw-medium">{user?.email || 'User'}</span>
                            <i className={`bi bi-chevron-${isProfileOpen ? 'up' : 'down'}`}></i>
                        </button>

                        <ul className={`dropdown-menu dropdown-menu-end ${isProfileOpen ? "show" : ""}`} style={{ marginTop: '0.5rem' }}>
                            <li>
                                <div className="dropdown-item-text">
                                    <small className="text-muted">Logged in as</small>
                                    <div className="fw-semibold">{user?.roleName || 'User'}</div>
                                    <small className="text-muted">{user?.email}</small>
                                </div>
                            </li>
                            <li><hr className="dropdown-divider" /></li>
                            <li>
                                <Link className="dropdown-item" href="/profile" prefetch onClick={() => setIsProfileOpen(false)}>
                                    <i className="bi bi-person me-2"></i> My Profile
                                </Link>
                            </li>
                            <li>
                                <Link className="dropdown-item" href="/settings" prefetch onClick={() => setIsProfileOpen(false)}>
                                    <i className="bi bi-gear me-2"></i> Settings
                                </Link>
                            </li>
                            <li><hr className="dropdown-divider" /></li>
                            <li>
                                <button className="dropdown-item text-danger" onClick={handleLogout}>
                                    <i className="bi bi-box-arrow-right me-2"></i> Logout
                                </button>
                            </li>
                        </ul>
                    </div>
                </div>
            </div>

            <div className="d-flex gap-4 justify-content-center px-4 py-3 main-navbar position-relative">
                <div className="d-flex align-items-center gap-3">
                    {navigationItems.map((item) => (
                        <div key={item.id} className="position-relative h-100">
                            <button
                                onClick={() => toggleSubmenu(item.id)}
                                onMouseEnter={() => setHoveredItem(item.id)}
                                onMouseLeave={() => setHoveredItem(null)}
                                className={`text-decoration-none d-flex align-items-center px-3 py-2 rounded nav-link h-100 border-0 ${
                                    activeSubmenu === item.id ? 'active-nav-link' : ''
                                }`}
                                style={{ cursor: 'pointer' }}
                            >
                                <Image
                                    src={(hoveredItem === item.id || activeSubmenu === item.id) && item.hoverIconPath ? item.hoverIconPath : item.iconPath}
                                    alt={item.label}
                                    width={16}
                                    height={16}
                                    className="me-2"
                                />
                                {item.label}
                                <i className={`bi bi-chevron-${activeSubmenu === item.id ? 'up' : 'down'} ms-2`}></i>
                            </button>
                        </div>
                    ))}
                </div>

                {/* Full Width Submenu */}
                {activeSubmenu && (
                    <div
                        ref={submenuRef}
                        className="position-absolute w-100 border submenu-wrap"
                        style={{
                            top: '100%',
                            left: 0,
                            zIndex: 1050
                        }}
                    >
                        <div className="p-3">
                            <div className="d-flex gap-3 justify-content-center">
                                {navigationItems
                                    .find(item => item.id === activeSubmenu)
                                    ?.submenus.map((submenu, index) => (
                                        <div key={index} className="">
                                            <Link
                                                href={submenu.href}
                                                className="text-decoration-none d-block py-2 px-3 rounded"
                                                onClick={() => setActiveSubmenu(null)}
                                            >
                                                <div className="fw-semibold">
                                                    {submenu.label}
                                                </div>
                                                <small className="text-muted d-none">
                                                    Access {submenu.label.toLowerCase()} functionality
                                                </small>
                                            </Link>
                                        </div>
                                    ))}
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </header>
    );
}
