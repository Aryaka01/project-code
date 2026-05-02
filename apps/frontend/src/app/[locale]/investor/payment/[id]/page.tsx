"use client";

import { useEffect, useState, useRef } from "react";
import { useParams, useRouter } from "next/navigation";
import { Button } from "primereact/button";
import { Toast } from "primereact/toast";
import { ProgressSpinner } from "primereact/progressspinner";
import apiClient from "@/lib/api-client";

type PaymentDetails = {
  paymentId: number;
  amount: number;
  totalAmount: number;
  statusCode: string;
  bifurcationDetails: Array<{ name: string; amount: number }>;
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
      <div className="d-flex justify-content-center align-items-center" style={{ height: "60vh" }}>
        <ProgressSpinner />
      </div>
    );
  }

  if (!paymentDetails || paymentDetails.statusCode !== "P") {
    return (
      <div className="container mt-5">
        <Toast ref={toast} />
        <div className="alert alert-info">
          No pending payment found for this application.
        </div>
        <Button label="Back to Applications" onClick={() => router.push(`/${params?.locale || "en"}/investor/applications`)} />
      </div>
    );
  }

  return (
    <div className="container py-5">
      <Toast ref={toast} />
      <div className="row justify-content-center">
        <div className="col-12 col-md-8 col-lg-6">
          <div className="card shadow-sm border-0">
            <div className="card-header bg-primary text-white text-center py-3">
              <h4 className="mb-0 text-white">Payment Gateway Simulation</h4>
            </div>
            <div className="card-body p-4">
              <h5 className="mb-4">Payment Summary</h5>
              
              <div className="d-flex justify-content-between mb-2">
                <span className="text-muted">Application ID:</span>
                <span className="fw-bold">{applicationId}</span>
              </div>
              
              {paymentDetails.bifurcationDetails && paymentDetails.bifurcationDetails.length > 0 && (
                <div className="mb-3 mt-4">
                  <h6 className="text-muted border-bottom pb-2">Fee Breakdown</h6>
                  <ul className="list-group list-group-flush mb-3">
                    {paymentDetails.bifurcationDetails.map((bif, idx) => (
                      <li key={idx} className="list-group-item d-flex justify-content-between align-items-center px-0">
                        {bif.name}
                        <span>₹{bif.amount}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="d-flex justify-content-between align-items-center bg-light p-3 rounded mb-4">
                <span className="h5 mb-0">Total Amount Payable:</span>
                <span className="h4 text-primary mb-0 fw-bold">₹{paymentDetails.totalAmount}</span>
              </div>

              <div className="alert alert-warning small">
                <i className="pi pi-info-circle me-2"></i>
                This is a simulated payment gateway for demonstration purposes. Clicking the button below will immediately mark the fee as paid in the database.
              </div>

              <div className="d-grid mt-4">
                <Button 
                  label={submitting ? "Processing..." : `Pay ₹${paymentDetails.totalAmount}`}
                  icon={submitting ? "pi pi-spin pi-spinner" : "pi pi-check-circle"}
                  className="p-button-lg"
                  onClick={handleSimulatePayment}
                  disabled={submitting}
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
