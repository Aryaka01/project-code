"use client";

import { useState, useEffect, useRef } from "react";
import "./header.css";
import Image from "next/image";

type HeaderProps = {
  tenantTheme?: string;
};

export default function Header({ tenantTheme = "default" }: HeaderProps) {
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const safeTenantTheme = String(tenantTheme || "default").toLowerCase();
  const loginHref = safeTenantTheme === "default" ? "/login" : `/login?tenant=${safeTenantTheme}`;

  const toggleDropdown = () => {
    setIsDropdownOpen(!isDropdownOpen);
  };

  const closeDropdown = () => {
    setIsDropdownOpen(false);
  };

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsDropdownOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  return (
    <header className={`header tenant-${safeTenantTheme}`} data-tenant-theme={safeTenantTheme}>
      <div className="topbar">
        <div className="top-left">
          <div className="logo">
            <span className="tenant-header-logo" aria-hidden="true" />
            <Image
              src="/ey.png"
              alt="EY Logo"
              width={80}
              height={50}
              priority
            />
          </div>
        </div>

        <div className="top-center">
          <span className="premium-title">
            Business Aggregating Platform <strong>V2.0</strong>
          </span>
        </div>

        <div className="top-right">
          <div className="login-dropdown" ref={dropdownRef}>
            <button className="login-btn" onClick={toggleDropdown}>Login as</button>

            <div className={`dropdown-menu ${isDropdownOpen ? "show" : ""}`}>
              <a href={loginHref} className="dropdown-item" onClick={closeDropdown}>Applicant</a>
              <a href={loginHref} className="dropdown-item" onClick={closeDropdown}>Department</a>
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
