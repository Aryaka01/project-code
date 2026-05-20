'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Dialog } from 'primereact/dialog';
import { MultiSelect } from 'primereact/multiselect';
import { InputNumber } from 'primereact/inputnumber';
import { InputText } from 'primereact/inputtext';
import { Button } from 'primereact/button';
import { Toast } from 'primereact/toast';

import {
    useFormRepeatablePages,
    useCreateFormRepeatablePage,
    useUpdateFormRepeatablePage,
    useSetRepeatablePageCategories,
} from '@/hooks/master/useFormRepeatablePages';
import { useFormCategories } from '@/hooks/master/useFormCategories';

type Props = {
    open: boolean;
    onClose: () => void;
    serviceId: string;
    formTypeId: number;
    pageId: number;
    triggerBuilderFieldId: number | null;
    onSaved?: () => void;
};

const ui = {
    shell: { display: 'grid', gap: 14 } as const,
    hero: {
        border: '1px solid #dbeafe',
        borderRadius: 14,
        background: 'linear-gradient(180deg, #eff6ff 0%, #f8fbff 100%)',
        padding: 14,
    } as const,
    section: {
        border: '1px solid #e2e8f0',
        borderRadius: 12,
        background: '#fff',
        padding: 14,
    } as const,
    label: {
        display: 'block',
        fontWeight: 700,
        color: '#0f172a',
        marginBottom: 6,
        fontSize: 13,
    } as const,
    helper: {
        color: '#64748b',
        fontSize: 12,
        lineHeight: 1.4,
        marginTop: 6,
    } as const,
    badge: {
        display: 'inline-flex',
        alignItems: 'center',
        gap: 6,
        padding: '4px 10px',
        borderRadius: 999,
        border: '1px solid #bfdbfe',
        background: '#fff',
        color: '#1e3a8a',
        fontSize: 12,
        fontWeight: 600,
    } as const,
};

