/**
 * Utility functions for handling CSV import in repeatable pages
 */

import { parse } from 'date-fns';

// Field mapping for doctor page
export const DOCTOR_FIELD_MAPPING = {
    'Doctor Name': 'UK-FCL-04334_1',
    'Date of Birth': 'UK-FCL-04334_3',
    'Current Phone Number': 'UK-FCL-04334_4',
    'Email Address': 'UK-FCL-04334_5',
    'Education': 'UK-FCL-04334_6',
    'Full Residential Address': 'UK-FCL-04335_1',
    'Permanent Address': 'UK-FCL-04335_2',
    'Medical Council Number': 'UK-FCL-04336_1',
    'Medical Council Name': 'UK-FCL-04336_2',
    'Registration Date': 'UK-FCL-04336_3',
    'Profession Type': 'UK-FCL-04336_4',
};

// Field mapping for nurse page
export const NURSE_FIELD_MAPPING = {
    'Nurse Name': 'UK-FCL-04337_1',
    'Designation': 'UK-FCL-04337_2',
    'Education': 'UK-FCL-04337_3',
    'Full Residential Address': 'UK-FCL-04338_1',
    'Permanent Address': 'UK-FCL-04338_2',
    'Nursing Council Number': 'UK-FCL-04339_1',
    'Nursing Council Name': 'UK-FCL-04339_2',
    'Validity Upto': 'UK-FCL-04339_3',
};

export type ImportType = 'doctor' | 'nurse';

/**
 * Convert CSV row data to field values using mapping
 */
export const convertCSVRowToFieldValues = (
    csvRow: Record<string, string>,
    importType: ImportType,
    fieldsInfo: Record<string, any>
): Record<string, any> => {
    const mapping = importType === 'doctor' ? DOCTOR_FIELD_MAPPING : NURSE_FIELD_MAPPING;
    const result: Record<string, any> = {};

    Object.entries(mapping).forEach(([csvHeader, fieldCode]) => {
        const csvValue = csvRow[csvHeader]?.trim() || '';

        if (!csvValue) {
            result[fieldCode] = '';
            return;
        }

        // Get field info to determine input type
        const fieldInfo = fieldsInfo[fieldCode];

        if (!fieldInfo) {
            // Fallback: still try to detect date fields by CSV header name
            const isLikelyDateField =
                csvHeader.toLowerCase().includes('date') ||
                csvHeader.toLowerCase().includes('birth') ||
                csvHeader.toLowerCase().includes('registration') ||
                csvHeader.toLowerCase().includes('validity');

            if (isLikelyDateField) {
                const parsedDate = parseAndFormatDate(csvValue);
                result[fieldCode] = parsedDate;
            } else {
                result[fieldCode] = csvValue;
            }
            return;
        }

        // Determine if this is a date field using multiple checks
        const isDateField =
            fieldInfo.input_type === 'date' ||
            fieldInfo.input_type === 'date_picker' ||
            fieldInfo.input_type === 'calendar' ||
            fieldInfo.label?.toLowerCase().includes('date') ||
            fieldInfo.label?.toLowerCase().includes('birth') ||
            fieldInfo.label?.toLowerCase().includes('registration') ||
            fieldInfo.label?.toLowerCase().includes('validity') ||
            csvHeader.toLowerCase().includes('date') ||
            csvHeader.toLowerCase().includes('birth');

        const isDropdownField =
            fieldInfo.input_type === 'dropdown' ||
            fieldInfo.input_type === 'select' ||
            fieldInfo.input_type === 'multi_select';

        const isCheckboxField =
            fieldInfo.input_type === 'checkbox' ||
            fieldInfo.input_type === 'radio';

        // Handle different field types
        if (isDateField) {
            // Parse date and return as YYYY-MM-DD string for HTML date input
            const parsedDate = parseAndFormatDate(csvValue);
            result[fieldCode] = parsedDate;
        } else if (isDropdownField) {
            // For dropdowns, pass the value as-is (will be matched with options)
            result[fieldCode] = csvValue;
        } else if (isCheckboxField) {
            // Handle boolean-like values
            result[fieldCode] = normalizeCheckboxValue(csvValue);
        } else {
            // Default: text field
            result[fieldCode] = csvValue;
        }
    });

    return result;
};

