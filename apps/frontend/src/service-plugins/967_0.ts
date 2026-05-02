import type { ServiceFormPlugin } from './_types';

/**
 * Service-specific plugin for: 967.0 
 *
 * Task 1 — Auto-calculate age fields (date-based, in complete years):
 *   UK-FCL-03087_0 (Mother Age at Delivery)  = yearsBetween(UK-FCL-03234_0 DOB, UK-FCL-00281_0 Delivery Date)
 *   UK-FCL-03084_0 (Mothers Age at Marriage) = yearsBetween(UK-FCL-03234_0 DOB, UK-FCL-03235_0 Marriage Date)
 *
 * Task 2 — "Same as Above" checkbox (UK-FCL-03120_0):
 *   When checked, copy Permanent/Above address fields into Correspondence address fields.
 */

/**
 * Calculate the number of complete years between two date values.
 * Accepts Date objects, ISO strings, or any value parseable by `new Date()`.
 * Returns null if either date is missing or unparseable.
 */
function yearsBetween(a: any, b: any): number | null {
  const toDate = (d: any): Date | null => {
    if (!d) return null;
    if (d instanceof Date) return isNaN(d.getTime()) ? null : d;
    const dt = new Date(String(d));
    return isNaN(dt.getTime()) ? null : dt;
  };
  const d1 = toDate(a);
  const d2 = toDate(b);
  if (!d1 || !d2) return null;
  const [start, end] = d1 <= d2 ? [d1, d2] : [d2, d1];
  let years = end.getFullYear() - start.getFullYear();
  if (
    end.getMonth() < start.getMonth() ||
    (end.getMonth() === start.getMonth() && end.getDate() < start.getDate())
  ) {
    years--;
  }
  return years >= 0 ? years : 0;
}

/**
 * Extract the day of the week from a date value (Monday, Tuesday, etc.).
 * Accepts Date objects, ISO strings, or any value parseable by `new Date()`.
 * Returns null if the date is missing or unparseable.
 */
function getDayFromDate(d: any): string | null {
  if (!d) return null;
  let date: Date;
  if (d instanceof Date) {
    date = d;
  } else {
    date = new Date(String(d));
  }
  if (isNaN(date.getTime())) return null;
  const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  return days[date.getDay()];
}

/**
 * Helper to parse dates safely
 */
function parseDate(d: any): Date | null {
  if (!d) return null;
  if (d instanceof Date) return isNaN(d.getTime()) ? null : d;
  const dt = new Date(String(d));
  return isNaN(dt.getTime()) ? null : dt;
}

