"use client";

import { useEffect, useState } from "react";
import { imgPath } from '@/lib/imgPath';
import { useParams, useRouter } from "next/navigation";
import { Button } from "primereact/button";
import { ProgressSpinner } from "primereact/progressspinner";
import apiClient from "@/lib/api-client";

export default function PaymentReceiptPage() {
  const params = useParams();
  const applicationId = Number(params?.id);
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<any>(null);

  useEffect(() => {
    if (!applicationId) return;

    // We fetch the payment details API which has all info
    apiClient
      .get(`/payment/details/${applicationId}`)
      .then((res) => {
        setData(res.data);
      })
      .catch((err) => {
        console.error(err);
      })
      .finally(() => {
        setLoading(false);
      });
  }, [applicationId]);

  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh' }}>
        <ProgressSpinner />
      </div>
    );
  }

  if (!data || data.statusCode !== "S") {
    return (
      <div style={{ textAlign: 'center', padding: '50px' }}>
        <h2>No successful payment found for this application.</h2>
        <Button label="Back" onClick={() => router.back()} />
      </div>
    );
  }

  const handlePrint = () => {
    window.print();
  };

  // Format date correctly
  const formatDate = (dateStr: string) => {
    if (!dateStr) return '';
    try {
      const d = new Date(dateStr);
      const dd = String(d.getDate()).padStart(2, '0');
      const mm = String(d.getMonth() + 1).padStart(2, '0');
      const yyyy = d.getFullYear();
      return `${dd}/${mm}/${yyyy}`;
    } catch {
      return dateStr;
    }
  };

  // Extract from officerData if needed, else fallback
  const applicantName = data.officerData?.['Applicant Name'] || data.officerData?.applicant_name || 'N/A';
  const email = data.officerData?.['Email ID'] || data.officerData?.email || 'N/A';
  const contact = data.officerData?.['Contact Number'] || data.officerData?.contact || 'N/A';
  const division = data.officerData?.Division || data.officerData?.division || 'Nashik Road';

  return (
    <div style={{ minHeight: '100vh', background: '#f3f4f6', padding: '20px 0' }}>
      <div className="print-controls" style={{ maxWidth: '800px', margin: '0 auto 20px', display: 'flex', justifyContent: 'space-between' }}>
        <Button icon="pi pi-arrow-left" label="Back" className="p-button-outlined bg-white" onClick={() => router.back()} />
        <Button icon="pi pi-print" label="Download / Print Receipt" onClick={handlePrint} />
      </div>

      <style dangerouslySetInnerHTML={{__html: `
        @media print {
          body * {
            visibility: hidden;
          }
          .receipt-container, .receipt-container * {
            visibility: visible;
          }
          .receipt-container {
            position: absolute;
            left: 0;
            top: 0;
            width: 100%;
            margin: 0 !important;
            padding: 0 !important;
            box-shadow: none !important;
          }
          .print-controls {
            display: none !important;
          }
        }
        
        .receipt-table {
          width: 100%;
          border-collapse: collapse;
          margin-bottom: 24px;
        }
        .receipt-table td {
          padding: 12px 16px;
          border: 1px solid #fff;
          font-size: 14px;
        }
        .receipt-table td:nth-child(odd) {
          background-color: #f8f9fa;
          font-weight: 600;
          color: #374151;
          width: 25%;
        }
        .receipt-table td:nth-child(even) {
          background-color: #f8f9fa;
          color: #111827;
          width: 25%;
        }
      `}} />

      <div className="receipt-container" style={{ 
        maxWidth: '800px', 
        margin: '0 auto', 
        background: '#fff', 
        padding: '40px', 
        boxShadow: '0 4px 6px rgba(0,0,0,0.1)',
        fontFamily: 'Arial, sans-serif'
      }}>
        
        {/* Header logos */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '20px' }}>
          {/* Left Logo (NMC logo) */}
          <img src={imgPath('/img/nmc_certificate_imgs/nmc-logo.png')} alt="NMC Logo" style={{ width: 80, height: 80, objectFit: 'contain' }} />
          
          {/* Center Ashoka Emblem */}
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
             <img src={imgPath('/img/nmc_certificate_imgs/ashok-stamb.png')} alt="Satyameva Jayate" style={{ height: 60, marginBottom: 10 }} />
             <div style={{ textAlign: 'center' }}>
               <div style={{ fontWeight: 'bold', fontSize: '16px', letterSpacing: '0.5px' }}>GOVERNMENT OF MAHARASHTRA</div>
               <div style={{ fontSize: '14px', marginTop: '4px' }}>NASHIK MUNICIPAL CORPORATION</div>
             </div>
          </div>
          
          {/* Right Logo (Maharashtra seal) */}
          <img src={imgPath('/img/nmc_certificate_imgs/maharashtra-logo.png')} alt="Maharashtra Seal" style={{ width: 80, height: 80, objectFit: 'contain' }} />
        </div>

        {/* Date & Receipt Number */}
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '14px', fontWeight: 'bold', marginBottom: '24px' }}>
          <div>Date: {formatDate(data.created)}</div>
          <div>Receipt Number: {String(data.paymentId).padStart(7, '0')}</div>
        </div>

        <h3 style={{ textAlign: 'center', fontSize: '16px', fontWeight: 'bold', margin: '20px 0 24px 0' }}>Payment Receipt</h3>

        <table className="receipt-table">
          <tbody>
            <tr>
              <td>Applicant Name</td>
              <td>{applicantName}</td>
              <td>Application Number</td>
              <td>{data.applicationNumber}</td>
            </tr>
            <tr>
              <td>Email ID</td>
              <td>{email}</td>
              <td>Contact Number</td>
              <td>{contact}</td>
            </tr>
            <tr>
              <td>Division</td>
              <td>{division}</td>
              <td>Service Type</td>
              <td>{data.serviceName}</td>
            </tr>
          </tbody>
        </table>

        <h3 style={{ fontSize: '14px', fontWeight: 'bold', margin: '24px 0 12px 0' }}>Payment Details</h3>
        
        <table className="receipt-table">
          <tbody>
            <tr>
              <td>Payment Mode</td>
              <td>Online</td>
              <td>Transaction ID</td>
              <td>{data.txnId || data.transactionId || 'N/A'}</td>
            </tr>
            <tr>
              <td>Payment Amount</td>
              <td>₹ {data.totalAmount}</td>
              <td>Payment Date</td>
              <td>{formatDate(data.created)}</td>
            </tr>
          </tbody>
        </table>

        {/* Note section */}
        <div style={{ marginTop: '40px', fontSize: '13px', lineHeight: '1.6' }}>
          <div style={{ fontWeight: 'bold', marginBottom: '8px' }}>Note:</div>
          <ul style={{ margin: 0, paddingLeft: '20px', color: '#374151' }}>
            <li>This is a system-generated receipt and does not require a physical signature.</li>
            <li>Valid only for Nashik Municipal Corporation transactions.</li>
            <li>If the fee is not charged or is refunded for any reason, this receipt will be automatically cancelled.</li>
          </ul>
        </div>

      </div>
    </div>
  );
}
