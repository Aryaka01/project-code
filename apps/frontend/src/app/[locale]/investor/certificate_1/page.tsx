'use client';

import { useRef, useState, useCallback, useEffect } from 'react';
import { useSearchParams } from 'next/navigation';
import { QRCodeCanvas } from 'qrcode.react';
import apiClient from '@/lib/api-client';
import styles from './Certificate1.module.css';

const IMG_PATH = '/img/nmc_certificate_imgs';

export default function Certificate1Page() {
  const certRef = useRef<HTMLDivElement>(null);
  const searchParams = useSearchParams();
  const submissionId = searchParams?.get('submissionId');

  const [downloading, setDownloading] = useState(false);
  const [loading, setLoading] = useState(true);
  const [certData, setCertData] = useState<any>(null);

  useEffect(() => {
    if (!submissionId) { setLoading(false); return; }
    apiClient
      .get(`/investor/services/submissions/${submissionId}`)
      .then((res) => {
        const submission = res.data || {};
        const rawData = submission.formData || submission.fieldValue || submission.field_value || {};
        const data = rawData.fields ? { ...rawData, ...rawData.fields } : rawData;
        const rawDate = data['UK-FCL-03015_0'] || new Date().toLocaleDateString('en-IN');
        setCertData({
          certificateNo: submissionId,
          serialNo: '0987654321-NMC',
          volumeNo: '098765432123455',
          marriagePlace: data['UK-FCL-03020_0'] || 'नाशिक महानगरपालिका',
          marriageDate: rawDate,
          registrationDate: rawDate,
          issueDate: rawDate,
          issuePlace: 'नाशिक महानगरपालिका',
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
        });
      })
      .catch((err) => console.error('Error fetching certificate:', err))
      .finally(() => setLoading(false));
  }, [submissionId]);

  const getImageUrl = (path: any) => {
    if (!path) return '';
    const filePath = typeof path === 'object' ? path.filePath : path;
    const baseUrl = process.env.NEXT_PUBLIC_API_URL || '';
    const cleanBase = baseUrl.endsWith('/') ? baseUrl.slice(0, -1) : baseUrl;
    const cleanPath = filePath?.startsWith('/') ? filePath : `/${filePath}`;
    return `${cleanBase}${cleanPath}`;
  };

  const handleDownload = useCallback(async () => {
    if (!certRef.current || !certData) return;
    setDownloading(true);
    try {
      const html2canvas = (await import('html2canvas')).default;
      const { jsPDF } = await import('jspdf');

      // Wait for all images to load
      const images = certRef.current.querySelectorAll('img');
      await Promise.all(
        Array.from(images).map((img) => {
          if (img.complete) return Promise.resolve();
          return new Promise((resolve) => { img.onload = resolve; img.onerror = resolve; });
        })
      );

      // Capture the sheet at exactly 595×842 pixels
      const canvas = await html2canvas(certRef.current, {
        scale: 2,
        useCORS: true,
        logging: false,
        backgroundColor: '#ffffff',
        width: 595,
        height: 842,
        scrollY: 0,
        scrollX: 0,
      });

      // Create A4 PDF and place image filling the entire page
      const imgData = canvas.toDataURL('image/jpeg', 0.98);
      const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
      pdf.addImage(imgData, 'JPEG', 0, 0, 210, 297);
      pdf.save(`Marriage_Certificate_${certData.certificateNo}.pdf`);
    } catch (err) {
      console.error('PDF generation error:', err);
      alert('Failed to generate PDF.');
    } finally {
      setDownloading(false);
    }
  }, [certData]);

  if (loading) return <div style={{ padding: '20px' }}>Loading...</div>;
  if (!certData) return <div style={{ padding: '20px' }}>No Data Found</div>;

  return (
    <div className={styles.pageContainer}>
      <div className={styles.downloadBar}>
        <button className={styles.downloadBtn} onClick={handleDownload} disabled={downloading}>
          {downloading ? 'Preparing Document...' : 'Download Certificate PDF'}
        </button>
      </div>

      <div className={styles.sheet} ref={certRef}>
        {/* Watermark */}
        <img className={styles.watermark} src={`${IMG_PATH}/watermark-NMC.png`} alt="watermark" />

        <div className={styles.content}>
          {/* Top logo lockup */}
          <div className={styles.topbar}>
            <img className={styles.logoLeft} src={`${IMG_PATH}/nasik-mahanagarpalika.svg`} alt="NMC" />
            <img className={styles.logoCenter} src={`${IMG_PATH}/government-of-india.svg`} alt="Emblem" />
            <img className={styles.logoRight} src={`${IMG_PATH}/seal_of_maharashtra.svg`} alt="Seal" />
          </div>

          {/* Headings */}
          <div className={styles.hdr1}>महाराष्ट्र शासन / Government of Maharashtra</div>
          <div className={styles.hdr2}>नाशिक महानगरपालिका / Nashik Municipal Corporation</div>
          <div className={styles.title}>विवाह नोंदणी प्रमाणपत्र / Certificate of Registration of Marriage</div>
          <div className={styles.rule}>कलम 6 (1) आणि नियम 5 / see section 6(1) and Rule 5</div>

          <div className={styles.sectionTitle}>प्रमाणित करण्यात येते की / Certified that Marriage Between</div>

          {/* People row */}
          <div className={styles.peopleRow}>
            <div className={styles.photoBox}>
              {certData.husband.photo ? (
                <img src={getImageUrl(certData.husband.photo)} alt="Husband" />
              ) : 'पती'}
            </div>
            <div>
              <div className={styles.field}>
                <div className={styles.fieldLabel}>पतीचे नाव / Husband Name</div>
                <div className={styles.fieldValue}>{certData.husband.name}</div>
              </div>
              <div className={styles.field}>
                <div className={styles.fieldLabel}>आधार क्रमांक / Aadhaar Number</div>
                <div className={styles.fieldValue}>{certData.husband.aadhaar}</div>
              </div>
            </div>

            <div className={styles.photoBox}>
              {certData.wife.photo ? (
                <img src={getImageUrl(certData.wife.photo)} alt="Wife" />
              ) : 'पत्नी'}
            </div>
            <div>
              <div className={styles.field}>
                <div className={styles.fieldLabel}>पत्नीचे नाव / Wife Name</div>
                <div className={styles.fieldValue}>{certData.wife.name}</div>
              </div>
              <div className={styles.field}>
                <div className={styles.fieldLabel}>आधार क्रमांक / Aadhaar Number</div>
                <div className={styles.fieldValue}>{certData.wife.aadhaar}</div>
              </div>
            </div>
          </div>

          {/* Addresses */}
          <div className={styles.addressBlock}>
            <div className={styles.field}>
              <div className={styles.fieldLabel}>पतीचा रहिवासी पत्ता / Husband&apos;s resident address</div>
              <div className={styles.addressValue}>{certData.husband.address}</div>
            </div>
            <div className={styles.field}>
              <div className={styles.fieldLabel}>पत्नीचा रहिवासी पत्ता / Wife&apos;s resident address</div>
              <div className={styles.addressValue}>{certData.wife.address}</div>
            </div>
          </div>

          {/* Marathi paragraph */}
          <div className={styles.para}>
            यांचा विवाह दिनांक: <b>{certData.marriageDate}</b> रोजी <b>{certData.marriagePlace}</b> या
            ठिकाणी विधी संपन्न झाला त्याची महाराष्ट्र विवाह मंडळ च्या विनियमन आणि विवाह नोंदणी अधिनियम
            १९९८ अन्वये ठेवण्यात आलेल्या नोंदवहीत खंड क्रमांक: <b>{certData.volumeNo}</b> या अनुक्रमांक:{' '}
            <b>{certData.serialNo}</b> वर दिनांक: <b>{certData.registrationDate}</b> रोजी माझ्याकडून
            नोंदणी करण्यात आली आहे.
          </div>

          {/* English paragraph */}
          <div className={styles.english}>
            Solemnized on dated <b>{certData.marriageDate}</b> at (Place) <b>{certData.marriagePlace}</b> is
            registered by me on <b>{certData.registrationDate}</b> at serial No.: <b>{certData.serialNo}</b> of
            Volume No <b>{certData.volumeNo}</b> of Register of Marriages maintained under the Maharashtra
            Regulation at Marriage Bureaus and Registration of Marriages Act 1998.
          </div>

          <hr className={styles.divider} />

          {/* Footer: meta + QR */}
          <div className={styles.footer}>
            <div className={styles.meta}>
              <div>
                <span className={styles.metaLabel}>प्रमाणपत्र क्रमांक / Certificate Number : </span>
                <span className={styles.metaValue}>{certData.certificateNo}</span>
              </div>
              <div>
                <span className={styles.metaLabel}>ठिकाण / Place : </span>
                <span className={styles.metaValue}>{certData.issuePlace}</span>
              </div>
              <div>
                <span className={styles.metaLabel}>दिनांक / Date : </span>
                <span className={styles.metaValue}>{certData.issueDate}</span>
              </div>
            </div>
            <div className={styles.qrBox}>
              <QRCodeCanvas value={`CERT:${certData.certificateNo}|DATE:${certData.issueDate}`} size={120} />
            </div>
          </div>

          <div className={styles.registrarLine}>
            विवाह नोंदणी अधिकारी / Registrar of Marriage Nashik Municipal Corporation
          </div>
        </div>
      </div>
    </div>
  );
}