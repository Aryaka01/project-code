'use client';

import React, { useEffect, useState } from 'react';
import { Link } from '@/navigation';
import { usePathname } from 'next/navigation';
import { useAuth } from '@/hooks/useAuth';
import { useTranslations } from 'next-intl';
import {
    getDepartmentMenuByRole,
    DepartmentSidebarIconKey,
    DepartmentSidebarMenuItem,
} from './sidebar/menus';

/* -------------------------
   Icons
   ------------------------- */
const Icons = {
    dashboard: (
        <svg width="20" height="20" viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path d="M7.77778 11.1111H1.11111C0.816426 11.1111 0.533811 11.2282 0.325437 11.4365C0.117063 11.6449 0 11.9275 0 12.2222V18.8889C0 19.1836 0.117063 19.4662 0.325437 19.6746C0.533811 19.8829 0.816426 20 1.11111 20H7.77778C8.07246 20 8.35508 19.8829 8.56345 19.6746C8.77183 19.4662 8.88889 19.1836 8.88889 18.8889V12.2222C8.88889 11.9275 8.77183 11.6449 8.56345 11.4365C8.35508 11.2282 8.07246 11.1111 7.77778 11.1111ZM6.66667 17.7778H2.22222V13.3333H6.66667V17.7778ZM18.8889 0H12.2222C11.9275 0 11.6449 0.117063 11.4365 0.325437C11.2282 0.533811 11.1111 0.816426 11.1111 1.11111V7.77778C11.1111 8.07246 11.2282 8.35508 11.4365 8.56345C11.6449 8.77183 11.9275 8.88889 12.2222 8.88889H18.8889C19.1836 8.88889 19.4662 8.77183 19.6746 8.56345C19.8829 8.35508 20 8.07246 20 7.77778V1.11111C20 0.816426 19.8829 0.533811 19.6746 0.325437C19.4662 0.117063 19.1836 0 18.8889 0ZM17.7778 6.66667H13.3333V2.22222H17.7778V6.66667ZM18.8889 14.4444H16.6667V12.2222C16.6667 11.9275 16.5496 11.6449 16.3412 11.4365C16.1329 11.2282 15.8502 11.1111 15.5556 11.1111C15.2609 11.1111 14.9783 11.2282 14.7699 11.4365C14.5615 11.6449 14.4444 11.9275 14.4444 12.2222V14.4444H12.2222C11.9275 14.4444 11.6449 14.5615 11.4365 14.7699C11.2282 14.9783 11.1111 15.2609 11.1111 15.5556C11.1111 15.8502 11.2282 16.1329 11.4365 16.3412C11.6449 16.5496 11.9275 16.6667 12.2222 16.6667H14.4444V18.8889C14.4444 19.1836 14.5615 19.4662 14.7699 19.6746C14.9783 19.8829 15.2609 20 15.5556 20C15.8502 20 16.1329 19.8829 16.3412 19.6746C16.5496 19.4662 16.6667 19.1836 16.6667 18.8889V16.6667H18.8889C19.1836 16.6667 19.4662 16.5496 19.6746 16.3412C19.8829 16.1329 20 15.8502 20 15.5556C20 15.2609 19.8829 14.9783 19.6746 14.7699C19.4662 14.5615 19.1836 14.4444 18.8889 14.4444ZM7.77778 0H1.11111C0.816426 0 0.533811 0.117063 0.325437 0.325437C0.117063 0.533811 0 0.816426 0 1.11111V7.77778C0 8.07246 0.117063 8.35508 0.325437 8.56345C0.533811 8.77183 0.816426 8.88889 1.11111 8.88889H7.77778C8.07246 8.88889 8.35508 8.77183 8.56345 8.56345C8.77183 8.35508 8.88889 8.07246 8.88889 7.77778V1.11111C8.88889 0.816426 8.77183 0.533811 8.56345 0.325437C8.35508 0.117063 8.07246 0 7.77778 0ZM6.66667 6.66667H2.22222V2.22222H6.66667V6.66667Z" />
        </svg>
    ),
    services: (
        <svg className="sidebar-icon" fill="none" stroke="currentColor" viewBox="0 0 20 25">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4" />
        </svg>
    ),
    inspections: (
        <svg className="sidebar-icon" fill="none" stroke="currentColor" viewBox="0 0 20 25">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01" />
        </svg>
    ),
    reports: (
        <svg className="sidebar-icon" fill="none" stroke="currentColor" viewBox="0 0 20 25">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
        </svg>
    ),
    users: (
        <svg className="sidebar-icon" fill="none" stroke="currentColor" viewBox="0 0 20 25">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
        </svg>
    ),
    logout: (
        <svg width="20" height="22" viewBox="0 0 20 22" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path d="M19.9166 14.982C19.8603 14.8487 19.7814 14.7259 19.6832 14.619L16.349 11.319C16.1397 11.1119 15.8558 10.9955 15.5599 10.9955C15.2639 10.9955 14.98 11.1119 14.7708 11.319C14.5615 11.5261 14.4439 11.8071 14.4439 12.1C14.4439 12.3929 14.5615 12.6739 14.7708 12.881L16.2156 14.3H10.0028C9.708 14.3 9.42531 14.4159 9.21688 14.6222C9.00845 14.8285 8.89135 15.1083 8.89135 15.4C8.89135 15.6917 9.00845 15.9715 9.21688 16.1778C9.42531 16.3841 9.708 16.5 10.0028 16.5H16.2156L14.7708 17.919C14.6666 18.0213 14.5839 18.1429 14.5275 18.277C14.4711 18.411 14.442 18.5548 14.442 18.7C14.442 18.8452 14.4711 18.989 14.5275 19.123C14.5839 19.2571 14.6666 19.3787 14.7708 19.481C14.8741 19.5841 14.997 19.6659 15.1324 19.7218C15.2679 19.7776 15.4131 19.8064 15.5599 19.8064C15.7066 19.8064 15.8519 19.7776 15.9873 19.7218C16.1227 19.6659 16.2457 19.5841 16.349 19.481L19.6832 16.181C19.7861 16.0777 19.8657 15.954 19.9166 15.818C20.0278 15.5502 20.0278 15.2498 19.9166 14.982ZM12.2256 19.8H3.33426C3.03949 19.8 2.7568 19.6841 2.54837 19.4778C2.33993 19.2715 2.22284 18.9917 2.22284 18.7V3.3C2.22284 3.00826 2.33993 2.72847 2.54837 2.52218C2.7568 2.31589 3.03949 2.2 3.33426 2.2H8.89135V5.5C8.89135 6.37521 9.24264 7.21458 9.86793 7.83345C10.4932 8.45232 11.3413 8.8 12.2256 8.8H16.6713C16.8907 8.79892 17.1049 8.73357 17.2869 8.61221C17.4688 8.49084 17.6104 8.31888 17.6938 8.118C17.7789 7.91768 17.8022 7.69689 17.7606 7.48351C17.7191 7.27012 17.6146 7.07369 17.4604 6.919L10.7919 0.319C10.7 0.233438 10.595 0.162889 10.4807 0.11H10.3807L10.0695 0H3.33426C2.44996 0 1.60188 0.347678 0.976581 0.966548C0.351287 1.58542 0 2.42479 0 3.3V18.7C0 19.5752 0.351287 20.4146 0.976581 21.0335C1.60188 21.6523 2.44996 22 3.33426 22H12.2256C12.5204 22 12.8031 21.8841 13.0115 21.6778C13.2199 21.4715 13.337 21.1917 13.337 20.9C13.337 20.6083 13.2199 20.3285 13.0115 20.1222C12.8031 19.9159 12.5204 19.8 12.2256 19.8ZM11.1142 3.751L13.9928 6.6H12.2256C11.9308 6.6 11.6481 6.48411 11.4397 6.27782C11.2313 6.07153 11.1142 5.79174 11.1142 5.5V3.751Z"></path>
        </svg>
    ),
    chevronDown: (
        <svg width="15" height="9" viewBox="0 0 15 9" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path d="M14.5791 0.41897C14.3125 0.150622 13.9518 0 13.5759 0C13.2 0 12.8394 0.150622 12.5728 0.41897L7.46443 5.51935L2.42724 0.41897C2.16063 0.150622 1.79999 0 1.42407 0C1.04815 0 0.687506 0.150622 0.420902 0.41897C0.287532 0.552909 0.181674 0.712262 0.109433 0.887835C0.0371927 1.06341 0 1.25173 0 1.44193C0 1.63213 0.0371927 1.82045 0.109433 1.99602C0.181674 2.17159 0.287532 2.33095 0.420902 2.46489L6.45414 8.57382C6.58642 8.70886 6.7438 8.81605 6.9172 8.88919C7.0906 8.96234 7.27658 9 7.46443 9C7.65227 9 7.83826 8.96234 8.01165 8.88919C8.18505 8.81605 8.34243 8.70886 8.47471 8.57382L14.5791 2.46489C14.7125 2.33095 14.8183 2.17159 14.8906 1.99602C14.9628 1.82045 15 1.63213 15 1.44193C15 1.25173 14.9628 1.06341 14.8906 0.887835C14.8183 0.712262 14.7125 0.552909 14.5791 0.41897Z" fill="#A1A1A1" />
        </svg>
    ),
    dot: (
        <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
        </svg>
    ),
};