/**
 * Parse and format date from CSV (DD/MM/YYYY or DD-MM-YYYY format)
 * Returns a YYYY-MM-DD string compatible with HTML date input
 */
const parseAndFormatDate = (dateStr: string): string | null => {
    if (!dateStr) {
        return null;
    }

    try {
        const trimmed = String(dateStr).trim();
        let parsedDate: Date | null = null;

        // Try dash format DD-MM-YYYY first (most common in your CSV)
        if (trimmed.includes('-') && trimmed.match(/^\d{1,2}-\d{1,2}-\d{4}$/)) {
            try {
                parsedDate = parse(trimmed, 'dd-MM-yyyy', new Date());
                if (!isNaN(parsedDate.getTime())) {
                    return formatDateToYYYYMMDD(parsedDate);
                }
            } catch (e) {
                // Continue to next format
            }
        }

        // Try slash format DD/MM/YYYY
        if (trimmed.includes('/') && trimmed.match(/^\d{1,2}\/\d{1,2}\/\d{4}$/)) {
            try {
                parsedDate = parse(trimmed, 'dd/MM/yyyy', new Date());
                if (!isNaN(parsedDate.getTime())) {
                    return formatDateToYYYYMMDD(parsedDate);
                }
            } catch (e) {
                // Continue to next format
            }
        }

        // Try ISO format (YYYY-MM-DD)
        if (trimmed.length === 10 && trimmed.match(/^\d{4}-\d{1,2}-\d{1,2}$/)) {
            try {
                parsedDate = new Date(trimmed);
                if (!isNaN(parsedDate.getTime())) {
                    return formatDateToYYYYMMDD(parsedDate);
                }
            } catch (e) {
                // Continue to next format
            }
        }

        // Try MM/DD/YYYY format as fallback
        if (trimmed.includes('/') && trimmed.match(/^\d{1,2}\/\d{1,2}\/\d{4}$/)) {
            try {
                parsedDate = parse(trimmed, 'MM/dd/yyyy', new Date());
                if (!isNaN(parsedDate.getTime())) {
                    return formatDateToYYYYMMDD(parsedDate);
                }
            } catch (e) {
                // Continue to next format
            }
        }

        // Fallback: try JavaScript Date constructor
        parsedDate = new Date(trimmed);
        if (!isNaN(parsedDate.getTime())) {
            return formatDateToYYYYMMDD(parsedDate);
        }

        return null;
    } catch (e) {
        return null;
    }
};

/**
 * Convert Date object to YYYY-MM-DD string format for HTML date input
 */
const formatDateToYYYYMMDD = (date: Date): string => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
};

/**
 * Normalize checkbox/radio values from CSV
 */
const normalizeCheckboxValue = (value: string): any => {
    const normalized = value.toLowerCase().trim();
    if (normalized === 'yes' || normalized === 'y' || normalized === 'true' || normalized === '1') {
        return true;
    }
    if (normalized === 'no' || normalized === 'n' || normalized === 'false' || normalized === '0') {
        return false;
    }
    return value; // Return as-is if not recognized
};

/**
 * Build field info map from repeatable page config
 */
export const buildFieldInfoMap = (repeatablePageConfig: any): Record<string, any> => {
    const fieldMap: Record<string, any> = {};

    if (repeatablePageConfig?.categories) {
        repeatablePageConfig.categories.forEach((category: any, catIdx: number) => {
            if (category.fields) {
                category.fields.forEach((field: any, fieldIdx: number) => {
                    const fieldCode = field.field_code || field.id;
                    if (fieldCode) {
                        const fieldInfo = {
                            field_code: fieldCode,
                            input_type: field.input_type,
                            label: field.label,
                            ...field,
                        };
                        fieldMap[String(fieldCode)] = fieldInfo;
                    }
                });
            }
        });
    }

    return fieldMap;
};

/**
 * Validate if a field code is valid for the import type
 */
export const isValidFieldCodeForImportType = (
    fieldCode: string,
    importType: ImportType
): boolean => {
    const mapping = importType === 'doctor' ? DOCTOR_FIELD_MAPPING : NURSE_FIELD_MAPPING;
    return Object.values(mapping).includes(fieldCode);
};
