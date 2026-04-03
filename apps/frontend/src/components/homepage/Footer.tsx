"use client";

import "./footer.css";

export default function Footer() {
  return (
    <footer className="footer">
      
      <div className="footer-container">

        {/* COLUMN 1 */}
        <div className="footer-col">
          <h4>About Us</h4>
          <p>Company Profile</p>
          <p>Core Values</p>
          <p>Global Impact</p>
          <p>Sustainability</p>
        </div>

        {/* COLUMN 2 */}
        <div className="footer-col">
          <h4>Resources & Tools</h4>
          <p>Global Market Analysis</p>
          <p>Document Library</p>
          <p>Investment Tools</p>
          <p>Best Practices</p>
        </div>

        {/* COLUMN 3 */}
        <div className="footer-col">
          <h4>Global Support</h4>
          <p>User Guides</p>
          <p>FAQs</p>
          <p>Contact Us</p>
          <p>Support Tickets</p>
        </div>

        {/* COLUMN 4 */}
        <div className="footer-col">
          <h4>Strategic Initiatives</h4>
          <p>ESG Strategies</p>
          <p>Digital Transformation</p>
          <p>Global Trade Compliance</p>
          <p>View All Initiatives</p>
        </div>

      </div>

      {/* MIDDLE SECTION */}
      <div className="footer-middle">
        <div className="social-icons">
          <span>●</span>
          <span>●</span>
          <span>●</span>
          <span>●</span>
          <span>●</span>
        </div>

        <div className="ey-badge">
          <div className="circle">
            <span>EY</span>
            <small>Global</small>
          </div>
        </div>

        <div className="contact">
          <p>Toll Free Number: +1-800-GLOB-INV</p>
        </div>
      </div>

      {/* BOTTOM */}
      <div className="footer-bottom">
        <p>© Copyright 2025. All rights reserved by Global Services.</p>
        <div className="links">
          <span>Privacy Policy</span>
          <span>|</span>
          <span>Terms of Service</span>
          <span>|</span>
          <span>Contact Us</span>
        </div>
      </div>

    </footer>
  );
}