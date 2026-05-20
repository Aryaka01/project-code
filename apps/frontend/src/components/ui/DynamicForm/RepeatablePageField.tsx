'use client';

import React, { useMemo } from 'react';
import { useFormContext, useFieldArray } from 'react-hook-form';
import { FormFieldConfig, RepeatablePageConfig } from './types';
import FormField from './FormField';

interface RepeatablePageFieldProps {
    field: FormFieldConfig;
}

export default function RepeatablePageField({ field }: RepeatablePageFieldProps) {
    const { control, formState: { errors }, watch } = useFormContext();

    const config: RepeatablePageConfig = field.repeatablePageConfig || {
        categories: [],
        minRows: 1,
    };

    const { fields, append, remove } = useFieldArray({
        control,
        name: field.name,
    });

    const minRows = config.minRows ?? 1;
    const maxRows = config.maxRows;

    // Initialize with minimum rows if empty
    React.useEffect(() => {
        if (fields.length < minRows) {
            const rowsToAdd = minRows - fields.length;
            for (let i = 0; i < rowsToAdd; i++) {
                append(config.defaultRow || {});
            }
        }
    }, [minRows]);

    const handleAddRow = () => {
        if (maxRows && fields.length >= maxRows) return;
        append(config.defaultRow || {});
    };

    const handleRemoveRow = (index: number) => {
        if (fields.length <= minRows) return;
        remove(index);
    };

    const canAddMore = !maxRows || fields.length < maxRows;
    const canRemove = fields.length > minRows;

    // Build nested field path and get errors
    const getError = (rowIndex: number, fieldPath: string) => {
        const fieldErrors = errors[field.name] as any;
        const pathParts = fieldPath.split('.');
        let error: any = fieldErrors?.[rowIndex];
        for (const part of pathParts) {
            error = error?.[part];
        }
        return error;
    };

    const categories = useMemo(() => config.categories || [], [config.categories]);

    return (
        <div className="mb-6">
            {/* Label */}
            {field.label && (
                <label className="block text-sm font-semibold text-gray-900 mb-4">
                    {field.label}
                    {field.validation?.required && <span className="text-red-600 ml-1">*</span>}
                </label>
            )}

            {/* Help Text */}
            {field.helpText && (
                <p className="text-sm text-gray-600 mb-4">{field.helpText}</p>
            )}

            {/* Repeatable Sections */}
            <div className="space-y-6">
                {fields.map((item, rowIndex) => (
                    <div
                        key={item.id}
                        className="border-2 border-gray-200 rounded-lg p-6 bg-white hover:border-gray-300 transition-colors"
                    >
                        {/* Row Header with Number and Delete Button */}
                        <div className="flex justify-between items-center mb-6 pb-4 border-b-2 border-gray-100">
                            <div className="flex items-center gap-3">
                                <span className="inline-flex items-center justify-center w-8 h-8 bg-blue-100 text-blue-700 rounded-full font-semibold text-sm">
                                    {rowIndex + 1}
                                </span>
                                <h3 className="text-lg font-medium text-gray-800">
                                    {field.label || 'Section'} #{rowIndex + 1}
                                </h3>
                            </div>
                            <button
                                type="button"
                                onClick={() => handleRemoveRow(rowIndex)}
                                disabled={!canRemove}
                                className={`p-2 rounded-lg transition-colors ${canRemove
                                        ? 'text-red-600 hover:bg-red-50 cursor-pointer'
                                        : 'text-gray-300 cursor-not-allowed'
                                    }`}
                                title={canRemove ? 'Delete this section' : 'Cannot delete minimum rows'}
                            >
                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        strokeWidth={2}
                                        d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                                    />
                                </svg>
                            </button>
                        </div>

                        {/* Categories within this row */}
                        <div className="grid grid-cols-1 gap-6">
                            {categories.map((category: any) => (
                                <div key={category.id} className="space-y-4">
                                    {/* Category Header */}
                                    <div className="flex items-center gap-2 pb-3 border-b border-gray-200">
                                        <div className="w-3 h-3 rounded-full bg-blue-500"></div>
                                        <h4 className="text-base font-medium text-gray-700">
                                            {category.categoryName || category.name || `Category ${category.id}`}
                                        </h4>
                                    </div>

                                    {/* Fields for this category */}
                                    {category.fields && category.fields.length > 0 ? (
                                        <div className="space-y-4 pl-2">
                                            {category.fields.map((nestedField: any) => {
                                                const fieldPath = `${field.name}.${rowIndex}.${nestedField.name}`;
                                                const fieldConfig: FormFieldConfig = {
                                                    ...nestedField,
                                                    name: fieldPath,
                                                };

                                                return (
                                                    <div key={nestedField.name}>
                                                        <FormField field={fieldConfig} />
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    ) : (
                                        <div className="text-gray-500 italic text-sm pl-2">
                                            No fields configured for this category
                                        </div>
                                    )}
                                </div>
                            ))}
                        </div>
                    </div>
                ))}
            </div>

            {/* Add More Button */}
            <div className="mt-6 pt-4 border-t border-gray-200">
                <button
                    type="button"
                    onClick={handleAddRow}
                    disabled={!canAddMore}
                    className={`inline-flex items-center px-5 py-3 text-sm font-semibold rounded-lg transition-all ${canAddMore
                            ? 'text-blue-600 bg-blue-50 hover:bg-blue-100 border border-blue-200 cursor-pointer'
                            : 'text-gray-400 bg-gray-100 border border-gray-200 cursor-not-allowed'
                        }`}
                >
                    <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                    </svg>
                    {config.addButtonText || `Add Another ${field.label || 'Section'}`}
                </button>
                {maxRows && (
                    <span className="ml-3 text-xs text-gray-600">
                        ({fields.length}/{maxRows} sections)
                    </span>
                )}
                {minRows && (
                    <span className="ml-3 text-xs text-gray-500">
                        (Minimum: {minRows} section{minRows !== 1 ? 's' : ''})
                    </span>
                )}
            </div>
        </div>
    );
}
