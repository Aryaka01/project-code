'use client';

import { useRef, useState, useCallback, useEffect } from 'react';
import { useSearchParams } from 'next/navigation';
import { QRCodeCanvas } from 'qrcode.react';
import apiClient from '@/lib/api-client';
import '../certificate.css';

const IMG_PATH = '/img/nmc_certificate_imgs';

export default function Certificate1Page() {
  const certRef = useRef<HTMLDivElement>(null);
  const searchParams = useSearchParams();
  const submissionId = searchParams?.get('submissionId');

  const [downloading, setDownloading] = useState(false);
  const [loading, setLoading] = useState(true);
  const [certData, setCertData] = useState<any>(null);

  useEffect(() => {
    if (!submissionId) {
      setLoading(false);
      return;
    }

    apiClient
      .get(`/investor/services/submissions/${submissionId}`)
      .then((res) => {
        const rawData = res.data?.formData || {};
        const data = rawData.fields ? { ...rawData, ...rawData.fields } : rawData;

        setCertData({
          certificateNo: submissionId,
          serialNo: `${submissionId}-NMC`,
          volumeNo: `VOL-${submissionId}`,
          place: data['UK-FCL-03020_0'] || 'Nashik Municipal Corporation',
          date: data['UK-FCL-03015_0'] || new Date().toLocaleDateString('en-IN'),
          husband: {
            name: data['UK-FCL-03285_0'] || '—',
            aadhaar: data['UK-FCL-03227_0'] || '—',
            address: data['UK-FCL-03050_0'] || '—',
            photo: data['UK-FCL-03052_0'],
          },
          wife: {
            name: data['UK-FCL-03265_0'] || '—',
            aadhaar: data['UK-FCL-03276_0'] || '—',
            address: data['UK-FCL-03281_0'] || '—',
            photo: data['UK-FCL-03143_0'],
          },
          registrar: 'Registrar of Marriage Nashik Municipal Corporation',
        });
      })
      .catch((err) => {
        console.error('Failed to fetch certificate data:', err);
      })
      .finally(() => {
        setLoading(false);
      });
  }, [submissionId]);

  const getImageUrl = (path: any) => {
    if (!path) return '';
    const filePath = typeof path === 'object' ? path.filePath : path;
    if (!filePath || typeof filePath !== 'string') return '';
    const baseUrl = process.env.NEXT_PUBLIC_API_URL || '';
    const cleanPath = filePath.startsWith('/') ? filePath.slice(1) : filePath;
    return `${baseUrl}/${cleanPath}`;
  };

  const handleDownload = useCallback(async () => {
    if (!certRef.current || !certData) return;
    setDownloading(true);
    try {
      const html2pdf = (await import('html2pdf.js')).default;
      const opt = {
        margin: 0,
        filename: `Marriage_Certificate_${certData.certificateNo}.pdf`,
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
  }, [certData]);

  if (loading) {
    return <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh', background: '#f9fafb' }}>Loading Certificate…</div>;
  }

  if (!certData) {
    return <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh', background: '#f9fafb', color: '#6b7280' }}>Certificate data not found for ID: {submissionId}</div>;
  }

  return (
    <>
      <div className="cert-download-bar">
        <button className="cert-download-btn" onClick={handleDownload} disabled={downloading}>
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4" />
            <polyline points="7 10 12 15 17 10" />
            <line x1="12" y1="15" x2="12" y2="3" />
          </svg>
          {downloading ? 'Generating PDF…' : 'Download Certificate PDF'}
        </button>
      </div>

      <div className="cert-page" ref={certRef}>
        <div className="cert-watermark">
          <img src={`${IMG_PATH}/watermark-logo.png`} alt="" />
        </div>

        <div className="cert-border-double">
          <div className="cert-header" style={{ alignItems: 'flex-start' }}>
            <img src={`${IMG_PATH}/nmc-logo.png`} alt="NMC Logo" className="cert-header-logo" style={{ width: '80px', height: '80px' }} />
            <div className="cert-header-text" style={{ textAlign: 'center' }}>
              <img src={`${IMG_PATH}/ashok-stamb.png`} alt="Ashok Stambh" style={{ display: 'block', margin: '0 auto 8px auto', width: '40px', height: 'auto' }} />
              <h2 style={{ fontSize: '13px', margin: '2px 0', fontWeight: 'normal', color: '#333' }}>महाराष्ट्र शासन / Government of Maharashtra</h2>
              <h2 style={{ fontSize: '13px', margin: '2px 0', fontWeight: 'normal', color: '#333' }}>नाशिक महानगरपालिका / Nashik Municipal Corporation</h2>
              <h3 style={{ fontSize: '14px', margin: '4px 0', color: '#333' }}>विवाह नोंदणी प्रमाणपत्र / Certificate of Registration of Marriage</h3>
              <p style={{ fontSize: '12px', margin: '2px 0' }}>कलम ६ (१) आणि नियम ५ / see section 6(1) and Rule 5</p>
            </div>
            <img src={`${IMG_PATH}/maharashtra-logo.png`} alt="Maharashtra Seal" className="cert-header-logo" style={{ width: '80px', height: '80px' }} />
          </div>

          <div className="cert-section-title">प्रमाणित करण्यात येते की / Certified that Marriage Between</div>

          <div className="cert-party-grid" style={{ display: 'flex', justifyContent: 'space-between', gap: '20px', margin: '15px 0' }}>
            <div style={{ flex: 1, display: 'flex', alignItems: 'center', borderTop: '1px solid #ccc', borderBottom: '1px solid #ccc', padding: '10px 0' }}>
              <div style={{ width: '70px', height: '90px', border: '1px solid #333', display: 'flex', alignItems: 'center', justifyContent: 'center', marginRight: '15px', fontSize: '12px', color: '#b91c1c', overflow: 'hidden', background: '#f3f4f6' }}>
                {certData.husband.photo ? (
                  <img src={getImageUrl(certData.husband.photo)} alt="Husband" crossOrigin="anonymous" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                ) : 'पतीचा'}
              </div>
              <div>
                <div style={{ fontSize: '11px', color: '#b91c1c', marginBottom: '2px' }}>पतीचे नाव / Husband Name</div>
                <div style={{ fontSize: '13px', color: '#333', marginBottom: '8px' }}>{certData.husband.name}</div>
                <div style={{ fontSize: '11px', color: '#b91c1c', marginBottom: '2px' }}>आधार क्रमांक / Aadhaar Number</div>
                <div style={{ fontSize: '12px', color: '#333' }}>{certData.husband.aadhaar}</div>
              </div>
            </div>
            
            <div style={{ width: '1px', background: '#ccc' }}></div>
            
            <div style={{ flex: 1, display: 'flex', alignItems: 'center', borderTop: '1px solid #ccc', borderBottom: '1px solid #ccc', padding: '10px 0' }}>
              <div style={{ width: '70px', height: '90px', border: '1px solid #333', display: 'flex', alignItems: 'center', justifyContent: 'center', marginRight: '15px', fontSize: '12px', color: '#b91c1c', overflow: 'hidden', background: '#f3f4f6' }}>
                {certData.wife.photo ? (
                  <img 
                    src={getImageUrl(certData.wife.photo)} 
                    alt="Wife" 
                    crossOrigin="anonymous"
                    style={{ width: '100%', height: '100%', objectFit: 'cover' }} 
                  />
                ) : 'पत्नीचा'}
              </div>
              <div>
                <div style={{ fontSize: '11px', color: '#b91c1c', marginBottom: '2px' }}>पत्नीचे नाव / Wife Name</div>
                <div style={{ fontSize: '13px', color: '#333', marginBottom: '8px' }}>{certData.wife.name}</div>
                <div style={{ fontSize: '11px', color: '#b91c1c', marginBottom: '2px' }}>आधार क्रमांक / Aadhaar Number</div>
                <div style={{ fontSize: '12px', color: '#333' }}>{certData.wife.aadhaar}</div>
              </div>
            </div>
          </div>

          <div className="cert-address-block" style={{ padding: '4px 0' }}>
            <div className="cert-address-label">पतीचा रहिवासी पत्ता / Husband&apos;s resident address</div>
            <div className="cert-address-value" style={{ textDecoration: 'underline' }}>{certData.husband.address}</div>
          </div>
          <div className="cert-address-block" style={{ padding: '4px 0', marginBottom: '20px' }}>
            <div className="cert-address-label">पत्नीचा रहिवासी पत्ता / Wife&apos;s resident address</div>
            <div className="cert-address-value" style={{ textDecoration: 'underline' }}>{certData.wife.address}</div>
          </div>

          <div className="cert-body-text" style={{ fontSize: '11px', marginBottom: '4px' }}>
            लग्नाची तारीख {certData.date} (स्थान) {certData.place} येथे झाले
          </div>
          <div className="cert-body-text" style={{ fontSize: '11px', marginTop: '0', marginBottom: '15px' }}>
            {certData.date} रोजी नोंदणी क्रमांक {certData.serialNo} खंड संख्या {certData.volumeNo} महाराष्ट्र विवाह ब्युरो विनियमन आणि विवाह नोंदणीकरण अधिनियम, 1998 च्या अंतर्गत संबंधित विवाह रजिस्टरवर
          </div>
          <div className="cert-body-text">
            Solemnized on dated {certData.date} at (Place) {certData.place}.
            This marriage is registered on {certData.date} at serial
            No {certData.serialNo} of Volume No {certData.volumeNo} of Register of
            Marriage maintained under the Maharashtra Regulation at Marriage
            Bureaus and Registration of Marriages Act 1998.
          </div>

          <div className="cert-info-row" style={{ border: 'none', borderTop: '1px solid #ccc', paddingTop: '15px', marginTop: '20px' }}>
            <div className="cert-info-item">
              <span style={{ color: '#333' }}>प्रमाणपत्र क्रमांक / Certificate Number: </span><strong style={{ color: '#b91c1c' }}>{certData.certificateNo}</strong>
            </div>
            <div className="cert-info-item" style={{ textAlign: 'center' }}>
              <span style={{ color: '#333' }}>ठिकाण / Place: </span><strong style={{ color: '#b91c1c' }}>नाशिक महानगरपालिका</strong>
            </div>
            <div className="cert-info-item" style={{ textAlign: 'right' }}>
              <span style={{ color: '#333' }}>दिनांक / Date: </span><strong style={{ color: '#b91c1c' }}>{certData.date}</strong>
            </div>
          </div>

          <div className="cert-footer" style={{ borderTop: 'none', marginTop: '30px', alignItems: 'flex-start' }}>
            <div className="cert-footer-left">
              <div style={{ marginBottom: '20px', textAlign: 'left', width: '100%' }}>
                <strong style={{ fontSize: '11px', color: '#333' }}>विवाह नोंदणी अधिकारी / Registrar of Marriage Nashik Municipal Corporation</strong>
              </div>
            </div>
            <div className="cert-footer-right" style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end' }}>
              <QRCodeCanvas value={`CERT:${certData.certificateNo}|SN:${certData.serialNo}|VOL:${certData.volumeNo}`} size={70} level="M" className="cert-qr" style={{ marginBottom: '0' }} />
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
