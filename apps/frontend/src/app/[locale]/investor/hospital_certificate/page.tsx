'use client';

import { useRef, useState, useCallback, useEffect } from 'react';
import { useSearchParams } from 'next/navigation';
import { QRCodeCanvas } from 'qrcode.react';
import apiClient from '@/lib/api-client';
import styles from './HospitalCertificate.module.css';

const IMG_PATH = '/img/nmc_certificate_imgs';

// Helper: safely extract a displayable string from any value
const safeStr = (val: any, fallback = '—'): string => {
    if (val === null || val === undefined) return fallback;
    if (typeof val === 'string') return val || fallback;
    if (typeof val === 'number') return String(val);
    return fallback;
};

export default function HospitalCertificatePage() {
    const certRef = useRef<HTMLDivElement>(null);
    const searchParams = useSearchParams();
    const submissionId = searchParams?.get('submissionId');

    const [downloading, setDownloading] = useState(false);
    const [loading, setLoading] = useState(true);
    const [certData, setCertData] = useState<any>(null);
    const [rawData, setRawData] = useState<any>(null);

    useEffect(() => {
        if (!submissionId) {
            setLoading(false);
            return;
        }

        apiClient
            .get(`/investor/services/submissions/${submissionId}`)
            .then(async (submissionRes) => {
                const submission = submissionRes.data || {};
                console.log('Full submission response:', submission);

                let serviceId = submission.serviceId || submission.service_id;

                // Fallback: hospital certificates are always for service 12235.0
                if (!serviceId) {
                    console.warn('serviceId not found in response, using fallback: 12235.0');
                    serviceId = '12235.0';
                }

                console.log('Using serviceId:', serviceId);

                // Fetch both DMS config and uploaded documents
                const [dmsConfigRes, docsRes] = await Promise.all([
                    apiClient.get('/common/documents/dms', { params: { serviceId } }),
                    apiClient.get('/common/documents/uploads', { params: { submissionId, serviceId } }),
                ]);

                const dmsConfig = dmsConfigRes.data || {};
                const uploadedDocs = docsRes.data?.uploads || [];

                console.log('DMS Config response:', dmsConfigRes.data);
                console.log('Uploaded documents:', uploadedDocs);

                // Extract all checklists from DMS config
                const dmsChecklists: any[] = [];
                if (Array.isArray(dmsConfig?.documentTypes)) {
                    dmsConfig.documentTypes.forEach((type: any) => {
                        if (Array.isArray(type.checklists)) {
                            type.checklists.forEach((checklist: any) => {
                                dmsChecklists.push(checklist);
                            });
                        }
                    });
                }

                console.log('All checklists:', dmsChecklists);

                // Find "Owner Photo" document from DMS config
                const ownerPhotoConfig = dmsChecklists.find((item: any) =>
                    item?.name === 'Owner Photo' || item?.documentName === 'Owner Photo'
                );

                console.log('Owner Photo config:', ownerPhotoConfig);

                // Find the actual uploaded document for "Owner Photo"
                let ownerPhotoDoc = null;
                if (ownerPhotoConfig?.id) {
                    ownerPhotoDoc = uploadedDocs.find((doc: any) =>
                        doc.documentMasterId === ownerPhotoConfig.id
                    );
                }

                console.log('Owner Photo doc found:', ownerPhotoDoc);

                return [submission, ownerPhotoDoc];
            })
            .then((result: any) => {
                const [submission, ownerPhotoDoc] = result;
                const rawData = submission.formData || submission.fieldValue || submission.field_value || {};
                const data = rawData.fields ? { ...rawData, ...rawData.fields } : rawData;

                console.log('Raw form data:', rawData);
                console.log('Processed data:', data);
                console.log('Available keys:', Object.keys(data).slice(0, 20));

                // Check specific fields
                console.log('Field checks:', {
                    'UK-FCL-04192_1': data['UK-FCL-04192_1'],
                    'UK-FCL-03164_1': data['UK-FCL-03164_1'],
                    'UK-FCL-04182_0': data['UK-FCL-04182_0'],
                    'UK-FCL-04182_1': data['UK-FCL-04182_1'],
                    'UK-FCL-04324_1': data['UK-FCL-04324_1'],
                    'UK-FCL-04324_2': data['UK-FCL-04324_2'],
                    'addMore': data.addMore,
                });

                // Calculate total beds from addMore["15"] - the bed capacity group
                const calculateTotalBeds = (): number => {
                    try {
                        // Bed capacity is stored in addMore["15"]
                        const bedCapacityGroup = data.addMore?.["15"] || rawData.addMore?.["15"];

                        if (!bedCapacityGroup || !Array.isArray(bedCapacityGroup)) {
                            return 0;
                        }

                        // Sum all bed counts from UK-FCL-04246_3 field in each row
                        const total = bedCapacityGroup.reduce((sum: number, row: any) => {
                            const bedCount = parseInt(row['UK-FCL-04246_3'] || '0', 10);
                            return sum + (isNaN(bedCount) ? 0 : bedCount);
                        }, 0);

                        return total;
                    } catch (e) {
                        console.error('Error calculating total beds:', e);
                        return 0;
                    }
                };

                // Calculate validity dates: issued today, valid till 31st March of 3rd year
                const calculateValidityDates = () => {
                    const today = new Date();
                    const issueDate = today.toLocaleDateString('en-IN');

                    // Calculate valid till: 31st March of the 3rd year
                    let validTillYear = today.getFullYear() + 3;
                    const validTillDate = new Date(validTillYear, 2, 31); // Month is 0-indexed, so 2 = March
                    const validTill = validTillDate.toLocaleDateString('en-IN');

                    return { issueDate, validTill };
                };

                const { issueDate, validTill } = calculateValidityDates();
                const totalBeds = calculateTotalBeds();

                // Use DMS photo document if available
                const photoData = ownerPhotoDoc?.filePath || data['UK-FCL-04324_3'] || rawData['UK-FCL-04324_3'];

                console.log('Final photo data:', photoData);

                setCertData({
                    registrationNumber: submissionId,
                    certificateNo: submissionId,
                    issueDate: issueDate,
                    validFrom: issueDate,
                    validTill: validTill,
                    hospitalNameEnglish: safeStr(data['UK-FCL-04192_1']),
                    hospitalNameMarathi: safeStr(data['UK-FCL-03164_1']),
                    hospitalAddressEnglish: safeStr(data['UK-FCL-04182_0']),
                    hospitalAddressMarathi: safeStr(data['UK-FCL-04182_1']),
                    ownerNameEnglish: safeStr(data['UK-FCL-04324_1']),
                    ownerNameMarathi: safeStr(data['UK-FCL-04324_2']),
                    totalBeds: totalBeds,
                    ownerPhoto: photoData,
                    issuePlace: 'नाशिक महानगरपालिका',
                });
            })
            .catch((err: any) => {
                console.error('Error fetching certificate data:', err);
                if (err.response?.status === 400) {
                    console.error('Bad Request details:', err.response?.data);
                }
            })
            .finally(() => setLoading(false));
    }, [submissionId]);

    const getImageUrl = (path: any) => {
        if (!path) return '';
        const filePath = typeof path === 'object' ? path.filePath : path;
        const baseUrl = process.env.NEXT_PUBLIC_API_URL || '';
        const cleanBase = baseUrl.endsWith('/') ? baseUrl.slice(0, -1) : baseUrl;
        const cleanPath = filePath?.startsWith('/') ? filePath : `/${filePath}`;
        const finalUrl = `${cleanBase}${cleanPath}`;
        console.log('Image URL:', { path, filePath, baseUrl, cleanBase, cleanPath, finalUrl });
        return finalUrl;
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
                Array.from(images).map((img: Element) => {
                    const htmlImg = img as HTMLImageElement;
                    if (htmlImg.complete) return Promise.resolve();
                    return new Promise((resolve) => {
                        htmlImg.onload = resolve;
                        htmlImg.onerror = resolve;
                    });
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
            pdf.save(`Hospital_Certificate_${certData.certificateNo}.pdf`);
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

                <div className={styles.certFrame}>
                    <div className={styles.content}>
                        {/* Top bar with logos and registration number */}
                        <div className={styles.topSection}>
                            <div className={styles.topbar}>
                                <img className={styles.logoLeft} src={`${IMG_PATH}/nasik-mahanagarpalika.svg`} alt="NMC" />
                                <div className={styles.logoCenterWrapper}>
                                    <img className={styles.logoCenter} src={`${IMG_PATH}/government-of-india.svg`} alt="Emblem" />
                                </div>
                                <img className={styles.logoRight} src={`${IMG_PATH}/seal_of_maharashtra.svg`} alt="Seal" />
                            </div>
                        </div>

                        {/* Headings */}
                        <div className={styles.hdr1}>GOVERNMENT OF MAHARASHTRA</div>
                        <div className={styles.hdr2}>NASHIK MUNICIPAL CORPORATION</div>
                        <div className={styles.title}>Form C: Registration Certificate</div>
                        <div className={styles.subtitle}>
                            दि बॉम्बे नर्सिंग होम रजिस्ट्रेशन अॅक्ट 1949 व अधिसूचना 2006, 2013, 2021
                        </div>

                        {/* Horizontal divider */}
                        <hr className={styles.topDivider} />

                        {/* Registration Number - positioned top right */}
                        <div className={styles.registrationBadge}>
                            Registration Number : <b>{certData.registrationNumber}</b>
                        </div>

                        {/* Photo - centered */}
                        <div className={styles.photoContainer}>
                            <div className={styles.photoBox}>
                                {certData.ownerPhoto ? (
                                    <img src={getImageUrl(certData.ownerPhoto)} alt="Owner" />
                                ) : (
                                    <div className={styles.photoPlaceholder}>Photo</div>
                                )}
                            </div>
                        </div>

                        {/* Hospital Details Section */}
                        <div className={styles.detailsSection}>
                            <div className={styles.detailRow}>
                                <div className={styles.detailCol}>
                                    <div className={styles.detailLabel}>HOSPITAL NAME</div>
                                    <div className={styles.detailValue}>{certData.hospitalNameEnglish}</div>
                                </div>
                                <div className={styles.detailCol}>
                                    <div className={styles.detailLabel}>हॉस्पिटलचे नाव</div>
                                    <div className={styles.detailValue}>{certData.hospitalNameMarathi}</div>
                                </div>
                            </div>

                            <div className={styles.detailRow}>
                                <div className={styles.detailCol}>
                                    <div className={styles.detailLabel}>FULL HOSPITAL ADDRESS</div>
                                    <div className={styles.detailValue}>{certData.hospitalAddressEnglish}</div>
                                </div>
                                <div className={styles.detailCol}>
                                    <div className={styles.detailLabel}>हॉस्पिटलचा पूर्ण पत्ता</div>
                                    <div className={styles.detailValue}>{certData.hospitalAddressMarathi}</div>
                                </div>
                            </div>

                            <div className={styles.detailRow}>
                                <div className={styles.detailCol}>
                                    <div className={styles.detailLabel}>Hospital Owner Name(s)</div>
                                    <div className={styles.detailValue}>{certData.ownerNameEnglish}</div>
                                </div>
                                <div className={styles.detailCol}>
                                    <div className={styles.detailLabel}>हॉस्पिटलचे मालक नाव</div>
                                    <div className={styles.detailValue}>{certData.ownerNameMarathi}</div>
                                </div>
                            </div>
                        </div>

                        {/* Bed Capacity Section */}
                        <div className={styles.bedCapacitySection}>
                            <div className={styles.bedCapacityLabel}>Bed Capacity</div>
                            <div className={styles.bedCapacityTable}>
                                <div className={styles.bedCapacityRow}>
                                    <div className={styles.bedCapacityCol}>
                                        <div className={styles.bedCapacityColLabel}>FOR DELIVERY</div>
                                        <div className={styles.bedCapacityColValue}>—</div>
                                    </div>
                                    <div className={styles.bedCapacityCol}>
                                        <div className={styles.bedCapacityColLabel}>FOR OTHER PATIENTS</div>
                                        <div className={styles.bedCapacityColValue}>—</div>
                                    </div>
                                    <div className={styles.bedCapacityCol}>
                                        <div className={styles.bedCapacityColLabel}>TOTAL BEDS</div>
                                        <div className={styles.bedCapacityColValue}>{certData.totalBeds}</div>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Validity Section */}
                        <div className={styles.validitySection}>
                            <div className={styles.validityLabel}>Validity</div>
                            <div className={styles.validityTable}>
                                <div className={styles.validityRow}>
                                    <div className={styles.validityCol}>
                                        <div className={styles.validityColLabel}>VALID FROM</div>
                                        <div className={styles.validityColValue}>{certData.validFrom}</div>
                                    </div>
                                    <div className={styles.validityCol}>
                                        <div className={styles.validityColLabel}>VALID TILL</div>
                                        <div className={styles.validityColValue}>{certData.validTill}</div>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <hr className={styles.divider} />

                        {/* Footer with QR */}
                        <div className={styles.footer}>
                            <div className={styles.registrarLine}>
                                Medical Officer of Health<br />
                                Nashik Municipal Corporation
                            </div>
                            <div className={styles.qrBox}>
                                <QRCodeCanvas value={`CERT:${certData.certificateNo}|DATE:${certData.issueDate}`} size={100} />
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
