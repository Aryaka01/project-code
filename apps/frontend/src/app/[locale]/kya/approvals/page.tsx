'use client';

import { useState, useMemo, useEffect } from 'react';
import { useSearchParams } from 'next/navigation';
import { Download, Search } from 'lucide-react';
import { CgFileDocument } from 'react-icons/cg';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

const stageNames: Record<string, string> = {
    'Pre establishment': 'Pre-establishment',
    'Operational': 'Operational',
    'Post operational': 'Post-operational',
};

const DEMO_DATA = [
    {
        id: 1,
        kya_reference_id: 'KYA-LA-001',
        service_name: 'Factory License',
        department: 'Labour',
        service_category: 'Pre establishment',
        is_central_govt_service: 'N',
        timeline: 7,
        steps: 3,
        list_of_required_documents: 'PAN, Building Plan',
        document_link: 'https://example.com/documents/factory-license-docs.pdf',
        fee_structure_document: 'https://example.com/documents/factory-license-fees.pdf',
        legal_provision: 'Factories Act, Sec. 6',
    },
    {
        id: 2,
        kya_reference_id: 'KYA-EC-002',
        service_name: 'Consent to Establish',
        department: 'Environment',
        service_category: 'Pre establishment',
        is_central_govt_service: 'N',
        timeline: 13,
        steps: 5,
        list_of_required_documents: 'EIA, Report, Site Plan',
        document_link: 'https://example.com/documents/consent-establish-docs.pdf',
        fee_structure_document: 'https://example.com/documents/consent-establish-fees.pdf',
        legal_provision: 'Water Act, Sec. 25',
    },
    {
        id: 3,
        kya_reference_id: 'KYA-IL-003',
        service_name: 'Industrial License',
        department: 'Industries',
        service_category: 'Operational',
        is_central_govt_service: 'N',
        timeline: 45,
        steps: 4,
        list_of_required_documents: 'Technical Details, Clearances',
        document_link: 'https://example.com/documents/industrial-license-docs.pdf',
        fee_structure_document: 'https://example.com/documents/industrial-license-fees.pdf',
        legal_provision: 'Industries Act, Sec. 12',
    },
    {
        id: 4,
        kya_reference_id: 'KYA-LC-004',
        service_name: 'Labor Compliance Filing',
        department: 'Labour',
        service_category: 'Operational',
        is_central_govt_service: 'Y',
        timeline: 15,
        steps: 2,
        list_of_required_documents: 'Employee Details, Payroll',
        document_link: 'https://example.com/documents/labor-compliance-docs.pdf',
        fee_structure_document: null,
        legal_provision: 'Labor Code, Sec. 2.1',
    },
    {
        id: 5,
        kya_reference_id: 'KYA-BC-005',
        service_name: 'Building Completion Certificate',
        department: 'Municipal',
        service_category: 'Post operational',
        is_central_govt_service: 'N',
        timeline: 60,
        steps: 6,
        list_of_required_documents: 'Building Drawings, Inspection Report',
        document_link: 'https://example.com/documents/building-completion-docs.pdf',
        fee_structure_document: 'https://example.com/documents/building-completion-fees.pdf',
        legal_provision: 'Building Code, Sec. 45',
    },
    {
        id: 6,
        kya_reference_id: 'KYA-AR-006',
        service_name: 'Annual Return Filing',
        department: 'Corporate Affairs',
        service_category: 'Post operational',
        is_central_govt_service: 'Y',
        timeline: 30,
        steps: 3,
        list_of_required_documents: 'Financial Statements, Board Minutes',
        document_link: 'https://example.com/documents/annual-return-docs.pdf',
        fee_structure_document: 'https://example.com/documents/annual-return-fees.pdf',
        legal_provision: 'Companies Act, Sec. 92',
    },
];

