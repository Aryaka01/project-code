"use client";

import "./header.css";
import Image from "next/image";

export default function Header() {
  return (
    <header className="header">

      {/* TOP STRIP */}
      <div className="topbar">

        <div className="top-left">

          {/* ✅ EY LOGO IMAGE */}
          <div className="logo">
            <Image
              src="/ey-logo.png"
              alt="EY Logo"
              width={120}   // bigger width
              height={60}   // keep height
              priority
            />
          </div>

          
        </div>

        <div className="top-right">
          <span>Helpdesk (9:00 AM - 5:00 PM IST)</span>
          <span className="divider">|</span>
          <span>Toll Free: +91-XXXXXXXXXX</span>
          <span className="divider">|</span>
          <span>Email: support@example.com</span>

          <button className="login-btn">Login as</button>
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