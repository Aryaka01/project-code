"use client";
import './investor.css';
import React from 'react';
import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import Header from '@/components/(investor)/Header';
import Sidebar from '@/components/(investor)/Sidebar';
import Footer from '@/components/(investor)/Footer';
import { SidebarProvider, useSidebar } from '@/context/SidebarContext';
import { useAuth } from '@/hooks/useAuth';
import { useRouter } from '@/navigation';
import { useLoading } from '@/contexts/LoadingContext';
import { useTheme } from '@/hooks/useTheme';
import { backgroundImage } from 'html2canvas/dist/types/css/property-descriptors/background-image';

const normalizeRoleKey = (value?: string | null) =>
  String(value || '')
    .trim()
    .toLowerCase()
    .replace(/[_\s]+/g, '-');

const isInvestorPortalRole = (roleName?: string | null) => {
  const normalizedRoleName = normalizeRoleKey(roleName);
  return (
    normalizedRoleName === 'investor' ||
    normalizedRoleName.includes('bwg') ||
    normalizedRoleName.includes('mrf') ||
    normalizedRoleName.includes('landfill') ||
    normalizedRoleName.includes('facility')
  );
};

function InvestorLayoutContent({ children }: { children: React.ReactNode }) {
  const { collapsed } = useSidebar();
  const { user, loading } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const { stopLoading } = useLoading();
  const { theme } = useTheme();

  // Initialize theme on mount
  useEffect(() => {
    const savedTheme = localStorage.getItem('theme') || 'light';
    document.documentElement.setAttribute('data-theme', savedTheme);
  }, []);

  useEffect(() => {
    if (loading) return;

    const isInvestorUser =
      String(user?.userType || '').toUpperCase() === 'INVESTOR' ||
      isInvestorPortalRole(user?.roleName);

    if (!user || !isInvestorUser) {
      if (pathname?.includes('/investor')) {
        router.replace('/login');
      }
    }
  }, [loading, user, router, pathname]);

  useEffect(() => {
    // Stop any persisting global loader from the login transition
    stopLoading();

    // Defensive cleanup for orphan overlays that can block investor pages
    if (typeof document === 'undefined') return;
    const hideOverlay = (el: Element) => {
      if (!(el instanceof HTMLElement)) return;
      el.style.display = 'none';
      el.style.pointerEvents = 'none';
    };

    const cleanupOrphanBackdrops = () => {
      const hasBootstrapModal = !!document.querySelector('.modal.show, .modal.d-block');
      if (!hasBootstrapModal) {
        // Hide orphan backdrops instead of removing React/portal-owned nodes.
        document.querySelectorAll('.modal-backdrop').forEach(hideOverlay);
        document.body.classList.remove('modal-open');
        if (document.body.style.overflow === 'hidden') document.body.style.overflow = '';
        if (document.body.style.paddingRight) document.body.style.paddingRight = '';
      }

      // Remove orphan PrimeReact overlay masks (left behind after admin dialog navigation)
      document.querySelectorAll('.p-dialog-mask, .p-sidebar-mask, .p-component-overlay').forEach((el) => {
        const hasActiveDialog = el.querySelector('.p-dialog, .p-sidebar');
        if (!hasActiveDialog) {
          hideOverlay(el);
        }
      });

      // PrimeReact also sets overflow:hidden on body when dialogs open
      if (document.body.classList.contains('p-overflow-hidden')) {
        document.body.classList.remove('p-overflow-hidden');
        document.body.style.overflow = '';
      }
    };

    cleanupOrphanBackdrops();

    let rafId: number | null = null;
    const scheduleCleanup = () => {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
      }
      rafId = requestAnimationFrame(() => {
        rafId = null;
        cleanupOrphanBackdrops();
      });
    };

    const observer = new MutationObserver(() => {
      // Throttle repeated DOM mutations to avoid UI lag on clicks/navigation.
      scheduleCleanup();
    });
    // Modal backdrops are direct body children; avoid subtree observation for performance.
    observer.observe(document.body, { childList: true, subtree: false });

    return () => {
      observer.disconnect();
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
      }
    };
  }, [pathname, stopLoading]);

  if (loading) {
    return (
      <div className="d-flex justify-content-center align-items-center" style={{ minHeight: '100vh' }}>
        <div className="spinner-border text-primary" role="status" />
      </div>
    );
  }

  const isInvestorUser =
    String(user?.userType || '').toUpperCase() === 'INVESTOR' ||
    isInvestorPortalRole(user?.roleName);

  if (!user || !isInvestorUser) {
    return null;
  }

  return (
    <div className="tailwind-scope" style={{ minHeight: '100vh' }}>
      {/* Sidebar - hidden on mobile, visible on desktop */}
      <Sidebar />

      {/* Main Content - margin adjusts based on sidebar state */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          minHeight: '100vh',
          transition: 'margin-left 0.3s ease-in-out',
        }}
        className={`investor-main-content ${collapsed ? 'sidebar-collapsed' : ''}`}
      >
        <Header />

        <main className="inner-main-wrap" style={{ flex: 1, padding: 24, overflow: 'auto' }}>
          {children}
        </main>

        <img src="/img/img-bottom.png" alt="Dotted Background" className="w-full h-auto pt-5" />

        <Footer />
      </div>
    </div>
  );
}

export default function InvestorLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <SidebarProvider>
      <InvestorLayoutContent>{children}</InvestorLayoutContent>
    </SidebarProvider>
  );
}
