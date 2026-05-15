'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { Card } from 'primereact/card';
import { Skeleton } from 'primereact/skeleton';
import { Tag } from 'primereact/tag';
import { Button } from 'primereact/button';
import { FormRenderer } from '@/components/investor/FormRenderer';
import apiClient from '@/lib/api-client';

const EDITABLE_STATUSES = new Set(['I', 'DP', 'H', 'PD']);

export default function ViewApplicationPage() {
    const params       = useParams();
    const router       = useRouter();
    const searchParams = useSearchParams();
    const submissionId = params?.submissionId as string;
    const editParam    = searchParams?.get('edit') === 'true';

    const [data, setData]       = useState<any>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError]     = useState(false);

    useEffect(() => {
        if (!submissionId) return;
        apiClient.get(`/investor/services/submissions/${submissionId}`)
            .then(res => setData(res.data))
            .catch(() => setError(true))
            .finally(() => setLoading(false));
    }, [submissionId]);

    if (loading) return <div className="p-5"><Skeleton height="400px" /></div>;
    if (error || !data) return <div className="p-5 text-center text-red-500">Failed to load application details.</div>;

    const statusCode = String(data.status || '').toUpperCase();
    const canEdit    = EDITABLE_STATUSES.has(statusCode);
    const isEditMode = canEdit && editParam;
    const appointmentInfo = data.appointmentInfo;
    const isPendingPayment = statusCode === 'PD';

    const getStatusTag = (status: string) => {
        switch (status) {
            case 'A':  return <Tag severity="success"  value="Approved"    />;
            case 'R':  return <Tag severity="danger"   value="Rejected"    />;
            case 'P':  return <Tag severity="warning"  value="Pending"     />;
            case 'F':  return <Tag severity="info"     value="Processing"  />;
            case 'H':  return <Tag severity="warning"  value="Reverted"    />;
            case 'I':  return <Tag severity="secondary" value="Incomplete" />;
            case 'DP': return <Tag severity="secondary" value="Draft"      />;
            case 'PD': return <Tag severity="warning"  value="Pending Docs"/>;
            default:   return <Tag severity="secondary" value={status}     />;
        }
    };

    // Format ISO date strings → dd-mm-yyyy (or dd-mm-yyyy HH:MM for datetimes)
    const formatValue = (value: string): string => {
        const isoDate = /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2})?/.exec(value);
        if (isoDate) {
            const d = new Date(value);
            if (!isNaN(d.getTime())) {
                const dd = String(d.getDate()).padStart(2, '0');
                const mm = String(d.getMonth() + 1).padStart(2, '0');
                const yyyy = d.getFullYear();
                if (value.includes('T')) {
                    const hh = String(d.getHours()).padStart(2, '0');
                    const min = String(d.getMinutes()).padStart(2, '0');
                    return `${dd}-${mm}-${yyyy} ${hh}:${min}`;
                }
                return `${dd}-${mm}-${yyyy}`;
            }
        }
        return value;
    };

    return (
        <div className="p-4 max-w-6xl mx-auto">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1rem', flexWrap: 'wrap', gap: 8 }}>
                <Button label="Back to List" icon="pi pi-arrow-left" text onClick={() => router.back()} />
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    {getStatusTag(statusCode)}
                    {canEdit && !isEditMode && (
                        <Button
                            label="Edit & Resubmit"
                            icon="pi pi-pencil"
                            size="small"
                            severity="warning"
                            onClick={() => router.push(`?edit=true`)}
                        />
                    )}
                    {isEditMode && (
                        <Button
                            label="View Only"
                            icon="pi pi-eye"
                            size="small"
                            severity="secondary"
                            outlined
                            onClick={() => router.push(`?edit=false`)}
                        />
                    )}
                </div>
            </div>

            {/* Appointment Details Card */}
            {appointmentInfo && (
                <div style={{
                    background: '#f0f9ff',
                    padding: '1.25rem',
                    borderRadius: '12px',
                    border: '1px solid #bae6fd',
                    marginBottom: '1.25rem',
                }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 12 }}>
                        <div style={{ flex: 1 }}>
                            <h3 style={{
                                fontSize: '0.9rem',
                                fontWeight: 700,
                                color: '#0369a1',
                                textTransform: 'uppercase',
                                marginBottom: '0.75rem',
                                marginTop: 0,
                                display: 'flex',
                                alignItems: 'center',
                                gap: 8,
                            }}>
                                <i className="pi pi-calendar" style={{ fontSize: '1rem' }} />
                                Appointment Details
                            </h3>
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                                {Object.entries(appointmentInfo.fields).map(([label, value]) => (
                                    <div key={label}>
                                        <span style={{ display: 'block', fontSize: '0.75rem', color: '#0ea5e9', fontWeight: 600 }}>{label}</span>
                                        <strong style={{ fontSize: '0.9rem', color: '#0f172a' }}>{formatValue(String(value))}</strong>
                                    </div>
                                ))}
                            </div>
                        </div>
                        {isPendingPayment && (
                            <Button
                                label="Proceed to Payment"
                                icon="pi pi-wallet"
                                severity="warning"
                                style={{
                                    fontWeight: 700,
                                    borderRadius: '8px',
                                    whiteSpace: 'nowrap',
                                }}
                                onClick={() => router.push(`/${params?.locale ?? 'en'}/investor/payment/${submissionId}`)}
                            />
                        )}
                    </div>
                    {isPendingPayment && (
                        <div style={{
                            marginTop: '0.75rem',
                            background: '#fffbeb',
                            borderLeft: '4px solid #f59e0b',
                            padding: '0.65rem 0.75rem',
                            borderRadius: '0 6px 6px 0',
                            fontSize: '0.82rem',
                            color: '#92400e',
                            lineHeight: 1.5,
                        }}>
                            <i className="pi pi-exclamation-triangle" style={{ marginRight: 6 }} />
                            <strong>Payment Pending:</strong> A payment demand has been generated. Please complete the payment to proceed with your application.
                        </div>
                    )}
                </div>
            )}

            <Card title={`${isEditMode ? '✏️ Edit — ' : ''}${data.config?.formName || `Application #${data.submissionId}`}`} className="shadow-sm">
                {data.config ? (
                    <FormRenderer
                        config={data.config}
                        initialData={data.formData}
                        readOnly={!isEditMode}
                        onCancel={() => router.back()}
                        onSubmit={() => router.back()}
                    />
                ) : (
                    <div className="text-center text-muted p-5">
                        <i className="pi pi-file-excel text-4xl mb-3"></i>
                        <p>No Form Builder configuration found for this legacy application.</p>
                    </div>
                )}
            </Card>
        </div>
    );
}