/* eslint-disable @typescript-eslint/no-explicit-any */
 
import { ServiceFormPlugin } from './_types';
 
const plugin: ServiceFormPlugin = {
 
  // ✅ SHOW/HIDE FIELDS
  isFieldVisible(fieldCode: string, values: Record<string, any>): boolean {
 
    // Court Decree — show only when Divorced
    if (fieldCode === 'UK-FCL-03041_0') {
      return values['UK-FCL-03039_0'] === 'Divorced';
    }
 
    // Death Certificate — show only when Widow or Widower
   
    if (fieldCode === 'UK-FCL-03040_0') {
      const status = values['UK-FCL-03039_0'];
      return status === 'Widow' || status === 'Widower';
    }
 
    // Bride Death Certificate — same logic for bride page
   
    if (fieldCode === 'UK-FCL-03040_0') {
      const status = values['UK-FCL-03039_0'];
      return status === 'Widow' || status === 'Widower';
    }
 
    // Bride Court Decree
    if (fieldCode === 'UK-FCL-03277_0') {
      return values['UK-FCL-03039_0'] === 'Divorced';
    }
 
    // Nikahnama — show only when both Bride AND Groom religion = Muslim
    
    if (fieldCode === 'UK-FCL-03101_0') {
      const groomReligion = values['UK-FCL-03027_0'];
      const brideReligion = values['UK-FCL-03270_0'];
      return groomReligion === 'Muslim' && brideReligion === 'Muslim';
    }
 
    // Nikahnama English Translation — show only when Nikahnama is uploaded
    if (fieldCode === 'UK-FCL-03102_0') {
      const groomReligion = values['UK-FCL-03027_0'];
      const brideReligion = values['UK-FCL-03270_0'];
      return groomReligion === 'Muslim' && brideReligion === 'Muslim';
    }
 
    // Religion Conversion Certificate — show when different religion
    if (fieldCode === 'UK-FCL-03246_0') {
      const groomReligion = values['UK-FCL-03027_0'];
      const brideReligion = values['UK-FCL-03270_0'];
      if (!groomReligion || !brideReligion) return false;
      return groomReligion !== brideReligion;
    }
 
    // All other fields — visible by default
    return true;
  },
 
  // ✅ FIELD LEVEL VALIDATION
  validateField(
    fieldCode: string,
    value: any,
    allValues: Record<string, any>
  ): string | null {
 
    // Nikahnama mandatory when both Muslim
    if (fieldCode === 'UK-FCL-03101_0') {
      const groomReligion = allValues['UK-FCL-03027_0'];
      const brideReligion = allValues['UK-FCL-03270_0'];
      if (groomReligion === 'Muslim' && brideReligion === 'Muslim' && !value) {
        return 'Nikahnama is mandatory when both parties are Muslim';
      }
    }
 
    // Court Decree mandatory when Divorced
    if (fieldCode === 'UK-FCL-03041_0') {
      if (allValues['UK-FCL-03039_0'] === 'Divorced' && !value) {
        return 'Court Decree is mandatory for Divorced status';
      }
    }
 
    return null;
  },
 
  // ✅ BEFORE SUBMIT VALIDATION
  onBeforeSubmit(values: Record<string, any>): string | null {
 
    // Cross check — if both Muslim and Nikahnama not uploaded
    const groomReligion = values['UK-FCL-03027_0'];
    const brideReligion = values['UK-FCL-03270_0'];
    if (
      groomReligion === 'Muslim' &&
      brideReligion === 'Muslim' &&
      !values['UK-FCL-03101_0']
    ) {
      return 'Nikahnama document is required for Muslim marriage registration';
    }
 
    return null;
  },
};
 
export default plugin
//changes