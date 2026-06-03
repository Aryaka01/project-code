"use client";

import { useState, useEffect, useRef, type MouseEvent } from "react";
import { imgPath } from '@/lib/imgPath';
import { useLocale } from "next-intl";
import "./header.css";
import SearchBar from "../SearchBar";
import AccessibilityBar from "../AccessibilityBar";
import {
  resolveNmcCitizenLoginUrl,
  resolveNmcDepartmentLoginUrl,
} from "@/lib/nmc-routing";

type HeaderProps = {
  tenantTheme?: string;
};

export default function Header({ tenantTheme = "default" }: HeaderProps) {
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const locale = useLocale();
  const dropdownRef = useRef<HTMLDivElement>(null);
  const normalizedTheme = String(tenantTheme || "default").toLowerCase();
  const applicantLabel =
    normalizedTheme === "nmc" ? "Citizen Login" : "Applicant";
  const departmentLabel =
    normalizedTheme === "nmc" ? "Department Login" : "Department";
  const applicantLoginHref = normalizedTheme === "nmc"
    ? resolveNmcCitizenLoginUrl({ locale, tenant: "nmc" })
    : normalizedTheme === "default"
      ? "/login"
      : `/login?tenant=${normalizedTheme}`;
  const departmentLoginHref = normalizedTheme === "nmc"
    ? resolveNmcDepartmentLoginUrl({ locale, tenant: "nmc" })
    : normalizedTheme === "default"
      ? "/login"
      : `/login?tenant=${normalizedTheme}`;

  const toggleDropdown = () => {
    setIsDropdownOpen(!isDropdownOpen);
  };

  const closeDropdown = () => {
    setIsDropdownOpen(false);
  };

  const handleLoginClick = (
    event: MouseEvent<HTMLAnchorElement>,
    loginType: "citizen" | "department",
  ) => {
    closeDropdown();

    if (normalizedTheme === "nmc" && typeof window !== "undefined") {
      event.preventDefault();
      window.location.assign(
        loginType === "department"
          ? resolveNmcDepartmentLoginUrl({
              locale,
              origin: window.location.origin,
              pathname: window.location.pathname,
              tenant: "nmc",
            })
          : resolveNmcCitizenLoginUrl({
              locale,
              origin: window.location.origin,
              pathname: window.location.pathname,
              tenant: "nmc",
            }),
      );
    }
  };

  useEffect(() => {
    const handleClickOutside = (event: globalThis.MouseEvent) => {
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
    <header className="header">
      <AccessibilityBar 
        onLanguageChange={(lang) => console.log('Language:', lang)}
        onFontSizeChange={(size) => console.log('Font size:', size)}
        onContrastToggle={() => console.log('Contrast toggled')}
      />
      <div className="topbar">
        <div className="top-left">
          <div className="logo">
            <span className="tenant-header-logo" aria-hidden="true" />
            <img src={imgPath('/img/logo-nmc.png')} alt="Registration" className="w-auto h-auto" />
          </div>
        </div>

        <div className="top-center d-none">
          <SearchBar 
            onSearch={(query) => console.log('Search:', query)}
          />
        </div>

        <div className="top-right">
          <div className="login-dropdown" ref={dropdownRef}>
            <button className="login-btn" type="button"
              id="loginDropdown"
              data-bs-toggle="dropdown"
              aria-expanded="false" onClick={toggleDropdown}>
                Login                
                <svg className="ms-2" width="14" height="8" viewBox="0 0 14 8" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <path d="M0.849976 0.850098L6.84998 6.8501L12.85 0.850098" stroke="#7A1E1C" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"/>
                </svg>
              </button>

            <div className={`dropdown-menu ${isDropdownOpen ? "show" : ""}`}>
              <a href={applicantLoginHref} className="dropdown-item" onClick={(event) => handleLoginClick(event, "citizen")}>{applicantLabel}</a>
              <a href={departmentLoginHref} className="dropdown-item" onClick={(event) => handleLoginClick(event, "department")}>{departmentLabel}</a>
            </div>
          </div>
          <button 
              className="register-btn d-inline-block"
              type="button">
              Register
            </button>
        </div>
      </div>
    </header>
  );
}