export default function KyaApprovalsPage() {
    const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';
    const searchParams = useSearchParams();

    const [approvals, setApprovals] = useState<any[]>([]);
    const [timeline, setTimeline] = useState('');
    const [referenceId, setReferenceId] = useState('KYA-GUEST-001');
    const [loading, setLoading] = useState(false);
    const [selectedStage, setSelectedStage] = useState<string | null>(null);
    const [searchQuery, setSearchQuery] = useState('');

    // Decode service IDs from URL
    const approvalIds = useMemo(() => {
        const encoded = searchParams.get('data');
        try {
            return encoded ? JSON.parse(encoded) : [];
        } catch {
            return [];
        }
    }, [searchParams]);

    useEffect(() => {
        const now = new Date();
        const formattedTimestamp =
            now.toLocaleDateString('en-GB') + ' at ' + now.toLocaleTimeString('en-GB');
        setTimeline(formattedTimestamp);

        // Use demo data if no approval IDs provided
        if (!approvalIds || approvalIds.length === 0) {
            setApprovals(DEMO_DATA);
            return;
        }

        async function fetchData() {
            setLoading(true);
            try {
                const serviceUrl = `${API_URL}/kya/service-details/byids`;
                const payload = { service_ids: approvalIds };

                const res = await fetch(serviceUrl, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(payload),
                });

                if (!res.ok) throw new Error('Failed to fetch services');

                const data = await res.json();
                setApprovals(data);
            } catch (err) {
                console.error('API Error:', err);
            } finally {
                setLoading(false);
            }
        }

        fetchData();
    }, [approvalIds, API_URL]);

    const groupedApprovals = useMemo(() => {
        return approvals.reduce((acc, currentItem) => {
            const stageStr = currentItem.service_category || 'Unknown';
            if (!acc[stageStr]) acc[stageStr] = [];
            acc[stageStr].push(currentItem);
            return acc;
        }, {} as Record<string, typeof approvals>);
    }, [approvals]);

    const sortedStages = Object.keys(groupedApprovals).sort(
        (a, b) => Number(b) - Number(a)
    );

    // Filter approvals by search query
    const filteredApprovals = useMemo(() => {
        let filtered = approvals;
        if (selectedStage) {
            filtered = filtered.filter(item => item.service_category === selectedStage);
        }
        if (searchQuery.trim()) {
            const q = searchQuery.toLowerCase();
            filtered = filtered.filter(item =>
                (item.service_name || '').toLowerCase().includes(q) ||
                (item.department || '').toLowerCase().includes(q) ||
                (item.kya_reference_id || '').toLowerCase().includes(q) ||
                (item.service_category || '').toLowerCase().includes(q) ||
                (item.legal_provision || '').toLowerCase().includes(q)
            );
        }
        return filtered;
    }, [approvals, selectedStage, searchQuery]);

    const handleDownload = () => {
        const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
        const pageWidth = doc.internal.pageSize.width;
        const pageHeight = doc.internal.pageSize.height;

        // ── Title ──
        doc.setFontSize(18);
        doc.setFont('helvetica', 'bold');
        doc.text('Know Your Approvals (KYA) Report', 14, 18);

        // Subtitle info
        doc.setFontSize(10);
        doc.setFont('helvetica', 'normal');
        doc.text(`Reference ID: ${referenceId}`, 14, 26);
        doc.text(`Generated on: ${timeline}`, 14, 31);
        doc.text(`Total Approvals: ${filteredApprovals.length}`, 14, 36);

        let currentY = 42;

        // ── Section 1: Question & Answer Summary ──
        let qaSummary: { question: string; answer: string }[] = [];
        try {
            const stored = sessionStorage.getItem('kya_qa_summary');
            if (stored) qaSummary = JSON.parse(stored);
        } catch { /* ignore */ }

        if (qaSummary.length > 0) {
            doc.setFontSize(13);
            doc.setFont('helvetica', 'bold');
            doc.setTextColor(41, 128, 185);
            doc.text('Section 1: Your KYA Questionnaire Responses', 14, currentY);
            doc.setTextColor(0, 0, 0);
            currentY += 4;

            const qaTableData = qaSummary.map((qa, idx) => [
                idx + 1,
                qa.question,
                qa.answer,
            ]);

            autoTable(doc, {
                startY: currentY,
                head: [['#', 'Question', 'Your Answer']],
                body: qaTableData,
                styles: { fontSize: 8, cellPadding: 3 },
                headStyles: { fillColor: [52, 152, 219], textColor: 255, fontStyle: 'bold', fontSize: 9 },
                alternateRowStyles: { fillColor: [235, 245, 255] },
                columnStyles: {
                    0: { cellWidth: 10 },
                    1: { cellWidth: 150 },
                    2: { cellWidth: 100 },
                },
                margin: { left: 14, right: 14 },
            });

            currentY = (doc as any).lastAutoTable.finalY + 10;
        }

        // ── Section 2: Approvals Table ──
        doc.setFontSize(13);
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(41, 128, 185);
        doc.text(`Section ${qaSummary.length > 0 ? '2' : '1'}: Required Approvals & Compliances`, 14, currentY);
        doc.setTextColor(0, 0, 0);
        currentY += 4;

        const tableData = filteredApprovals.map((item, idx) => [
            idx + 1,
            item.kya_reference_id || 'NA',
            item.service_name || 'NA',
            item.department || 'NA',
            item.is_central_govt_service === 'Y' ? 'Central' : 'State',
            stageNames[item.service_category] || item.service_category || 'NA',
            item.timeline ? `${item.timeline} Days` : 'NA',
            item.steps || 'NA',
            item.fee_structure_document || 'NA',
            item.legal_provision || 'NA',
        ]);

        autoTable(doc, {
            startY: currentY,
            head: [['#', 'KYA Ref ID', 'Approval Name', 'Department', 'State/Central', 'Stage', 'SLA', 'Steps', 'Fee', 'Legal Provision']],
            body: tableData,
            styles: { fontSize: 7, cellPadding: 2 },
            headStyles: { fillColor: [41, 128, 185], textColor: 255, fontStyle: 'bold', fontSize: 8 },
            alternateRowStyles: { fillColor: [245, 247, 250] },
            columnStyles: {
                0: { cellWidth: 8 },
                1: { cellWidth: 22 },
                2: { cellWidth: 55 },
                3: { cellWidth: 35 },
                4: { cellWidth: 18 },
                5: { cellWidth: 25 },
                6: { cellWidth: 18 },
                7: { cellWidth: 12 },
                8: { cellWidth: 25 },
                9: { cellWidth: 40 },
            },
            margin: { left: 14, right: 14 },
        });

        // ── Disclaimer Section ──
        const disclaimerY = (doc as any).lastAutoTable.finalY + 12;

        // Check if disclaimer fits on current page, otherwise add new page
        if (disclaimerY + 30 > pageHeight) {
            doc.addPage();
            currentY = 20;
        } else {
            currentY = disclaimerY;
        }

        // Disclaimer box
        doc.setDrawColor(200, 150, 50);
        doc.setFillColor(255, 248, 225);
        doc.roundedRect(14, currentY, pageWidth - 28, 28, 2, 2, 'FD');

        doc.setFontSize(9);
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(133, 100, 4);
        doc.text('⚠ Disclaimer', 18, currentY + 6);

        doc.setFontSize(7);
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(80, 60, 0);
        const disclaimerText = `This search result, generated from the Know Your Approvals (KYA) module on ${timeline} (KYA Reference ID: ${referenceId}), reflects the indicative list of applicable approvals and compliances as per the notified laws and regulations of the Government of ${process.env.NEXT_PUBLIC_STATE_NAME || 'Uttarakhand'}, based on the information provided by the applicant.`;
        const disclaimerNote = 'This is an indicative list and may vary based on specific project requirements and regulatory updates. The applicant is advised to verify the latest requirements with the respective departments.';

        doc.text(doc.splitTextToSize(disclaimerText, pageWidth - 36), 18, currentY + 11);
        doc.setFont('helvetica', 'italic');
        doc.text(doc.splitTextToSize(disclaimerNote, pageWidth - 36), 18, currentY + 21);

        doc.setTextColor(0, 0, 0);

        doc.save(`KYA-Report-${referenceId}.pdf`);
    };

    const openDocument = (documentLink: string | null) => {
        if (!documentLink) return;
        window.open(documentLink, '_blank');
    };

    const getSLAColor = (days: number | string) => {
        console.log('Calculating SLA color for days:', days);
        if (days === 'NA' || !days) return { color: 'inherit' };
        const numDays = typeof days === 'string' ? parseInt(days, 10) : days;
        if (numDays <= 7) return { backgroundColor: '#d4edda', color: '#155724' };
        if (numDays <= 14) return { backgroundColor: '#fff3cd', color: '#856404' };
        return { backgroundColor: '#f8d7da', color: '#721c24' };
    };

    if (loading && approvals.length === 0) {
        return (
            <div style={{ paddingTop: '150px' }}>
                <div className="text-center text-muted">
                    <div className="spinner-border" role="status">
                        <span className="visually-hidden">Loading approvals...</span>
                    </div>
                    <p className="mt-3">Loading approvals...</p>
                </div>
            </div>
        );
    }

    return (
        <div style={{ paddingTop: '150px', paddingBottom: '80px' }}>
            <div className="container-fluid px-4">
                {/* Page Header */}
                <div className="row mb-4">
                    <div className="col-12">
                        <div className="d-flex justify-content-between align-items-center">
                            <div>
                                <h1 className="h2 fw-bold text-dark mb-2">
                                    <i className="bi bi-check2-circle text-success me-2"></i>
                                    Your Required Approvals
                                </h1>
                                <p className="text-muted mb-0">
                                    <i className="bi bi-info-circle me-1"></i>
                                    Based on your answers to the KYA questionnaire
                                </p>
                            </div>
                            <button
                                onClick={handleDownload}
                                className="btn btn-outline-primary d-flex align-items-center gap-2"
                            >
                                <Download size={20} />
                                <span className="d-none d-md-inline">Download PDF</span>
                            </button>
                        </div>
                    </div>
                </div>

                {/* Disclaimer - Moved to Top */}
                <div className="row mb-4">
                    <div className="col-12">
                        <div className="alert alert-warning border-warning shadow-sm" role="alert">
                            <div className="d-flex gap-3">
                                <div className="flex-shrink-0">
                                    <i className="bi bi-exclamation-triangle-fill fs-4 text-warning"></i>
                                </div>
                                <div className="flex-grow-1">
                                    <h5 className="alert-heading fw-bold mb-2">
                                        <i className="bi bi-shield-exclamation me-2"></i>
                                        Disclaimer
                                    </h5>
                                    <p className="mb-2 small">
                                        This search result, generated from the{' '}
                                        <strong className="text-dark">Know Your Approvals (KYA)</strong> module on{' '}
                                        <strong className="text-dark">{timeline}</strong>
                                        {' '}(KYA Reference ID: <span className="badge bg-warning text-dark">{referenceId}</span>),
                                        reflects the indicative list of applicable approvals and compliances as per the
                                        notified laws and regulations of the Government of{' '}
                                        <strong>{process.env.NEXT_PUBLIC_STATE_NAME || 'Jharkhand'}</strong>, based on
                                        the information provided by the applicant.
                                    </p>
                                    <hr className="my-2" />
                                    <p className="mb-0 small text-dark">
                                        <i className="bi bi-info-circle-fill me-1"></i>
                                        <em>This is an indicative list and may vary based on specific project requirements and regulatory updates.</em>
                                    </p>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Approvals Summary Cards */}
                <div className="row mb-4">
                    <div className="col-12">
                        <div className="card border-0 shadow-sm bg-light">
                            <div className="card-body">
                                <div className="row g-3 text-center">
                                    <div className="col-md-4">
                                        <div className="p-3 bg-white rounded">
                                            <h3 className="text-primary mb-1 fw-bold">{approvals.length}</h3>
                                            <p className="text-muted mb-0 small">Total Approvals Required</p>
                                        </div>
                                    </div>
                                    <div className="col-md-4">
                                        <div className="p-3 bg-white rounded">
                                            <h3 className="text-success mb-1 fw-bold">{groupedApprovals ? Object.keys(groupedApprovals).length : 0}</h3>
                                            <p className="text-muted mb-0 small">Stage Categories</p>
                                        </div>
                                    </div>
                                    <div className="col-md-4">
                                        <div className="p-3 bg-white rounded">
                                            <h3 className="text-info mb-1 fw-bold">
                                                {approvals.length > 0 ? Math.max(...approvals.map(a => a.timeline || 0)) : 0}
                                            </h3>
                                            <p className="text-muted mb-0 small">Max Timeline (Days)</p>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Stage Filter Tabs + Search */}
                <div className="row mb-4">
                    <div className="col-12 d-flex flex-wrap justify-content-between align-items-center gap-3">
                        <div className="btn-group" role="group">
                            <button
                                type="button"
                                className={`btn ${selectedStage === null ? 'btn-primary' : 'btn-outline-primary'}`}
                                onClick={() => setSelectedStage(null)}
                            >
                                All Stages
                            </button>
                            {Object.keys(groupedApprovals).map(stage => (
                                <button
                                    key={stage}
                                    type="button"
                                    className={`btn ${selectedStage === stage ? 'btn-primary' : 'btn-outline-primary'}`}
                                    onClick={() => setSelectedStage(stage)}
                                >
                                    {stageNames[stage] || stage}
                                </button>
                            ))}
                        </div>
                        <div className="position-relative" style={{ minWidth: '250px', maxWidth: '350px' }}>
                            <Search size={16} className="position-absolute top-50 translate-middle-y" style={{ left: '12px', color: '#6c757d' }} />
                            <input
                                type="text"
                                className="form-control ps-5"
                                placeholder="Search approvals..."
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                            />
                        </div>
                    </div>
                </div>

                {/* Approvals Table */}
                <div className="row">
                    <div className="col-12">
                        <div className="card border-0 shadow-sm">
                            <div className="table-responsive">
                                <table className="table table-hover mb-0">
                                    <thead className="table-light">
                                        <tr>
                                            <th className="fw-semibold" style={{ minWidth: '120px' }}>KYA Reference ID</th>
                                            <th className="fw-semibold" style={{ minWidth: '180px' }}>Approval Name</th>
                                            <th className="fw-semibold text-center" style={{ minWidth: '120px' }}>Department</th>
                                            <th className="fw-semibold text-center" style={{ minWidth: '110px' }}>State/Central</th>
                                            <th className="fw-semibold text-center" style={{ minWidth: '140px' }}>Stage of Business</th>
                                            <th className="fw-semibold text-center" style={{ minWidth: '100px' }}>SLA (Days)</th>
                                            <th className="fw-semibold text-center" style={{ minWidth: '80px' }}>Steps</th>
                                            <th className="fw-semibold" style={{ minWidth: '180px' }}>Documents Required</th>
                                            <th className="fw-semibold text-center" style={{ minWidth: '120px' }}>Fee Details</th>
                                            <th className="fw-semibold" style={{ minWidth: '150px' }}>Legal Provision</th>
                                            <th className="fw-semibold text-center" style={{ minWidth: '100px' }}>Action</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {filteredApprovals
                                            .map((item: any) => (
                                                <tr key={item.id}>
                                                    <td className="fw-medium align-middle">
                                                        {item.kya_reference_id || 'NA'}
                                                        {item.service_type === 'Mandatory' && (
                                                            <span style={{ color: 'red', fontWeight: 'bold', marginLeft: '2px' }}>*</span>
                                                        )}
                                                    </td>
                                                    <td className="fw-medium align-middle">{item.service_name || 'NA'}</td>
                                                    <td className="align-middle text-center">{item.department || 'NA'}</td>
                                                    <td className="align-middle text-center">
                                                        <span className={`badge ${item.is_central_govt_service === 'Y' ? 'bg-primary' : 'bg-success'}`}>
                                                            {item.is_central_govt_service === 'Y' ? 'Central' : item.is_central_govt_service === 'N' ? 'State' : 'NA'}
                                                        </span>
                                                    </td>
                                                    <td className="align-middle text-center">
                                                        {stageNames[item.service_category] || item.service_category || 'NA'}
                                                    </td>
                                                    <td className="align-middle text-center fw-semibold" style={{ ...getSLAColor(item.timeline || 'NA'), borderRadius: '4px' }}>
                                                        {item.timeline ? `${item.timeline} Days` : 'NA'}
                                                    </td>
                                                    <td className="align-middle text-center">
                                                        {item.steps ? (
                                                            <button
                                                                className="btn btn-sm btn-outline-secondary d-inline-flex align-items-center gap-2"
                                                                onClick={() => openDocument(item.steps)}
                                                                title="View SOP document"
                                                            >
                                                                <CgFileDocument size={18} />
                                                            </button>
                                                        ) : (
                                                            <span className="text-muted small">NA</span>
                                                        )}
                                                    </td>
                                                    <td className="align-middle text-center">
                                                        {item.document_link ? (
                                                            <button
                                                                className="btn btn-sm btn-outline-secondary d-inline-flex align-items-center gap-2"
                                                                onClick={() => openDocument(item.document_link)}
                                                                title="View required documents"
                                                            >
                                                                <CgFileDocument size={18} />
                                                            </button>
                                                        ) : (
                                                            <span className="text-muted small">NA</span>
                                                        )}
                                                    </td>
                                                    <td className="align-middle text-center">
                                                        {item.fee_structure_document ? (
                                                            <button
                                                                className="btn btn-sm btn-outline-secondary d-inline-flex align-items-center gap-2"
                                                                onClick={() => openDocument(item.fee_structure_document)}
                                                                title="View fee details"
                                                            >
                                                                <CgFileDocument size={18} />
                                                            </button>
                                                        ) : (
                                                            <span className="text-muted small">NA</span>
                                                        )}
                                                    </td>
                                                    <td className="align-middle small">{item.legal_provision || 'NA'}</td>
                                                    <td className="align-middle text-center">
                                                        <a
                                                            href="/en/login"
                                                            className="btn btn-sm btn-primary"
                                                        >
                                                            Apply
                                                        </a>
                                                    </td>
                                                </tr>
                                            ))}
                                    </tbody>
                                </table>

                                {approvals.length === 0 && (
                                    <div className="p-5 text-center text-muted">
                                        <i className="bi bi-inbox fs-1 d-block mb-3"></i>
                                        <p className="mb-0">No approvals found.</p>
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div >
    );
}
