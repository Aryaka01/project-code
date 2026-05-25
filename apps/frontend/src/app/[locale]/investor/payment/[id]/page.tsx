"use client";

import { useEffect, useState, useRef } from "react";
import { useParams, useRouter } from "next/navigation";
import { Toast } from "primereact/toast";
import { ProgressSpinner } from "primereact/progressspinner";
import { Button } from "primereact/button";
import apiClient from "@/lib/api-client";

type PaymentDetails = {
  paymentId: number;
  amount: number;
  totalAmount: number;
  statusCode: string;
  serviceName: string;
  applicationNumber: string;
  bifurcationDetails: Array<{ name: string; amount: number }>;
  officerData?: Record<string, any>;
};

export default function SimulatePaymentPage() {
  const router = useRouter();
  const params = useParams();
  const toast = useRef<Toast>(null);
  const applicationId = Number(params?.id);

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [paymentDetails, setPaymentDetails] = useState<PaymentDetails | null>(null);

  useEffect(() => {
    if (!applicationId) return;
    
    apiClient
      .get(`/payment/details/${applicationId}`)
      .then((res) => {
        setPaymentDetails(res.data);
      })
      .catch((err) => {
        toast.current?.show({
          severity: "error",
          summary: "Error",
          detail: err?.response?.data?.message || "Failed to load payment details",
        });
      })
      .finally(() => {
        setLoading(false);
      });
  }, [applicationId]);

  const handleSimulatePayment = async () => {
    setSubmitting(true);
    try {
      await apiClient.post("/payment/simulate", { applicationId });
      toast.current?.show({
        severity: "success",
        summary: "Success",
        detail: "Payment successful. The application has been updated.",
      });
      setTimeout(() => {
        router.push(`/${params?.locale || "en"}/investor/applications`);
      }, 1500);
    } catch (err: any) {
      toast.current?.show({
        severity: "error",
        summary: "Error",
        detail: err?.response?.data?.message || "Payment simulation failed",
      });
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '60vh' }}>
        <ProgressSpinner strokeWidth="4" />
      </div>
    );
  }

  if (!paymentDetails || paymentDetails.statusCode !== "P") {
    return (
      <div style={{ padding: '3rem 1rem', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
        <Toast ref={toast} />
        <div style={{ background: '#fff', padding: '3rem', borderRadius: '12px', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.1)', width: '100%', maxWidth: '500px', textAlign: 'center', border: '1px solid #e5e7eb' }}>
          <i className="pi pi-info-circle" style={{ color: '#3b82f6', fontSize: '3rem', marginBottom: '1rem' }}></i>
          <h2 style={{ color: '#111827', fontWeight: 600, marginBottom: '0.5rem' }}>No Pending Payment</h2>
          <p style={{ color: '#4b5563', lineHeight: 1.6, marginBottom: '2rem' }}>
            We couldn't find any pending payment for this application. It might have been already paid or not yet generated.
          </p>
          <Button 
            label="Back to Applications" 
            icon="pi pi-arrow-left" 
            className="p-button-outlined"
            onClick={() => router.push(`/${params?.locale || "en"}/investor/applications`)} 
          />
        </div>
      </div>
    );
  }

  const officerEntries = Object.entries(paymentDetails.officerData || {}).filter(([k, v]) => 
    v && typeof v === 'string' && !k.startsWith('_') && k !== 'officer_comment'
  );

  const feeLine = paymentDetails.bifurcationDetails?.[0] || {
    name: 'Primary Registration Fee',
    amount: paymentDetails.amount || paymentDetails.totalAmount || 0,
  };
  const lateFeeLine = paymentDetails.bifurcationDetails?.[1];
  const totalAmount = paymentDetails.totalAmount || (feeLine.amount + (lateFeeLine?.amount || 0));

  return (
    <div className="payment-page-wrapper">
      <Toast ref={toast} />
      
      <div className="payment-card">
        <h2 className="payment-title">Payment Details</h2>

        <div className="details-grid">
          <div className="detail-item text-left">
            <span className="detail-label">Application ID</span>
            <span className="detail-value">{paymentDetails.applicationNumber || 'N/A'}</span>
          </div>
          <div className="detail-item text-center">
            <span className="detail-label">Mobile Number</span>
            <span className="detail-value">{officerEntries.find(([k]) => k.toLowerCase().includes('mobile') || k.toLowerCase().includes('phone'))?.[1] || 'N/A'}</span>
          </div>
          <div className="detail-item text-right">
            <span className="detail-label">Applicant Name</span>
            <span className="detail-value">{officerEntries.find(([k]) => k.toLowerCase().includes('name'))?.[1] || 'N/A'}</span>
          </div>
        </div>

        <div className="fee-box">
          <div className="fee-row">
            <span>{feeLine.name}</span>
            <span>₹ {feeLine.amount?.toLocaleString()}</span>
          </div>
          {lateFeeLine && lateFeeLine.amount > 0 && (
            <div className="fee-row">
              <span>{lateFeeLine.name}</span>
              <span>₹ {lateFeeLine.amount?.toLocaleString()}</span>
            </div>
          )}
          <div className="fee-row total-row">
            <span className="total-label">Total Amount Due</span>
            <span className="total-amount">₹ {totalAmount?.toLocaleString()}</span>
          </div>
          
          <button 
            className={`btn-pay ${submitting ? 'processing' : ''}`}
            onClick={handleSimulatePayment} 
            disabled={submitting}
          >
            {submitting ? 'Processing...' : 'Pay Now'}
          </button>
        </div>
      </div>

      <style jsx>{`
        * {
          box-sizing: border-box;
          font-family: 'Inter', 'Roboto', sans-serif;
        }

        .payment-page-wrapper {
          min-height: calc(100vh - 80px);
          background: #fdfdfd;
          display: flex;
          justify-content: center;
          align-items: flex-start;
          padding: 4rem 1rem;
        }

        .payment-card {
          width: 100%;
          max-width: 800px;
          background: #f4f4f4;
          border: 1px solid #d1d5db;
          border-radius: 12px;
          padding: 2.5rem;
          box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.05);
        }

        .payment-title {
          color: #7f1d1d;
          font-size: 1.5rem;
          font-weight: 700;
          margin: 0 0 2rem 0;
        }

        .details-grid {
          display: grid;
          grid-template-columns: 1fr 1fr 1fr;
          margin-bottom: 2rem;
        }

        .detail-item {
          display: flex;
          flex-direction: column;
          gap: 6px;
        }

        .text-left { text-align: left; }
        .text-center { text-align: center; }
        .text-right { text-align: right; }

        .detail-label {
          color: #6b7280;
          font-size: 0.95rem;
          font-weight: 500;
        }

        .detail-value {
          color: #7f1d1d;
          font-size: 1.05rem;
          font-weight: 700;
        }

        .fee-box {
          background: #e5e7eb;
          border: 1px solid #9ca3af;
          border-radius: 8px;
          padding: 1.5rem 1.5rem;
        }

        .fee-row {
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding: 12px 0;
          border-bottom: 1px solid #d1d5db;
          color: #374151;
          font-size: 1.05rem;
          font-weight: 500;
        }

        .fee-row:last-of-type:not(.total-row) {
          border-bottom: 1px solid #d1d5db;
        }

        .total-row {
          border-bottom: none;
          padding-top: 1.5rem;
          margin-bottom: 1.5rem;
          padding-bottom: 0;
        }

        .total-label, .total-amount {
          color: #7f1d1d;
          font-size: 1.1rem;
          font-weight: 700;
        }

        .btn-pay {
          background: #7f1d1d;
          color: white;
          border: none;
          padding: 0.85rem 1.75rem;
          border-radius: 6px;
          font-size: 1rem;
          font-weight: 600;
          cursor: pointer;
          transition: background 0.2s;
          display: inline-block;
        }

        .btn-pay:hover:not(:disabled) {
          background: #991b1b;
        }

        .btn-pay.processing {
          background: #9ca3af;
          cursor: not-allowed;
        }

        @media (max-width: 640px) {
          .details-grid { 
            grid-template-columns: 1fr; 
            gap: 1.5rem; 
          }
          .text-left, .text-center, .text-right {
            text-align: left;
          }
          .payment-card { padding: 1.5rem; }
          .fee-box { padding: 1rem; }
        }
      `}</style>
    </div>
  );
}
