"use client";

import { useState, useEffect, useRef } from "react";
import "./header.css";
import Image from "next/image";

export default function Header() {
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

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

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  return (
    <header className="header">

      {/* TOP STRIP */}
      <div className="topbar">

        <div className="top-left">

          {/* ✅ EY LOGO IMAGE */}
          <div className="logo">
            <Image
              src="/ey.png"
              alt="EY Logo"
              width={80}   // bigger width
              height={50}   // keep height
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
          {/* <span>Helpdesk (9:00 AM - 5:00 PM IST)</span>
          <span className="divider">|</span>
          <span>Toll Free: +91-XXXXXXXXXX</span>
          <span className="divider">|</span>
          <span>Email: support@example.com</span> */}

          <div className="login-dropdown" ref={dropdownRef}>
            <button className="login-btn" onClick={toggleDropdown}>Login as ▾</button>

            <div className={`dropdown-menu ${isDropdownOpen ? 'show' : ''}`}>
              <a href="/login" className="dropdown-item" onClick={closeDropdown}>Investor</a>
              <a href="/login" className="dropdown-item" onClick={closeDropdown}>Department</a>
            </div>
          </div>

        </div>


      </div>
      {/* NAVBAR */}
      {/* <div className="navbar">


        <ul className="nav-links">
          <li>Home</li>
          <li>Global Markets</li>
          <li>About Us</li>
          <li>Services</li>
          <li>Strategic Advisory</li>
          <li>Tax & Legal</li>
          <li>Transaction Advisory</li>
          <li>Resource Center</li>
          <li>Information</li>
          <li>Support & Guidance</li>
        </ul>
      </div> */}

    </header>
  );
}
