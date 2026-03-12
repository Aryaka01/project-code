'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { Card } from 'primereact/card';
import { Skeleton } from 'primereact/skeleton';
import { Tag } from 'primereact/tag';
import { Button } from 'primereact/button';
import { FormRenderer } from '@/components/investor/FormRenderer';
import apiClient from '@/lib/api-client';

export default function ViewApplicationPage() {
    const params = useParams();
    const router = useRouter();
    const submissionId = params?.submissionId as string;

    const [data, setData] = useState<any>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(false);

    useEffect(() => {
        if(!submissionId) return;

        apiClient.get(`/investor/services/submissions/${submissionId}`)
            .then(res => setData(res.data))
            .catch(() => setError(true))
            .finally(() => setLoading(false));
    }, [submissionId]);

    if (loading) return <div className="p-5"><Skeleton height="400px" /></div>;
    if (error || !data) return <div className="p-5 text-center text-red-500">Failed to load application details.</div>;

    const getStatusTag = (status: string) => {
        switch (status) {
          case 'A': return <Tag severity="success" value="Approved" />;
          case 'R': return <Tag severity="danger" value="Rejected" />;
          case 'P': return <Tag severity="warning" value="Pending" />;
          case 'F': return <Tag severity="info" value="Processing" />;
          default: return <Tag severity="secondary" value={status} />;
        }
    };

    return (
        <div className="p-4 max-w-6xl mx-auto">
            <div className="mb-3 d-flex justify-content-between align-items-center">
                 <Button label="Back to List" icon="pi pi-arrow-left" text onClick={() => router.back()} />
                 {getStatusTag(data.status)}
            </div>

            <Card title={data.config?.formName || `Application #${data.submissionId}`} className="shadow-sm">
                {data.config ? (
                    <FormRenderer 
                        config={data.config} 
                        initialData={data.formData} 
                        readOnly={true} // ✅ Forces the form into View Mode
                        onCancel={() => router.back()}
                        onSubmit={() => router.back()} // 'Finish' button acts as close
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