/* -------------------------
   Component
   ------------------------- */
export default function DepartmentSidebar() {
    const { logout, user } = useAuth();
    const pathname = usePathname();
    // We can use a translation key, e.g. 'DepartmentDashboard', if applicable.
    // For now using pure strings or fallback to verify layout.
    // const t = useTranslations('DepartmentDashboard'); 

    const withLocale = (href: string) => {
        return href;
    };

    const menuItems = getDepartmentMenuByRole(Number(user?.roleId || 0));
    const resolveIcon = (key?: DepartmentSidebarIconKey) =>
        key ? (Icons[key] as React.ReactNode) : null;

    const getOpenFromPath = (path: string) => {
        for (const item of menuItems) {
            if (item.children) {
                if (item.href && path === item.href) return item.name;
                if (item.children.some((c) => path.startsWith(c.href))) return item.name;
            }
        }
        return null;
    };

    const [openSubmenu, setOpenSubmenu] = useState<string | null>(() => getOpenFromPath(pathname));

    useEffect(() => {
        setOpenSubmenu(getOpenFromPath(pathname));
    }, [pathname]); // eslint-disable-line

    const toggleSubmenu = (name: string) => {
        setOpenSubmenu((prev) => (prev === name ? null : name));
    };

    const isParentActive = (item: DepartmentSidebarMenuItem) => {
        if (item.href && pathname === item.href) return true;
        if (item.children) {
            return item.children.some((c) => pathname === c.href || pathname.startsWith(c.href));
        }
        return false;
    };

    const handleLogout = async (e: React.MouseEvent) => {
        e.preventDefault();
        e.stopPropagation();
        try {
            await logout();
        } catch (error) {
            console.error('Logout failed:', error);
        }
    };

    return (
        <aside
            className="tailwind-scope investor-sidebar investor-bg fixed top-0 left-0 z-40 h-[calc(100vh-2rem)] w-64 rounded-[20px] overflow-hidden hidden lg:flex flex-col m-3"
            aria-label="Department Sidebar"
        >
            {/* Logo Section */}
            <div className="px-6 py-3 text-lg font-semibold">
                <img src="https://investuttarakhand.uk.gov.in/themes/new_investuk/img/logo-invest-uttarakhand.png" alt="Invest Uttarakhand" className="w-auto" />
            </div>

            {/* Navigation */}
            <nav className="flex-1 px-2.5 py-4 space-y-6 overflow-y-auto" aria-label="Department navigation">
                <p className="menu-title px-3 text-xs font-semibold tracking-wider uppercase">Menu</p>

                {menuItems.map((item) => {
                    const hasChildren = Boolean(item.children && item.children.length > 0);
                    const parentActive = isParentActive(item);
                    const isOpen = openSubmenu === item.name;

                    if (!hasChildren) {
                        return (
                            <Link
                                key={item.name}
                                href={withLocale(item.href || '#')}
                                className={`menu-link group flex items-center gap-3 py-2 rounded-md no-underline px-3 ${pathname === item.href ? 'active' : ''}`}
                            >
                                <span className="relative">{resolveIcon(item.iconKey)}</span>
                                <span>{item.name}</span>
                            </Link>
                        );
                    }

                    return (
                        <details
                            key={item.name}
                            className={`group menu-dropdown ${parentActive ? 'active' : ''}`}
                            open={isOpen}
                            onToggle={(e) => {
                                const target = e.currentTarget as HTMLDetailsElement;
                                if (target.open) {
                                    setOpenSubmenu(item.name);
                                } else if (openSubmenu === item.name) {
                                    setOpenSubmenu(null);
                                }
                            }}
                        >
                            <summary
                                className="menu-link flex items-start justify-between py-2 rounded-md cursor-pointer list-none px-3"
                                onClick={(e) => {
                                    e.preventDefault();
                                    toggleSubmenu(item.name);
                                }}
                            >
                                <span className="flex items-start gap-3">
                                    <span className="relative">{resolveIcon(item.iconKey)}</span>
                                    <span className="m-txt grow">{item.name}</span>
                                    <span className={`transition mt-3 ${isOpen ? 'rotate-180' : ''}`}>{Icons.chevronDown}</span>
                                </span>
                            </summary>
                            <div className="ml-4 mt-1 space-y-1">
                                {item.children!.map((child) => {
                                    const childActive = pathname === child.href;
                                    return (
                                        <Link
                                            key={child.href}
                                            href={withLocale(child.href)}
                                            className={`sidebar-submenu-link sm-txt group flex items-center gap-2 px-3 py-2 text-sm rounded-md ${childActive ? 'active' : ''}`}
                                        >
                                            <span className="w-2 h-2 bg-slate-400 rounded-full relative top-[2px] group-hover:bg-primary"></span>
                                            <span className="flex-1">{child.name}</span>
                                        </Link>
                                    );
                                })}
                            </div>
                        </details>
                    );
                })}

                <p className="menu-title px-3 pt-6 text-xs font-semibold tracking-wider uppercase">General</p>
                <a
                    href="#"
                    onClick={handleLogout}
                    className="menu-link group flex items-center gap-3 py-2 rounded-md no-underline px-3"
                >
                    <span className="relative">{Icons.logout}</span>
                    <span>Sign Out</span>
                </a>
            </nav>
        </aside>
    );
}
