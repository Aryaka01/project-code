"use client";

import "./footer.css";

type FooterProps = {
  tenantTheme?: string;
};

export default function Footer({ tenantTheme = "default" }: FooterProps) {
  const safeTenantTheme = String(tenantTheme || "default").toLowerCase();

  return (
    <footer className={`footer tenant-${safeTenantTheme}`} data-tenant-theme={safeTenantTheme}>
      <div className="footer-bottom">
        <div className="contact">
          <p className="tenant-footer-email">ranjeet.jha@in.ey.com | shishir.sharma@in.ey.com</p>
          <p className="tenant-footer-phone">9716818524 | 9829614073</p>
        </div>

        <div className="ey-badge">
          <div className="circle tenant-footer-badge">
            <span>EY</span>
            <small>Global</small>
          </div>
        </div>

        <div className="links">
          <span>Privacy Policy</span>
          <span>|</span>
          <span>Terms of Service</span>
          <span>|</span>
          <span>Contact Us</span>
        </div>
      </div>

      <div className="copyright">
        <span className="tenant-footer-copy">Copyright 2025. All rights reserved by Global Services.</span>
      </div>
    </footer>
  );
}
