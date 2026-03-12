'use client';

import { useEffect, useState, useRef } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { useParams, useRouter, useSearchParams } from 'next/navigation'; // ✅ Import useSearchParams
import { Skeleton } from 'primereact/skeleton';
import { Toast } from 'primereact/toast';
import { FormRenderer } from '@/components/investor/FormRenderer';
import apiClient from '@/lib/api-client';

export default function ApplicationFormPage() {
    const params = useParams();
    const router = useRouter();
    const searchParams = useSearchParams(); // ✅ Get Query Params
    const toast = useRef<Toast>(null);
    useAuth();

    const serviceId = params?.serviceId as string;
    const formTypeId = params?.formTypeId as string;
    const locale = String(params?.locale || 'en');
    const cafId = searchParams?.get('cafId'); // ✅ Extract CAF ID

    const [config, setConfig] = useState<any>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [submissionId, setSubmissionId] = useState<number | null>(null);

    const pageTitle =
        config?.serviceName ||
        config?.service_name ||
        config?.service?.serviceName ||
        config?.service?.service_name ||
        config?.service?.name ||
        config?.service_title ||
        config?.formName ||
        'Application Form';

    useEffect(() => {
        if (!serviceId || !formTypeId) return;

        apiClient.get(`/investor/services/${serviceId}/form/${formTypeId}`, {
            params: { locale },
        })
            .then(res => setConfig(res.data))
            .catch(() => setError(true))
            .finally(() => setLoading(false));
    }, [serviceId, formTypeId, locale]);

    useEffect(() => {
        if (!serviceId || !formTypeId) return;
        apiClient.post('/investor/services/draft', {
            serviceId,
            formTypeId: Number(formTypeId),
            cafId: cafId || undefined,
        })
            .then((res) => setSubmissionId(Number(res?.data?.submissionId || 0) || null))
            .catch(() => setSubmissionId(null));
    }, [serviceId, formTypeId, cafId]);

    const handleSubmit = async (values: any, addMoreValues: any) => {
        setIsSubmitting(true);
        try {
            const formData = { fields: values, addMore: addMoreValues };

            // ✅ FIX: Send only the necessary data. The backend knows who the user is via the auth token!
            await apiClient.post('/investor/services/submit', {
                serviceId,
                formTypeId: Number(formTypeId),
                formData,
                cafId,
                submissionId: submissionId || undefined,
            });

            toast.current?.show({ severity: 'success', summary: 'Success', detail: 'Application submitted successfully!' });

            setTimeout(() => {
                router.push(`/${params?.locale ?? 'en'}/investor/applications`);
            }, 1500);

        } catch (e: any) {
            toast.current?.show({ severity: 'error', summary: 'Submission Failed', detail: e.message || 'Something went wrong' });
        } finally {
            setIsSubmitting(false);
        }
    };

    if (loading) return <div className="max-w mx-auto"><Skeleton height="400px" /></div>;
    if (error) return <div className="max-w mx-auto text-center text-red-500">Failed to load form configuration.</div>;

    return (
        <div className="max-w mx-auto">
            <Toast ref={toast} />
            <div className="mb-6">
                <h1 className="text-2xl font-bold text-gray-900">{pageTitle}</h1>
                <p className="text-gray-500 mt-1">
                    Fill out the form below to submit your application. Fields marked with <span style={{ color: '#dc2626' }}>*</span> are mandatory.
                </p>
            </div>
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
                <FormRenderer
                    config={config}
                    serviceId={serviceId}
                    submissionId={submissionId || undefined}
                    onSubmit={handleSubmit}
                    onCancel={() => router.back()}
                    isSubmitting={isSubmitting}
                />
            </div>
        </div>
    );
}
