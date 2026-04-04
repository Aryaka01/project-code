"use client";

import "./footer.css";

export default function Footer() {
  return (
    <footer className="footer">

      <div className="footer-bottom">

        {/* LEFT - CONTACT */}
        <div className="contact">
          <p>📧 ranjeet.jha@in.ey.com | shishir.sharma@in.ey.com</p>
          <p>📞 9716818524 | 9829614073</p>
        </div>

        {/* CENTER - BADGE */}
        <div className="ey-badge">
          <div className="circle">
            <span>EY</span>
            <small>Global</small>
          </div>
        </div>

        {/* RIGHT - LINKS */}
        <div className="links">
          <span>Privacy Policy</span>
          <span>|</span>
          <span>Terms of Service</span>
          <span>|</span>
          <span>Contact Us</span>
        </div>

      </div>

      {/* COPYRIGHT */}
      <div className="copyright">
        © Copyright 2025. All rights reserved by Global Services.
      </div>

    </footer>
  );
}
