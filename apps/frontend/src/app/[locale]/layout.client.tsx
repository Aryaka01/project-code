"use client";

import React, { useEffect } from "react";
import Script from "next/script";
import { usePathname, useSearchParams, useSelectedLayoutSegments } from "next/navigation";
import Header from "@/components/homepage/Header";
import Footer from "@/components/homepage/Footer";

const TENANT_PUBLIC_THEMES = ["trera", "nmc", "cpcb"] as const;

export default function LayoutClient({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const segments = useSelectedLayoutSegments();
  const tenantParam = String(searchParams.get("tenant") || "").toLowerCase().trim();
  const tenantTheme = TENANT_PUBLIC_THEMES.includes(tenantParam as typeof TENANT_PUBLIC_THEMES[number])
    ? tenantParam
    : "default";

  const isDashboard = segments.includes("admin")
    || segments.includes("user")
    || segments.includes("investor")
    || segments.includes("department");


  useEffect(() => {
    const handleScroll = () => {
      document.body.classList.toggle("sticky-header", window.scrollY > 50);
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  useEffect(() => {
    if (isDashboard) {
      document.body.classList.add("dashboard-page");
    } else {
      document.body.classList.remove("dashboard-page");
    }
  }, [isDashboard]);

  useEffect(() => {
    const safeTenantTheme = String(tenantTheme || "default").toLowerCase();
    document.body.classList.add(`tenant-${safeTenantTheme}`);
    document.body.setAttribute("data-tenant-theme", safeTenantTheme);
    
    return () => {
      TENANT_PUBLIC_THEMES.forEach((theme) => {
        document.body.classList.remove(`tenant-${theme}`);
      });
      document.body.classList.remove("tenant-default");
      document.body.removeAttribute("data-tenant-theme");
    };
  }, [tenantTheme]);

  return (
    <>
      {!isDashboard && <Header tenantTheme={tenantTheme} />}
      <main className={`public-page tenant-${tenantTheme}`}>{children}</main>
      {!isDashboard && <Footer tenantTheme={tenantTheme} />}

      <Script
        src="https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/js/bootstrap.bundle.min.js"
        strategy="afterInteractive"
      />
      <Script
        src="https://cdn.jsdelivr.net/npm/altcha/dist/altcha.min.js"
        type="module"
        strategy="afterInteractive"
      />
    </>
  );
}
