// service-plugins/12235_0.ts
/**
 * Service 12235.0 - Auto-translate fields to Marathi
 * Uses Google Translate API-free package for on-change translation
 *
 * Field Mappings:
 * - UK-FCL-04182_0 (Full Hospital Address) → UK-FCL-04182_1 (Full Hospital Address - Marathi)
 * - UK-FCL-04183_0 (Address of Registered Office) → UK-FCL-04182_2 (Address of registered office - Marathi)
 * - UK-FCL-04192_1 (Hospital Name) → UK-FCL-03164_1 (Hospital Name - Marathi)
 * - UK-FCL-04324_1 (Owner Name) → UK-FCL-04324_2 (Owner Name - Marathi)
 */

import type { ServiceFormPlugin } from './_types';

// Field code mappings: source → target
const FIELD_MAPPINGS: Record<string, string> = {
    'UK-FCL-04182_0': 'UK-FCL-04182_1', // Full Hospital Address
    'UK-FCL-04183_0': 'UK-FCL-04182_2', // Address of Registered Office
    'UK-FCL-04192_1': 'UK-FCL-03164_1', // Hospital Name
    'UK-FCL-04324_1': 'UK-FCL-04324_2', // Owner Name
};

// Track pending translations and their abort controllers
const pendingTranslations = new Map<string, AbortController>();

/**
 * Translate text to Marathi using Google Translate free API
 * Works directly in the browser without external dependencies
 */
async function translateToMarathi(text: string, signal?: AbortSignal): Promise<string | null> {
    if (!text || text.trim().length === 0) {
        return '';
    }

    try {
        // Use MyMemory Translated API (free, no auth needed)
        const response = await fetch(
            `https://api.mymemory.translated.net/get?q=${encodeURIComponent(text)}&langpair=en|mr`,
            { signal }
        );

        if (!response.ok) {
            throw new Error(`Translation API error: ${response.status}`);
        }

        const data = await response.json();

        if (data?.responseData?.translatedText) {
            const translated = data.responseData.translatedText;
            console.info(
                `[Service Plugin 12235.0] Translated "${text}" to "${translated}"`
            );
            return translated;
        } else {
            throw new Error('No translation result in response');
        }
    } catch (error) {
        if (error instanceof Error && error.name === 'AbortError') {
            console.info('[Service Plugin 12235.0] Translation cancelled for:', text);
            return null;
        }
        console.error(
            '[Service Plugin 12235.0] Translation failed:',
            error instanceof Error ? error.message : String(error)
        );
        return null;
    }
}

const plugin: ServiceFormPlugin = {
    onFieldChange(fieldCode, value, allValues) {
        const targetField = FIELD_MAPPINGS[fieldCode];

        // Only process if this is a source field we recognize
        if (!targetField) {
            return undefined;
        }

        // Cancel any pending translation for this field
        const existingController = pendingTranslations.get(fieldCode);
        if (existingController) {
            existingController.abort();
            pendingTranslations.delete(fieldCode);
        }

        // If value is empty, immediately clear the target field (synchronous)
        const isEmptyValue = !value || (typeof value === 'string' && value.trim().length === 0);

        if (isEmptyValue) {
            return {
                [targetField]: '',
            };
        }

        // Convert value to string if needed
        const textToTranslate = String(value).trim();

        // Create abort controller for this translation
        const controller = new AbortController();
        pendingTranslations.set(fieldCode, controller);

        // Return promise for async translation
        return translateToMarathi(textToTranslate, controller.signal).then((translatedText) => {
            // Only apply if this controller is still active (not aborted)
            if (!controller.signal.aborted && translatedText !== null) {
                return {
                    [targetField]: translatedText || '',
                };
            }
            return undefined;
        }).finally(() => {
            // Clean up the controller after translation completes
            if (pendingTranslations.get(fieldCode) === controller) {
                pendingTranslations.delete(fieldCode);
            }
        });
    },
};

export default plugin;
