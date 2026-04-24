"use client";

import "./investor.css";
import React, { useEffect } from "react";
import { usePathname } from "next/navigation";
import Image from "next/image";

import Header from "@/components/(investor)/Header";
import Sidebar from "@/components/(investor)/Sidebar";
import Footer from "@/components/(investor)/Footer";

import { SidebarProvider, useSidebar } from "@/context/SidebarContext";
import { useAuth } from "@/hooks/useAuth";
import { useRouter } from "@/navigation";
import { useLoading } from "@/contexts/LoadingContext";
import { useTheme } from "@/hooks/useTheme";

/* ✅ Bottom images map */
const bottomImages: Record<string, string> = {
  cpcb: "/img/img-bottom/cpcb.png",
  rera: "/img/img-bottom/rera.png",
  nmc: "/img/img-bottom/nmc.png",
  default: "/img/img-bottom/default.png",
};

console.log("Bottom images map:", bottomImages);

/* ✅ Map actual theme values → image keys */
const themeToImageKey: Record<string, string> = {
  default: "default",
  cpcb: "cpcb",
  rera: "rera",
  nmc: "nmc",
};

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

  /* ✅ Debug theme & image resolution */
  useEffect(() => {
    const imageKey = themeToImageKey[theme] ?? "default";
    console.log("Theme from useTheme():", theme);
    console.log("Resolved image key:", imageKey);
    console.log("Resolved image path:", bottomImages[imageKey]);
  }, [theme]);

  /* ✅ Initialize and sync theme from database */
  useEffect(() => {
    const validTheme = theme && themeToImageKey[theme] ? theme : "default";
    document.documentElement.setAttribute("data-theme", validTheme);
    console.log("Current theme:", validTheme);
  }, [theme]);

  

  /* ✅ Auth guard */
  useEffect(() => {
    if (loading) return;

    const isInvestorUser =
<<<<<<< HEAD
      String(user?.userType || "").toUpperCase() === "INVESTOR" ||
      String(user?.roleName || "").toLowerCase() === "investor";
=======
      String(user?.userType || '').toUpperCase() === 'INVESTOR' ||
      isInvestorPortalRole(user?.roleName);
>>>>>>> origin/main

    if (!user || !isInvestorUser) {
      if (pathname?.includes("/investor")) {
        router.replace("/login");
      }
    }
  }, [loading, user, router, pathname]);

  /* ✅ Cleanup orphan modals / overlays */
  useEffect(() => {
    stopLoading();

    if (typeof document === "undefined") return;

    const hideOverlay = (el: Element) => {
      if (!(el instanceof HTMLElement)) return;
      el.style.display = "none";
      el.style.pointerEvents = "none";
    };

    const cleanupOrphanBackdrops = () => {
      const hasBootstrapModal = !!document.querySelector(
        ".modal.show, .modal.d-block"
      );

      if (!hasBootstrapModal) {
        document.querySelectorAll(".modal-backdrop").forEach(hideOverlay);
        document.body.classList.remove("modal-open");
        document.body.style.overflow = "";
        document.body.style.paddingRight = "";
      }

      document
        .querySelectorAll(
          ".p-dialog-mask, .p-sidebar-mask, .p-component-overlay"
        )
        .forEach((el) => {
          const hasActiveDialog = el.querySelector(".p-dialog, .p-sidebar");
          if (!hasActiveDialog) hideOverlay(el);
        });

      if (document.body.classList.contains("p-overflow-hidden")) {
        document.body.classList.remove("p-overflow-hidden");
        document.body.style.overflow = "";
      }
    };

    cleanupOrphanBackdrops();

    let rafId: number | null = null;
    const observer = new MutationObserver(() => {
      if (rafId) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(cleanupOrphanBackdrops);
    });

    observer.observe(document.body, { childList: true });

    return () => {
      observer.disconnect();
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [pathname, stopLoading]);

  /* ✅ Loader */
  if (loading) {
    return (
      <div
        className="d-flex justify-content-center align-items-center"
        style={{ minHeight: "100vh" }}
      >
        <div className="spinner-border text-primary" role="status" />
      </div>
    );
  }

  const isInvestorUser =
<<<<<<< HEAD
    String(user?.userType || "").toUpperCase() === "INVESTOR" ||
    String(user?.roleName || "").toLowerCase() === "investor";
=======
    String(user?.userType || '').toUpperCase() === 'INVESTOR' ||
    isInvestorPortalRole(user?.roleName);
>>>>>>> origin/main

  if (!user || !isInvestorUser) return null;

  /* ✅ Resolve final image */
  const imageKey = themeToImageKey[theme] ?? "default";
  const bottomImage = bottomImages[imageKey];

  console.log("Final resolved image key:", imageKey);
  console.log("Final resolved image path:", bottomImage);

  return (
    <div className="tailwind-scope" style={{ minHeight: "100vh" }}>
      <Sidebar />

      <div
        className={`investor-main-content ${
          collapsed ? "sidebar-collapsed" : ""
        }`}
        style={{
          display: "flex",
          flexDirection: "column",
          minHeight: "100vh",
          transition: "margin-left 0.3s ease-in-out",
        }}
      >
        <Header />

        <main
          className="inner-main-wrap"
          style={{ flex: 1, padding: 24, overflow: "auto" }}
        >
          {children}
        </main>

        {/* ✅ Theme-based bottom image */}
        <Image
          key={imageKey}
          src={bottomImage}
          alt="Bottom Decoration"
          width={1920}
          height={200}
          className="w-full h-auto pt-5"
          priority={false}
        />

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