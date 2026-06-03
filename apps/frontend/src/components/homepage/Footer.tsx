"use client";

import "./footer.css";
import { imgPath } from '@/lib/imgPath';

type FooterProps = {
  tenantTheme?: string;
};

export default function Footer({ tenantTheme = "default" }: FooterProps) {
  return (
    <footer className="footer">
      <div className="footer-top">
        <div className="contact">
          <img src={imgPath('/img/logo-footer.png')} alt="NMC" className="w-auto h-auto" />
        </div>

        <div className="contact-us">
          <h2>Contact Us</h2>
          <p className="d-flex align-items-start mb-3">            
            <span>📍</span>
            Nashik Municipal Corporation, Rajiv Gandhi Bhavan, Sharanpur Road, Nashik
          </p>
          <p className="mb-3">            
            <span>📞</span>
            +91-7030300300 :- NMC Grievance Helpline
          </p>
          <p>            
            <span>📞</span>
            1800 2677 953 :- Helpline for Smart Street Light Complaint
          </p>
        </div>

        <div className="social-links">
          <h2>Follow Us</h2>
          <a href="#" rel="noopener noreferrer" className="me-2">
            <img src={imgPath('/img/socialmedia/facebook.png')} alt="Facebook" className="w-auto h-auto" />
          </a>
          <a href="#" rel="noopener noreferrer" className="me-2">
            <img src={imgPath('/img/socialmedia/twitter.png')} alt="Twitter" className="w-auto h-auto" />
          </a>
          <a href="#" rel="noopener noreferrer" className="me-2">
            <img src={imgPath('/img/socialmedia/youtube.png')} alt="YouTube" className="w-auto h-auto" />
          </a>
          <a href="#" rel="noopener noreferrer">
            <img src={imgPath('/img/socialmedia/instagram.png')} alt="Instagram" className="w-auto h-auto" />
          </a>
        </div>
      </div>

      <div className="footer-bottom d-flex justify-content-between align-items-center">
        <p>© 2026 Copyright | Nashik Municipal Corporation | Government of Maharashtra | All Rights Reserved</p>
        <p><a href="#" rel="noopener noreferrer">Terms of Service</a> | <a href="#" rel="noopener noreferrer">Privacy Policy</a></p>
      </div>
    </footer>
  );
}