const plugin: ServiceFormPlugin = {
  validateField(fieldCode, value, allValues) {
    // Validate: Mother's Date of Marriage (UK-FCL-03235_0) must be >= Mother's DOB (UK-FCL-03234_0)
    if (fieldCode === 'UK-FCL-03235_0') {
      if (!value) return null; // Empty is allowed
      
      const dobDate = parseDate(allValues['UK-FCL-03234_0']);
      const marriageDate = parseDate(value);
      
      if (!dobDate || !marriageDate) return null; // Can't validate if either is missing/invalid
      
      if (marriageDate < dobDate) {
        return "Mother's age at marriage should be greater than DOB";
      }
    }
    return null;
  },

  /**
   * Fields that are auto-calculated — always readonly.
   */
  isFieldReadonly(fieldCode) {
    const readonlyFields = [
      'UK-FCL-03087_0', // Mother Age at Delivery
      'UK-FCL-03084_0', // Mothers Age at Marriage
      'UK-FCL-03022_0', // Day of Birth (auto-calculated from DOB)
    ];
    if (readonlyFields.includes(fieldCode)) return true;
    return undefined;
  },

  onFieldChange(fieldCode, value, allValues) {
    // ── Task 0 & 1: Day of Birth auto-fill + Age calculations ──────────────
    // UK-FCL-00281_0 = Date of Birth
    // UK-FCL-03022_0 = Day of Birth (auto-extract from DOB)
    // UK-FCL-03087_0 = Mother Age at Delivery
    if (fieldCode === 'UK-FCL-00281_0') {
      const current: Record<string, any> = { ...allValues, [fieldCode]: value };
      return {
        'UK-FCL-03022_0': getDayFromDate(value),
        'UK-FCL-03087_0': yearsBetween(current['UK-FCL-03234_0'], current['UK-FCL-00281_0']),
      };
    }

    // Mother Age at Delivery = years between Mother DOB and Child Delivery Date
    // Triggers on Mother DOB (UK-FCL-03234_0)
    if (fieldCode === 'UK-FCL-03234_0') {
      const current: Record<string, any> = { ...allValues, [fieldCode]: value };
      return {
        'UK-FCL-03087_0': yearsBetween(current['UK-FCL-03234_0'], current['UK-FCL-00281_0']),
      };
    }

    // Mothers Age at Marriage = years between Mothers DOB and Marriage Date
    // UK-FCL-03234_0 (Mothers DOB) is shared — handled in block above for delivery age.
    // UK-FCL-03235_0 = Mothers Date of Marriage
    if (fieldCode === 'UK-FCL-03235_0') {
      const current: Record<string, any> = { ...allValues, [fieldCode]: value };
      return {
        'UK-FCL-03084_0': yearsBetween(current['UK-FCL-03234_0'], current['UK-FCL-03235_0']),
      };
    }

    // ── Task 2: "Same as Above" checkbox ────────────────────────────────────
    // UK-FCL-03120_0 = "Select Same as Above" checkbox
    // When checked  → copy above-address fields into correspondence address fields
    // When unchecked → clear correspondence address fields
    if (fieldCode === 'UK-FCL-03316_0') {
      const checked = value === true || value === 'Y' || value === 1 || value === '1';

      if (checked) {
        return {
          'UK-FCL-03178_0': allValues['UK-FCL-03121_0'] ?? null,  // Address (Line 1)   ← UK-FCL-03121_0
          'UK-FCL-03179_0': allValues['UK-FCL-03122_0'] ?? null,  // Address (Line 2)   ← UK-FCL-03122_0
          'UK-FCL-03181_0': allValues['UK-FCL-03123_0'] ?? null,  // Any Landmark       ← UK-FCL-03123_0
          'UK-FCL-03189_0': allValues['UK-FCL-03243_0'] ?? null,  // State              ← UK-FCL-03243_0
          'UK-FCL-03188_0': allValues['UK-FCL-03124_0'] ?? null,  // District           ← UK-FCL-03124_0
          'UK-FCL-03182_0': allValues['UK-FCL-03125_0'] ?? null,  // Village / Town Type← UK-FCL-03125_0
          'UK-FCL-03186_0': allValues['UK-FCL-03114_0'] ?? null,  // Zone               ← UK-FCL-03114_0
          'UK-FCL-03242_0': allValues['UK-FCL-03118_0'] ?? null,  // Prabhag            ← UK-FCL-03118_0
          'UK-FCL-03187_0': allValues['UK-FCL-00017_0'] ?? null,  // Pin Code           ← UK-FCL-00017_0
        };
      } else {
        // Unchecked — clear the auto-filled fields
        return {
          'UK-FCL-03178_0': null,
          'UK-FCL-03179_0': null,
          'UK-FCL-03181_0': null,
          'UK-FCL-03189_0': null,
          'UK-FCL-03188_0': null,
          'UK-FCL-03182_0': null,
          'UK-FCL-03186_0': null,
          'UK-FCL-03242_0': null,
          'UK-FCL-03187_0': null,
        };
      }
    }
  },

  async onBeforeSubmit(_values, _addMoreValues, _isLastPage) {
    return null;
  },

  isFieldVisible(_fieldCode, _values) {
    return undefined;
  },
};

export default plugin;
