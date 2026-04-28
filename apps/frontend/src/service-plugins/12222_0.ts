import type { ServiceFormPlugin } from './_types';

/**
 * Service-specific plugin for: 12222.0 (Seed Manufacturing)
 *
 * Add any custom validation, field-change side effects,
 * or pre-submit checks specific to this service here.
 */

/**
 * Calculate the number of complete years between two date values.
 * Accepts Date objects, ISO strings, or any value parseable by `new Date()`.
 * Returns null if either value is missing or invalid.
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
  // Always subtract earlier from later
  const [start, end] = d1 <= d2 ? [d1, d2] : [d2, d1];
  let years = end.getFullYear() - start.getFullYear();
  // Adjust if the anniversary hasn't passed yet in the final year
  if (
    end.getMonth() < start.getMonth() ||
    (end.getMonth() === start.getMonth() && end.getDate() < start.getDate())
  ) {
    years--;
  }
  return years >= 0 ? years : 0;
}

const plugin: ServiceFormPlugin = {
  /**
   * Custom field-level validation.
   * Called alongside the built-in required/pattern checks.
   * Return an error string to show an error, or null to pass.
   */
  validateField(fieldCode, value, _allValues) {
    return null;
  },

  /**
   * Fields that are auto-calculated — always readonly.
   */
  isFieldReadonly(fieldCode) {
    const readonlyFields = [
      'UK-FCL-03019_0', // Mother Age at Delivery  = yearsBetween(UK-FCL-03017_0, UK-FCL-03018_0)
      'UK-FCL-03022_0', // Mothers Age at Marriage = yearsBetween(UK-FCL-03020_0, UK-FCL-03021_0)
    ];
    if (readonlyFields.includes(fieldCode)) return true;
    return undefined;
  },

  /**
   * Called when any field changes.
   * Return a partial values object to auto-fill/override other fields.
   */
  onFieldChange(fieldCode, value, allValues) {
    // Auto-calculate Mother Age at Delivery = years between Mother DOB and Child Delivery Date
    if (['UK-FCL-03017_0', 'UK-FCL-03018_0'].includes(fieldCode)) {
      const current: Record<string, any> = { ...allValues, [fieldCode]: value };
      return {
        'UK-FCL-03019_0': yearsBetween(current['UK-FCL-03017_0'], current['UK-FCL-03018_0']),
      };
    }

    // Auto-calculate Mothers Age at Marriage = years between Mothers DOB and Marriage Date
    if (['UK-FCL-03020_0', 'UK-FCL-03021_0'].includes(fieldCode)) {
      const current: Record<string, any> = { ...allValues, [fieldCode]: value };
      return {
        'UK-FCL-03022_0': yearsBetween(current['UK-FCL-03020_0'], current['UK-FCL-03021_0']),
      };
    }

    // When "Is Mailing Address is Same as Above Address" checkbox is checked:
    // → auto-fill Registered Headquarter: Address from Address
    // → auto-fill Registered Headquarter: State from State
    if (fieldCode === 'UK-FCL-02522_0') {
      if (value === true || value === 'Y' || value === 1 || value === '1') {
        return {
          'UK-FCL-00011_0': allValues['UK-FCL-00012_0'] ?? null, // Address → Reg. HQ Address
          'UK-FCL-00014_0': allValues['UK-FCL-00013_0'] ?? null, // State  → Reg. HQ State
        };
      } else {
        // Unchecked — clear the auto-filled fields
        return {
          'UK-FCL-00011_0': null,
          'UK-FCL-00014_0': null,
        };
      }
    }
  },

  /**
   * Called before page-next / final submit.
   * Return an error string to block, or null to allow.
   */
  async onBeforeSubmit(values, _addMoreValues, isLastPage) {
    if (isLastPage) {
      // Example: block submit if a specific field is missing
      // if (!values['UK-FCL-00042_1']) {
      //   return 'Declaration field is required before final submission.';
      // }
    }
    return null;
  },

  /**
   * Control field visibility beyond the built-in rule engine.
   * Return false to hide, undefined to use default behaviour.
   */
  isFieldVisible(_fieldCode, _values) {
    return undefined;
  },
};

export default plugin;
