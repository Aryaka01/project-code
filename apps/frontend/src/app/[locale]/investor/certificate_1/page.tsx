'use client';

import { useRef, useState, useCallback } from 'react';
import { QRCodeCanvas } from 'qrcode.react';
import '../certificate.css';

/* ── Sample Data ───────────────────────────────────────────────────────── */
const DATA = {
  certificateNo: '0987654321',
  serialNo: '0987654321-NMC',
  volumeNo: '00876543212345',
  place: 'Nashik Municipal Corporation',
  date: '05/05/2026',
  husband: {
    name: 'Keshavraj Deshpandey',
    aadhaar: '9947574893757',
    address: 'Flat No. 402, Shiveni Heights, Near ABB Circle, Gangapur Road, Nashik – 422013, Maharashtra, India',
  },
  wife: {
    name: 'Mrinalini Bose Deshpandey',
    aadhaar: '9947574893757',
    address: 'Flat No. 38, Shantiniketan Apartments, 45A Lake View Road, Kolkata – 700029, West Bengal, India',
  },
  registrar: 'Registrar of Marriage Nashik Municipal Corporation',
};

const IMG_PATH = '/img/nmc_certificate_imgs';

export default function Certificate1Page() {
  const certRef = useRef<HTMLDivElement>(null);
  const [downloading, setDownloading] = useState(false);

  const handleDownload = useCallback(async () => {
    if (!certRef.current) return;
    setDownloading(true);
    try {
      const html2pdf = (await import('html2pdf.js')).default;
      const opt = {
        margin: 0,
        filename: `Marriage_Certificate_${DATA.certificateNo}.pdf`,
        image: { type: 'jpeg' as const, quality: 0.98 },
        html2canvas: {
          scale: 2,
          useCORS: true,
          logging: false,
          letterRendering: true,
        },
        jsPDF: { unit: 'mm' as const, format: 'a4', orientation: 'portrait' as const },
        pagebreak: { mode: ['avoid-all'] },
      };
      await html2pdf().set(opt).from(certRef.current).save();
    } catch (err) {
      console.error('PDF generation failed:', err);
      alert('Failed to generate PDF. Please try again.');
    } finally {
      setDownloading(false);
    }
  }, []);

  return (
    <>
      {/* Download button */}
      <div className="cert-download-bar">
        <button
          className="cert-download-btn"
          onClick={handleDownload}
          disabled={downloading}
        >
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4" />
            <polyline points="7 10 12 15 17 10" />
            <line x1="12" y1="15" x2="12" y2="3" />
          </svg>
          {downloading ? 'Generating PDF…' : 'Download Certificate PDF'}
        </button>
      </div>

      {/* Certificate */}
      <div className="cert-page" ref={certRef}>
        {/* Watermark */}
        <div className="cert-watermark">
          <img src={`${IMG_PATH}/watermark-logo.png`} alt="" />
        </div>

        <div className="cert-border-double">
          {/* ── Header ─────────────────────────────────────────────────── */}
          <div className="cert-header" style={{ alignItems: 'flex-start' }}>
            <img
              src={`${IMG_PATH}/nmc-logo.png`}
              alt="NMC Logo"
              className="cert-header-logo"
              style={{ width: '80px', height: '80px' }}
            />
            <div className="cert-header-text" style={{ textAlign: 'center' }}>
              <img
                src={`${IMG_PATH}/ashok-stamb.png`}
                alt="Ashok Stambh"
                style={{ display: 'block', margin: '0 auto 8px auto', width: '40px', height: 'auto' }}
              />
              <h2 style={{ fontSize: '13px', margin: '2px 0', fontWeight: 'normal', color: '#333' }}>महाराष्ट्र शासन / Government of Maharashtra</h2>
              <h2 style={{ fontSize: '13px', margin: '2px 0', fontWeight: 'normal', color: '#333' }}>नाशिक महानगरपालिका / Nashik Municipal Corporation</h2>
              <h3 style={{ fontSize: '14px', margin: '4px 0', color: '#333' }}>विवाह नोंदणी प्रमाणपत्र / Certificate of Registration of Marriage</h3>
              <p style={{ fontSize: '12px', margin: '2px 0' }}>कलम ६ (१) आणि नियम ५ / see section 6(1) and Rule 5</p>
            </div>
            <img
              src={`${IMG_PATH}/maharashtra-logo.png`}
              alt="Maharashtra Seal"
              className="cert-header-logo"
              style={{ width: '80px', height: '80px' }}
            />
          </div>

          {/* ── Title ──────────────────────────────────────────────────── */}
          <div className="cert-section-title">
            प्रमाणित करण्यात येते की / Certified that Marriage Between
          </div>

          {/* ── Party Info — Two Columns ───────────────────────────────── */}
          <div className="cert-party-grid" style={{ display: 'flex', justifyContent: 'space-between', gap: '20px', margin: '15px 0' }}>
            <div style={{ flex: 1, display: 'flex', alignItems: 'center', borderTop: '1px solid #ccc', borderBottom: '1px solid #ccc', padding: '10px 0' }}>
              <div style={{ width: '70px', height: '90px', border: '1px solid #333', display: 'flex', alignItems: 'center', justifyContent: 'center', marginRight: '15px', fontSize: '12px', color: '#b91c1c' }}>
                पतीचा
              </div>
              <div>
                <div style={{ fontSize: '11px', color: '#b91c1c', marginBottom: '2px' }}>पतीचे नाव / Husband Name</div>
                <div style={{ fontSize: '13px', color: '#333', marginBottom: '8px' }}>{DATA.husband.name}</div>
                <div style={{ fontSize: '11px', color: '#b91c1c', marginBottom: '2px' }}>आधार क्रमांक / Aadhaar Number</div>
                <div style={{ fontSize: '12px', color: '#333' }}>{DATA.husband.aadhaar}</div>
              </div>
            </div>
            
            <div style={{ width: '1px', background: '#ccc' }}></div>
            
            <div style={{ flex: 1, display: 'flex', alignItems: 'center', borderTop: '1px solid #ccc', borderBottom: '1px solid #ccc', padding: '10px 0' }}>
              <div style={{ width: '70px', height: '90px', border: '1px solid #333', display: 'flex', alignItems: 'center', justifyContent: 'center', marginRight: '15px', fontSize: '12px', color: '#b91c1c' }}>
                पत्नीचा
              </div>
              <div>
                <div style={{ fontSize: '11px', color: '#b91c1c', marginBottom: '2px' }}>पत्नीचे नाव / Wife Name</div>
                <div style={{ fontSize: '13px', color: '#333', marginBottom: '8px' }}>{DATA.wife.name}</div>
                <div style={{ fontSize: '11px', color: '#b91c1c', marginBottom: '2px' }}>आधार क्रमांक / Aadhaar Number</div>
                <div style={{ fontSize: '12px', color: '#333' }}>{DATA.wife.aadhaar}</div>
              </div>
            </div>
          </div>

          {/* ── Addresses ──────────────────────────────────────────────── */}
          <div className="cert-address-block" style={{ padding: '4px 0' }}>
            <div className="cert-address-label">पतीचा रहिवासी पत्ता / Husband&apos;s resident address</div>
            <div className="cert-address-value" style={{ textDecoration: 'underline' }}>{DATA.husband.address}</div>
          </div>
          <div className="cert-address-block" style={{ padding: '4px 0', marginBottom: '20px' }}>
            <div className="cert-address-label">पत्नीचा रहिवासी पत्ता / Wife&apos;s resident address</div>
            <div className="cert-address-value" style={{ textDecoration: 'underline' }}>{DATA.wife.address}</div>
          </div>

          {/* ── Solemnization text ──────────────────────────────────────── */}
          <div className="cert-body-text" style={{ fontSize: '11px', marginBottom: '4px' }}>
            लग्नाची तारीख _____ / _____ / २०_____  (स्थान) ____________________ येथे झाले
          </div>
          <div className="cert-body-text" style={{ fontSize: '11px', marginTop: '0', marginBottom: '15px' }}>
            _____ / _____ / २०_____ रोजी नोंदणी क्रमांक 0987654321-एनएमसी खंड संख्या 098765432123455 महाराष्ट्र विवाह ब्युरो विनियमन आणि विवाह नोंदणीकरण अधिनियम, 1998 च्या अंतर्गत संबंधित विवाह रजिस्टरवर
          </div>
          <div className="cert-body-text">
            Solemnized on dated _____ / _____ / 20_____ at (Place) {DATA.place}.
            This marriage is registered on _____ / _____ / 20_____ at serial
            No {DATA.serialNo} of Volume No {DATA.volumeNo} of Register of
            Marriage maintained under the Maharashtra Regulation at Marriage
            Bureaus and Registration of Marriages Act 1998.
          </div>

          {/* ── Certificate Info ─────────────────────────────────────── */}
          <div className="cert-info-row" style={{ border: 'none', borderTop: '1px solid #ccc', paddingTop: '15px', marginTop: '20px' }}>
            <div className="cert-info-item">
              <span style={{ color: '#333' }}>प्रमाणपत्र क्रमांक / Certificate Number: </span><strong style={{ color: '#b91c1c' }}>{DATA.certificateNo}</strong>
            </div>
            <div className="cert-info-item" style={{ textAlign: 'center' }}>
              <span style={{ color: '#333' }}>ठिकाण / Place: </span><strong style={{ color: '#b91c1c' }}>नाशिक महानगरपालिका</strong>
            </div>
            <div className="cert-info-item" style={{ textAlign: 'right' }}>
              <span style={{ color: '#333' }}>दिनांक / Date: </span><strong style={{ color: '#b91c1c' }}>{DATA.date}</strong>
            </div>
          </div>

          {/* ── Footer ─────────────────────────────────────────────────── */}
          <div className="cert-footer" style={{ borderTop: 'none', marginTop: '30px', alignItems: 'flex-start' }}>
            <div className="cert-footer-left">
              <div style={{ marginBottom: '20px', textAlign: 'left', width: '100%' }}>
                <strong style={{ fontSize: '11px', color: '#333' }}>विवाह नोंदणी अधिकारी / Registrar of Marriage Nashik Municipal Corporation</strong>
              </div>
            </div>
            <div className="cert-footer-right" style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end' }}>
              <QRCodeCanvas
                value={`CERT:${DATA.certificateNo}|SN:${DATA.serialNo}|VOL:${DATA.volumeNo}`}
                size={70}
                level="M"
                className="cert-qr"
                style={{ marginBottom: '0' }}
              />
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