export function RepeatablePageModal({
    open,
    onClose,
    serviceId,
    formTypeId,
    pageId,
    triggerBuilderFieldId,
    onSaved,
}: Props) {
    const toast = useRef<Toast>(null);
    const appendTo = useMemo(() => (typeof window === 'undefined' ? undefined : document.body), []);

    const { data: pages = [] } = useFormRepeatablePages(
        triggerBuilderFieldId ? { serviceId, formTypeId, pageId, triggerBuilderFieldId } : undefined,
    );
    const { data: allCategories = [] } = useFormCategories(serviceId, formTypeId, pageId);

    const createPage = useCreateFormRepeatablePage();
    const updatePage = useUpdateFormRepeatablePage();
    const setCategories = useSetRepeatablePageCategories();

    const [pageId_internal, setPageId_internal] = useState<number | null>(null);
    const [pageLabel, setPageLabel] = useState<string>('Repeatable Section');
    const [minRows, setMinRows] = useState<number>(1);
    const [maxRows, setMaxRows] = useState<number | null>(null);
    const [minRowsFormula, setMinRowsFormula] = useState<string>('');
    const [maxRowsFormula, setMaxRowsFormula] = useState<string>('');
    const [selectedCategoryIds, setSelectedCategoryIds] = useState<number[]>([]);

    const busy = createPage.isPending || updatePage.isPending || setCategories.isPending;

    const categoryOptions = useMemo(
        () =>
            (allCategories || []).map((cat: any) => ({
                label: cat.categoryName || cat.category_name || 'Unnamed',
                value: cat.id,
            })),
        [allCategories],
    );

    useEffect(() => {
        if (!open) return;
        const first = pages?.[0];

        if (first) {
            setPageId_internal(first.id);
            setPageLabel(first.label || 'Repeatable Section');
            setMinRows(first.min_rows ?? 1);
            setMaxRows(first.max_rows ?? null);
            setMinRowsFormula(first.min_rows_formula || '');
            setMaxRowsFormula(first.max_rows_formula || '');
            const catIds = (first.categories || []).map((c: any) => c.category_id);
            setSelectedCategoryIds(catIds);
        } else {
            setPageId_internal(null);
            setPageLabel('Repeatable Section');
            setMinRows(1);
            setMaxRows(null);
            setMinRowsFormula('');
            setMaxRowsFormula('');
            setSelectedCategoryIds([]);
        }
    }, [open, pages]);

    async function ensurePage(): Promise<number> {
        if (!triggerBuilderFieldId) throw new Error('Missing trigger field.');
        if (!selectedCategoryIds.length) {
            throw new Error('Select at least one category.');
        }

        if (pageId_internal) {
            await updatePage.mutateAsync({
                pageId: pageId_internal,
                label: pageLabel,
                minRows,
                maxRows,
                minRowsFormula,
                maxRowsFormula,
            });
            return pageId_internal;
        }

        const created = await createPage.mutateAsync({
            serviceId,
            formTypeId,
            pageId,
            triggerBuilderFieldId,
            label: pageLabel,
            minRows,
            maxRows,
            minRowsFormula,
            maxRowsFormula,
            categoryIds: selectedCategoryIds,
        });

        return created.id;
    }

    async function save() {
        try {
            if (!triggerBuilderFieldId) return;
            if (!selectedCategoryIds.length) {
                toast.current?.show({
                    severity: 'warn',
                    summary: 'Missing',
                    detail: 'Select at least one category.',
                    life: 2500,
                });
                return;
            }

            const rpId = await ensurePage();

            if (pageId_internal && selectedCategoryIds.length) {
                await setCategories.mutateAsync({
                    pageId: rpId,
                    categoryIds: selectedCategoryIds,
                });
            }

            toast.current?.show({
                severity: 'success',
                summary: 'Saved',
                detail: 'Repeatable page config saved.',
                life: 2000,
            });
            if (onSaved) onSaved();
            onClose();
        } catch (e: any) {
            toast.current?.show({
                severity: 'error',
                summary: 'Failed',
                detail: e?.message || e?.response?.data?.message || 'Failed to save.',
                life: 3500,
            });
        }
    }

    return (
        <Dialog
            header={
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <i className="pi pi-bars" style={{ color: '#2563eb' }} />
                    <span style={{ fontWeight: 700 }}>Repeatable Page Configuration</span>
                    <span style={ui.badge}>Page ID: {pageId}</span>
                </div>
            }
            visible={open}
            onHide={onClose}
            style={{ width: 'min(820px, 96vw)' }}
            modal
            draggable={false}
            closable={!busy}
            className="p-fluid"
        >
            <Toast ref={toast} />

            <div style={ui.shell}>
                <div style={ui.hero}>
                    <div style={{ fontWeight: 700, color: '#0f172a', marginBottom: 6 }}>
                        Configure repeating sections with categories
                    </div>
                    <div style={{ color: '#475569', fontSize: 13, marginBottom: 10 }}>
                        Create repeating sections where users can add/remove multiple instances. Each section contains the fields from selected categories displayed vertically.
                    </div>
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                        <span style={ui.badge}>{categoryOptions.length} Available Categories</span>
                    </div>
                </div>

                <div style={ui.section}>
                    <label style={ui.label}>Section Label</label>
                    <InputText
                        value={pageLabel}
                        onChange={(e) => setPageLabel(e.target.value)}
                        placeholder="e.g. Doctor Details, Nurse Information"
                        disabled={busy}
                    />
                    <div style={ui.helper}>This label appears as the heading for each repeated instance.</div>
                </div>

                <div style={ui.section}>
                    <label style={ui.label}>Select Categories *</label>
                    <MultiSelect
                        value={selectedCategoryIds}
                        onChange={(e) => setSelectedCategoryIds(e.value)}
                        options={categoryOptions}
                        placeholder="Select one or more categories"
                        filter
                        disabled={busy}
                        display="chip"
                        className="w-100"
                        appendTo={appendTo}
                    />
                    <div style={ui.helper}>
                        Each selected category and its fields will appear in order within each repeatable instance.
                    </div>
                </div>

                <div style={ui.section}>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 12 }}>
                        <div>
                            <label style={ui.label}>Min Rows (Value)</label>
                            <InputNumber
                                value={minRows}
                                onValueChange={(e) => setMinRows(e.value ?? 1)}
                                min={0}
                                disabled={busy}
                                useGrouping={false}
                            />
                            <div style={ui.helper}>Minimum number of rows allowed.</div>
                        </div>

                        <div>
                            <label style={ui.label}>Max Rows (Value)</label>
                            <InputNumber
                                value={maxRows}
                                onValueChange={(e) => setMaxRows(e.value ?? null)}
                                min={1}
                                disabled={busy}
                                placeholder="Unlimited"
                                useGrouping={false}
                            />
                            <div style={ui.helper}>Maximum number of rows allowed (leave blank for unlimited).</div>
                        </div>
                    </div>
                </div>

                <div style={ui.section}>
                    <label style={ui.label}>Min Rows (JEXL Formula - Optional)</label>
                    <InputText
                        value={minRowsFormula}
                        onChange={(e) => setMinRowsFormula(e.target.value)}
                        placeholder="e.g. field1 > 5 ? 2 : 1"
                        disabled={busy}
                    />
                    <div style={ui.helper}>
                        Use JEXL formula for dynamic min rows based on other form fields. Example: {'{'}doctorCount{'}'} {'>'} 3 {'?'} 5 {':'} 1
                    </div>
                </div>

                <div style={ui.section}>
                    <label style={ui.label}>Max Rows (JEXL Formula - Optional)</label>
                    <InputText
                        value={maxRowsFormula}
                        onChange={(e) => setMaxRowsFormula(e.target.value)}
                        placeholder="e.g. field1 * 2"
                        disabled={busy}
                    />
                    <div style={ui.helper}>
                        Use JEXL formula for dynamic max rows based on other form fields.
                    </div>
                </div>

                <div style={{ ...ui.section, background: '#f1f5f9', borderColor: '#cbd5e1' }}>
                    <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                        <Button
                            label="Cancel"
                            icon="pi pi-times"
                            outlined
                            onClick={onClose}
                            disabled={busy}
                            style={{ borderRadius: 999 }}
                        />
                        <Button
                            label="Save Configuration"
                            icon="pi pi-check"
                            onClick={save}
                            loading={busy}
                            style={{
                                borderRadius: 999,
                                background: 'linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%)',
                                border: '1px solid #1d4ed8',
                            }}
                        />
                    </div>
                </div>
            </div>
        </Dialog>
    );
}
