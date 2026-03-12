'use client';

import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation'; // ✅ Added imports
import { Card } from 'primereact/card';
import { DataTable } from 'primereact/datatable';
import { Column } from 'primereact/column';
import { Tag } from 'primereact/tag';
import { Button } from 'primereact/button';
import { Skeleton } from 'primereact/skeleton';
import apiClient from '@/lib/api-client';

type SubmissionRow = {
  submissionId: string;
  serviceCode: string;
  serviceName: string;
  status: string;
  submittedOn: string;
};

export default function TrackApplicationsPage() {
  const router = useRouter(); // ✅ Initialized router
  const params = useParams(); // ✅ Initialized params

  const [submissions, setSubmissions] = useState<SubmissionRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchSubmissions();
  }, []);

  const fetchSubmissions = async () => {
    setLoading(true);
    try {
      const res = await apiClient.get('/investor/services/submissions');
      setSubmissions(res.data);
    } catch (error) {
      console.error('Failed to fetch submissions', error);
      setSubmissions([]);
    } finally {
      setLoading(false);
    }
  };

  // Helper to style the status badge beautifully
  const statusBodyTemplate = (rowData: SubmissionRow) => {
    switch (rowData.status) {
      case 'A': // Approved
        return <Tag severity="success" value="Approved" rounded />;
      case 'R': // Rejected
        return <Tag severity="danger" value="Rejected" rounded />;
      case 'P': // Pending
        return <Tag severity="warning" value="Pending" rounded />;
      case 'F': // Forwarded
        return <Tag severity="info" value="Processing" rounded />;
      default:
        return <Tag severity="secondary" value={rowData.status || 'Unknown'} rounded />;
    }
  };

  const dateBodyTemplate = (rowData: SubmissionRow) => {
    if (!rowData.submittedOn) return 'N/A';
    return new Date(rowData.submittedOn).toLocaleDateString('en-IN', {
      day: '2-digit', month: 'short', year: 'numeric'
    });
  };

  const actionBodyTemplate = (rowData: SubmissionRow) => {
    return (
      <div className="flex gap-2">
        <Button 
           icon="pi pi-eye" 
           rounded 
           text 
           severity="info" 
           tooltip="View Application" 
           onClick={() => router.push(`/${params?.locale ?? 'en'}/investor/applications/${rowData.submissionId}`)} 
        />
        {rowData.status === 'A' && (
          <Button 
             icon="pi pi-download" 
             rounded 
             text 
             severity="success" 
             tooltip="Download Certificate" 
          />
        )}
      </div>
    );
  };

  return (
    <div className="p-4">
      <Card title="Track Applications" subTitle="View the status of your submitted departmental services." className="shadow-sm">
        
        {loading ? (
           <Skeleton width="100%" height="300px" />
        ) : (
          <DataTable 
             value={submissions} 
             emptyMessage="You have not submitted any applications yet." 
             stripedRows 
             paginator 
             rows={10} 
             showGridlines
             className="mt-3"
          >
              <Column field="submissionId" header="App ID" style={{ width: '100px' }} />
              <Column field="serviceCode" header="Service Code" style={{ width: '120px' }} />
              <Column field="serviceName" header="Service Name" />
              <Column header="Submitted On" body={dateBodyTemplate} style={{ width: '150px' }} />
              <Column header="Status" body={statusBodyTemplate} style={{ width: '120px' }} />
              <Column header="Actions" body={actionBodyTemplate} style={{ width: '120px', textAlign: 'center' }} />
          </DataTable>
        )}

      </Card>
    </div>
  );
}