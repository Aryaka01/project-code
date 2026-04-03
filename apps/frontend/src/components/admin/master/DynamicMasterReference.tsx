'use client';

import { useRef } from 'react';
import { Button } from 'primereact/button';
import { Toast } from 'primereact/toast';
import { Tag } from 'primereact/tag';
import { ProgressSpinner } from 'primereact/progressspinner';
import {
  useMasterReferenceStats,
  useMasterOrphans,
  useCleanupOrphans,
} from '@/hooks/master/useDynamicMaster';

export const DynamicMasterReference = () => {
  const toastRef = useRef<Toast>(null);
  const { data: stats, isLoading: statsLoading } = useMasterReferenceStats();
  const { data: orphans = [], isLoading: orphansLoading } = useMasterOrphans();
  const cleanupMutation = useCleanupOrphans();

  const handleCleanup = async () => {
    if (!confirm(`${orphans.length} orphan references cleanup karein?`)) return;
    try {
      const result = await cleanupMutation.mutateAsync();
      toastRef.current?.show({ severity: 'success', summary: 'Cleaned', detail: `${result.deleted} references deleted` });
    } catch {
      toastRef.current?.show({ severity: 'error', summary: 'Error', detail: 'Cleanup failed' });
    }
  };

  return (
    <div className="p-4">
      <Toast ref={toastRef} />
      <h1 className="h3 mb-1">Data References</h1>
      <p className="text-muted small mb-4">
        References auto-create ho jaate hain jab SELECT (MASTER source) column fill hota hai. Yeh page read-only hai — sirf verify aur cleanup karo.
      </p>

      {/* Stats */}
      <div className="row g-3 mb-4">
        <div className="col-md-3">
          <div className="card border-0 shadow-sm text-center p-3">
            {statsLoading ? <ProgressSpinner style={{ width: 32 }} /> : (
              <>
                <div className="fs-2 fw-bold text-primary">{stats?.total?.toLocaleString() ?? 0}</div>
                <div className="small text-muted">Total References</div>
              </>
            )}
          </div>
        </div>
        <div className="col-md-3">
          <div className="card border-0 shadow-sm text-center p-3">
            <div className="fs-2 fw-bold text-warning">{orphans.length}</div>
            <div className="small text-muted">Orphan References</div>
            {orphans.length > 0 && (
              <Button label="Cleanup" icon="pi pi-trash" severity="danger" size="small"
                className="mt-2" loading={cleanupMutation.isPending} onClick={handleCleanup} />
            )}
          </div>
        </div>
        <div className="col-md-6">
          <div className="card border-0 shadow-sm p-3">
            <div className="small fw-semibold text-muted mb-2 text-uppercase">By Column Key</div>
            {stats?.byColumnKey?.map((item: any) => (
              <div key={item.column_key} className="d-flex justify-content-between align-items-center border-bottom py-1 small">
                <code>{item.column_key}</code>
                <Tag value={item._count.column_key.toLocaleString()} severity="info" />
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Info box */}
      <div className="alert alert-info d-flex gap-2">
        <i className="pi pi-info-circle mt-1" />
        <div>
          <strong>Cascading Dropdown kaise kaam karta hai:</strong><br />
          Jab user State = "Uttarakhand" select karta hai →
          <code className="ms-1 bg-white px-1 rounded">GET /master/data/:districtMasterId/cascaded?parent_column_key=state_id&parent_data_id=:uttarakhandId</code>
          <br />→ Sirf Uttarakhand ke districts milenge dropdown mein.
        </div>
      </div>

      {/* Orphans table */}
      {orphans.length > 0 && (
        <div className="card border-0 shadow-sm">
          <div className="card-header bg-danger bg-opacity-10 d-flex justify-content-between align-items-center">
            <span className="fw-semibold text-danger">⚠ Orphan References ({orphans.length})</span>
            <Button label="Cleanup All" icon="pi pi-trash" severity="danger" size="small"
              loading={cleanupMutation.isPending} onClick={handleCleanup} />
          </div>
          <div className="table-responsive">
            <table className="table table-sm mb-0 small">
              <thead className="table-light">
                <tr>
                  <th>Ref ID</th>
                  <th>From Data</th>
                  <th>Column Key</th>
                  <th>To Data</th>
                </tr>
              </thead>
              <tbody>
                {orphans.map((o: any) => (
                  <tr key={o.id} className="table-warning">
                    <td><code>{String(o.id)}</code></td>
                    <td>
                      {o.fromData
                        ? <span>{JSON.stringify(o.fromData.data).slice(0, 40)}...</span>
                        : <Tag value="Deleted" severity="danger" />}
                    </td>
                    <td><code>{o.column_key}</code></td>
                    <td>
                      {o.toData
                        ? <span>{JSON.stringify(o.toData.data).slice(0, 40)}...</span>
                        : <Tag value="Deleted" severity="danger" />}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {!orphansLoading && orphans.length === 0 && (
        <div className="text-center py-5 text-success">
          <i className="pi pi-check-circle fs-2 mb-2 d-block" />
          <div className="fw-semibold">Sab references valid hain — no orphans!</div>
        </div>
      )}
    </div>
  );
};
