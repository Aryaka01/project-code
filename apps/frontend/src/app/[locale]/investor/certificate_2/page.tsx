'use client';

import { useRef, useState, useCallback, useEffect } from 'react';
import { useSearchParams } from 'next/navigation';
import { QRCodeCanvas } from 'qrcode.react';
import apiClient from '@/lib/api-client';
import styles from './Certificate2.module.css';

const IMG_PATH = '/img/nmc_certificate_imgs';

export default function Certificate2Page() {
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
        
        // Helper: safely extract a displayable string from any value
        const safeStr = (val: any, fallback = '—'): string => {
          if (val === null || val === undefined) return fallback;
          if (typeof val === 'string') return val || fallback;
          if (typeof val === 'number') return String(val);
          // If it's an object (e.g. file upload), skip it
          return fallback;
        };

        const issueDate = safeStr(data['UK-FCL-03015_0'], new Date().toLocaleDateString('en-IN'));
        
        setCertData({
          certificateNo: submissionId,
          issueDate: issueDate,
          marriageDate: safeStr(data['UK-FCL-03015_0']),
          marriagePlace: safeStr(data['UK-FCL-03020_0']),
          husband: {
            name: safeStr(data['UK-FCL-03285_0']),
            aadhaar: safeStr(data['UK-FCL-03227_0']),
            citizenship: safeStr(data['UK-FCL-03226_0']),
            dob: safeStr(data['UK-FCL-03287_0']),
            occupation: safeStr(data['UK-FCL-03038_0']),
            address: safeStr(data['UK-FCL-03050_0']),
            fatherName: safeStr(data['UK-FCL-03036_0']),
            motherName: safeStr(data['UK-FCL-03037_0']),
            photo: data['UK-FCL-03052_0'],
          },
          wife: {
            name: safeStr(data['UK-FCL-03265_0']),
            aadhaar: safeStr(data['UK-FCL-03276_0']),
            citizenship: safeStr(data['UK-FCL-03275_0']),
            dob: safeStr(data['UK-FCL-03267_0']),
            occupation: safeStr(data['UK-FCL-03126_0']),
            address: safeStr(data['UK-FCL-03281_0']),
            fatherName: safeStr(data['UK-FCL-03124_0']),
            motherName: safeStr(data['UK-FCL-03125_0']),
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
      pdf.save(`Marriage_Certificate_Form_C_${certData.certificateNo}.pdf`);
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
          <div className={styles.topSmallHeader}>
            महाराष्ट्र शासन राजपत्र, भाग एक म.वि, उप-विभाग, बुधवार दि. जून २१-जुलै ५,<br/>
            २०२०/आषाढ ३-१०, शके १९४२, प्रमाण_क्रमांक - चार, (नियम क्र. ६ पहा)
          </div>

          <div className={styles.topbar}>
            <img className={styles.logoLeft} src={`${IMG_PATH}/nasik-mahanagarpalika.svg`} alt="NMC" />
            <img className={styles.logoCenter} src={`${IMG_PATH}/government-of-india.svg`} alt="Emblem" />
            <img className={styles.logoRight} src={`${IMG_PATH}/seal_of_maharashtra.svg`} alt="Seal" />
          </div>

          <div className={styles.hdr1}>महाराष्ट्र शासन / GOVERNMENT OF MAHARASHTRA</div>
          <div className={styles.hdr2}>नाशिक महानगरपालिका, नाशिक / Nashik Municipal Corporation, Nashik</div>
          <div className={styles.title}>विवाह नोंदणी प्रमाणपत्र / Certificate Of Registration Of Marriage</div>
          <div className={styles.rule}>(महाराष्ट्र विवाह नोंदणी नियम, २०२० च्या नियम क्र. ६ अनुसार कृ.६ अनुसार जारी)</div>

          <div className={styles.certDetails}>
            <div>Certificate Details / प्रमाणित क्र. : <span className={styles.bold}>{certData.certificateNo}</span></div>
            <div>दिनांक / Date: {certData.issueDate}</div>
          </div>

          <div className={styles.redText}>
            हे प्रमाणित करण्यात येते की, सदर माहिती विवाह निबंधक कार्यालयात ठेवलेल्या नमुना क्र. १ मधून घेण्यात आली आहे.
          </div>

          <div className={styles.marriageInfoRow}>
            <div className={styles.marriageInfoLabel}>विवाहाची तारीख / Marriage Date:</div>
            <div className={styles.marriageInfoValue}>{certData.marriageDate}</div>
          </div>
          <div className={styles.marriageInfoRow}>
            <div className={styles.marriageInfoLabel}>विवाहाचे स्थळ / Marriage Place:</div>
            <div className={styles.marriageInfoValue}>{certData.marriagePlace}</div>
          </div>

          <div className={styles.redText} style={{marginTop: '6px'}}>
            लग्नाच्या पक्षकारांची माहिती / Marriage Party Information
          </div>

          <div className={styles.peopleRow}>
            <div className={styles.photoBox}>
              {certData.husband.photo ? (
                <img src={getImageUrl(certData.husband.photo)} alt="Husband" />
              ) : 'पतीचा'}
            </div>
            <div className={styles.personDetails}>
              <div className={styles.personLabel}>पतीचे नाव / Husband Name</div>
              <div className={styles.personValue}>{certData.husband.name}</div>
              <div className={styles.personLabel}>आधार क्रमांक / Aadhaar Number</div>
              <div className={styles.personValue}>{certData.husband.aadhaar}</div>
            </div>

            <div className={styles.photoBox}>
              {certData.wife.photo ? (
                <img src={getImageUrl(certData.wife.photo)} alt="Wife" />
              ) : 'पत्नीचा'}
            </div>
            <div className={styles.personDetails}>
              <div className={styles.personLabel}>पत्नीचे नाव / Wife Name</div>
              <div className={styles.personValue}>{certData.wife.name}</div>
              <div className={styles.personLabel}>आधार क्रमांक / Aadhaar Number</div>
              <div className={styles.personValue}>{certData.wife.aadhaar}</div>
            </div>
          </div>

          <table className={styles.dataTable}>
            <thead>
              <tr>
                <th className={styles.tableLabel}></th>
                <th className={styles.tableHusband}>पती / Husband</th>
                <th className={styles.tableWife}>पत्नी / Wife</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className={styles.tableLabel}>नागरिकत्व / Citizenship</td>
                <td className={styles.tableValue}>{certData.husband.citizenship}</td>
                <td className={styles.tableValue}>{certData.wife.citizenship}</td>
              </tr>
              <tr>
                <td className={styles.tableLabel}>वय आणि जन्म तारीख / Age &amp; Date of Birth</td>
                <td className={styles.tableValue}>{certData.husband.dob}</td>
                <td className={styles.tableValue}>{certData.wife.dob}</td>
              </tr>
              <tr>
                <td className={styles.tableLabel}>व्यवसाय / Occupation</td>
                <td className={styles.tableValue}>{certData.husband.occupation}</td>
                <td className={styles.tableValue}>{certData.wife.occupation}</td>
              </tr>
              <tr>
                <td className={styles.tableLabel}>कायमस्वरूपी निवास स्थानाचा पत्ता / Permanent Residence Address</td>
                <td className={styles.tableValue}>
                  <div className={styles.addressValue}>{certData.husband.address}</div>
                </td>
                <td className={styles.tableValue}>
                  <div className={styles.addressValue}>{certData.wife.address}</div>
                </td>
              </tr>
              <tr>
                <td className={styles.tableLabel}>पालकाचे नाव व त्याच्याशी नाते / Parent&apos;s / Guardian&apos;s Name &amp; Relation</td>
                <td className={styles.tableValue}>{certData.husband.fatherName}</td>
                <td className={styles.tableValue}>{certData.wife.fatherName}</td>
              </tr>
              <tr>
                <td className={styles.tableLabel}>वडील / Father</td>
                <td className={styles.tableValue}>{certData.husband.fatherName}</td>
                <td className={styles.tableValue}>{certData.wife.fatherName}</td>
              </tr>
              <tr>
                <td className={styles.tableLabel}>आई / Mother</td>
                <td className={styles.tableValue}>{certData.husband.motherName}</td>
                <td className={styles.tableValue}>{certData.wife.motherName}</td>
              </tr>
            </tbody>
          </table>

          <div className={styles.footer}>
            <div className={styles.sealText}>शिक्का / Seal</div>
            <div className={styles.qrBox}>
              <QRCodeCanvas value={`CERT:${certData.certificateNo}|DATE:${certData.issueDate}`} size={80} />
            </div>
            <div className={styles.registrarBlock}>
              विभागीय अधिकारी तथा विवाह निबंधक नाशिक महानगरपालिका, नाशिक
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}