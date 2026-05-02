'use client';

import React from 'react';

type FormPreviewProps = {
    config: any;
    values: Record<string, any>;
    addMoreValues: Record<number, any[]>;
    onClose: () => void;
};

export function FormPreview({ config, values, addMoreValues, onClose }: FormPreviewProps) {
    const pages = config?.pages ?? [];
    const allFields = React.useMemo(() => {
        const out: any[] = [];
        (pages || []).forEach((p: any) => p.categories?.forEach((c: any) => c.fields?.forEach((f: any) => out.push(f))));
        return out;
    }, [pages]);

    const formatValue = (field: any, value: any) => {
        if (value === null || value === undefined || value === '') {
            return <span className="text-muted">-</span>;
        }

        if (typeof value === 'object') {
            if (Array.isArray(value)) {
                return (
                    <div>
                        {value.map((item, idx) => (
                            <div key={idx} className="badge bg-light text-dark me-2 mb-1">
                                {String(item)}
                            </div>
                        ))}
                    </div>
                );
            }
            // File object or complex object
            if (value.fileName || value.name) {
                return (
                    <div className="text-truncate">
                        <i className="pi pi-file me-2"></i>
                        {value.fileName || value.name}
                    </div>
                );
            }
            return <span className="text-muted">[Complex Value]</span>;
        }

        return <span>{String(value)}</span>;
    };

    const renderFieldValue = (field: any) => {
        const fieldCode = field?.field_code;
        if (!fieldCode) return null;

        const value = values[fieldCode];

        if (field.input_type === 'addmore') {
            const groupId = field.id;
            const rows = addMoreValues[groupId] || [];
            if (rows.length === 0) {
                return <span className="text-muted">No entries added</span>;
            }

            const columns = field.columns || [];
            return (
                <div className="table-responsive mt-2">
                    <table className="table table-sm table-bordered mb-0">
                        <thead className="table-light">
                            <tr>
                                <th style={{ width: '40px' }}>#</th>
                                {columns.map((col: any) => (
                                    <th key={col.field_code}>{col.label || col.field_code}</th>
                                ))}
                            </tr>
                        </thead>
                        <tbody>
                            {rows.map((row, rowIdx) => (
                                <tr key={rowIdx}>
                                    <td className="fw-semibold">{rowIdx + 1}</td>
                                    {columns.map((col: any) => (
                                        <td key={col.field_code}>
                                            {formatValue(col, row[col.field_code])}
                                        </td>
                                    ))}
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            );
        }

        return formatValue(field, value);
    };

    return (
        <div className="modal show d-block" style={{ backgroundColor: 'rgba(15, 23, 42, 0.55)', zIndex: 1055 }}>
            <div className="modal-dialog modal-dialog-centered modal-lg">
                <div className="modal-content border-0 shadow-lg">
                    <div className="modal-header border-bottom">
                        <h5 className="modal-title fw-bold">
                            <i className="pi pi-eye me-2"></i>
                            Application Form Preview
                        </h5>
                        <button type="button" className="btn-close" onClick={onClose}></button>
                    </div>

                    <div className="modal-body" style={{ maxHeight: '70vh', overflowY: 'auto' }}>
                        {pages.map((page: any, pageIdx: number) => (
                            <div key={page.id || pageIdx} className="mb-5">
                                <h5 className="fw-semibold text-dark mb-4 pb-2 border-bottom">
                                    {page.name || `Page ${pageIdx + 1}`}
                                </h5>

                                {page.categories?.map((category: any) => (
                                    <div key={category.id} className="mb-4">
                                        <h6 className="fw-semibold text-muted mb-3" style={{ fontSize: '0.95rem' }}>
                                            {category.name}
                                        </h6>

                                        <div className="row g-3">
                                            {category.fields?.map((field: any) => {
                                                if (field.input_type === 'addmore') {
                                                    return (
                                                        <div key={field.id} className="col-12">
                                                            <div className="preview-field">
                                                                <label className="fw-semibold text-dark" style={{ fontSize: '0.95rem' }}>
                                                                    {field.label || field.field_code}
                                                                    {field.is_mandatory === 'Y' && (
                                                                        <span className="text-danger ms-1">*</span>
                                                                    )}
                                                                </label>
                                                                <div className="mt-2">
                                                                    {renderFieldValue(field)}
                                                                </div>
                                                            </div>
                                                        </div>
                                                    );
                                                }

                                                return (
                                                    <div
                                                        key={field.id}
                                                        className={`col-12 col-md-${field.grid_span === 6 ? 6 : field.grid_span === 4 ? 4 : field.grid_span === 3 ? 3 : 12}`}
                                                    >
                                                        <div className="preview-field">
                                                            <label className="fw-semibold text-dark" style={{ fontSize: '0.95rem' }}>
                                                                {field.label || field.field_code}
                                                                {field.is_mandatory === 'Y' && (
                                                                    <span className="text-danger ms-1">*</span>
                                                                )}
                                                            </label>
                                                            <div className="mt-2 text-break">
                                                                {renderFieldValue(field)}
                                                            </div>
                                                        </div>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        ))}
                    </div>

                    <div className="modal-footer border-top">
                        <button
                            type="button"
                            className="btn btn-primary"
                            onClick={onClose}
                        >
                            <i className="pi pi-times me-2"></i>
                            Close Preview
                        </button>
                    </div>
                </div>
            </div>
            <style jsx>{`
                .preview-field {
                    padding: 0.75rem 0;
                }

                .preview-field label {
                    display: block;
                    margin-bottom: 0.5rem;
                    font-size: 0.95rem;
                }

                .preview-field > div {
                    font-size: 0.95rem;
                    color: #374151;
                    line-height: 1.5;
                }
            `}</style>
        </div>
    );
}
