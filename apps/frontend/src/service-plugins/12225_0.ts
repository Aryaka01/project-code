

import type { ServiceFormPlugin } from './_types';

/**
 * Parse a date value into a Date object.
 * Handles MM/DD/YYYY format.
 */
function parseDate(val: any): Date | null {
  if (!val) return null;
  
  if (val instanceof Date) {
    return isNaN(val.getTime()) ? null : val;
  }
  
  const strVal = String(val).trim();
  
  // Handle MM/DD/YYYY format
  if (/^\d{2}\/\d{2}\/\d{4}$/.test(strVal)) {
    const parts = strVal.split('/');
    const month = parseInt(parts[0], 10);
    const day = parseInt(parts[1], 10);
    const year = parseInt(parts[2], 10);
    
    const dt = new Date(year, month - 1, day, 0, 0, 0, 0);
    return isNaN(dt.getTime()) ? null : dt;
  }
  
  return null;
}

const plugin: ServiceFormPlugin = {
  validateField(fieldCode, value, allValues) {
    // Check if this is an end date field (look for 04352 in the code)
    if (!String(fieldCode).includes('04352')) {
      return null;
    }

    // If end date is empty, let the mandatory check handle it
    if (!value) {
      return null;
    }

    // Find the start date - look for 04382 in allValues
    let startDateValue = null;
    for (const key in allValues) {
      if (String(key).includes('04382')) {
        startDateValue = allValues[key];
        break;
      }
    }

    // If no start date, can't validate
    if (!startDateValue) {
      return null;
    }

    // Parse both dates
    const startDate = parseDate(startDateValue);
    const endDate = parseDate(value);

    // If either date failed to parse, skip validation
    if (!startDate || !endDate) {
      return null;
    }

    // Check: end date must be GREATER than start date
    if (endDate <= startDate) {
      return 'End Date must be greater than Start Date';
    }

    return null;
  },
};

export default plugin;