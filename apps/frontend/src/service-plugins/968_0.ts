<<<<<<< HEAD
import type { ServiceFormPlugin } from './_types';

/* =========================
   PLACE YOUR FIELD CODES HERE
========================= */

// Groom
const GROOM_MARITAL_STATUS = 'UK-FCL-03039_0'; // select: Unmarried / Divorced / Widower
const GROOM_COURT_DECREE = 'UK-FCL-04017_0';
const GROOM_DEATH_CERTIFICATE = 'UK-FCL-03245_0';
const GROOM_RELIGION = 'UK-FCL-03027_0';

// Bride
const BRIDE_MARITAL_STATUS = 'UK-FCL-04018_0'; // select: Unmarried / Divorced / Widower
const BRIDE_COURT_DECREE = 'UK-FCL-03278_0';
const BRIDE_DEATH_CERTIFICATE = 'UK-FCL-03338_0';
const BRIDE_RELIGION = 'UK-FCL-03270_0';

// Nikahnama
const SOLEMNIZER_RELIGION = 'UK-FCL-03045_0'; // select
const NIKAHNAMA_UPLOAD = 'UK-FCL-04019_0';
const NIKAHNAMA_TRANSLATION = 'UUK-FCL-04020_0';

// Religion conversion
const CONVERSION_CERTIFICATE = 'UK-FCL-04022_0';

/* =========================
   MARRIAGE INVITATION
========================= */
const MARRIAGE_INVITATION_FIELD = '	UK-FCL-03018_0'; // Yes/No field
const UPLOAD_INVITATION_CARD_FIELD = 'UK-FCL-03019_0'; // add field code later (Upload field)

/**
 * Normalize select / multiselect value
 */
function normalize(value: unknown): string {
  if (value === null || value === undefined) return '';

  let v: unknown = value;
  if (Array.isArray(v)) {
    v = v.length > 0 ? v[0] : '';
  }

  if (v && typeof v === 'object') {
    const obj = v as Record<string, unknown>;
    v = obj.value ?? obj.code ?? obj.id ?? obj.label ?? obj.name ?? '';
  }

  return String(v).trim().toLowerCase();
}

function isOneOf(value: unknown, candidates: string[]): boolean {
  const token = normalize(value);
  return candidates.some((c) => token === String(c).trim().toLowerCase());
}

function isMuslim(value: unknown): boolean {
  const token = normalize(value);
  if (!token) return false;

  // Handles label-style values ("Muslim", "Islam") and mixed text values.
  if (token.includes('muslim') || token.includes('islam')) return true;

  // Common coded values seen in master/dropdown data.
  return ['2'].includes(token);
}

function shouldShowNikahnama(values: Record<string, any>): boolean {
  const solemnizerReligion = values[SOLEMNIZER_RELIGION];
  const groomReligion = values[GROOM_RELIGION];
  const brideReligion = values[BRIDE_RELIGION];

  if (isMuslim(solemnizerReligion)) return true;
  if (isMuslim(groomReligion) && isMuslim(brideReligion)) return true;
  return false;
}

function isInvitationYes(value: unknown): boolean {
  const token = normalize(value).replace(/\s+/g, ' ');
  if (!token) return false;

  if (['yes', 'y', '1', 'true', 'on'].includes(token)) return true;

  // Handles full-label options like:
  // "Yes, I Have Invitation Card"
  return token.startsWith('yes');
}

function shouldShowInvitationUpload(values: Record<string, any>): boolean {
  if (!MARRIAGE_INVITATION_FIELD) return false;
  return isInvitationYes(values[MARRIAGE_INVITATION_FIELD]);
}

const plugin: ServiceFormPlugin = {
  isFieldVisible(fieldCode, values) {
    const groomStatus = values[GROOM_MARITAL_STATUS];
    const brideStatus = values[BRIDE_MARITAL_STATUS];
    const groomReligion = values[GROOM_RELIGION];
    const brideReligion = values[BRIDE_RELIGION];

    /* =========================
       Groom marital status logic
    ========================= */

    if (fieldCode === GROOM_COURT_DECREE) {
      return isOneOf(groomStatus, ['divorced', '2']);
    }

    if (fieldCode === GROOM_DEATH_CERTIFICATE) {
      return isOneOf(groomStatus, ['widower', 'widow(er)', '3']);
    }

    /* =========================
       Bride marital status logic
    ========================= */

    if (fieldCode === BRIDE_COURT_DECREE) {
      return isOneOf(brideStatus, ['divorced', '2']);
    }

    if (fieldCode === BRIDE_DEATH_CERTIFICATE) {
      return isOneOf(brideStatus, ['widow', 'widower', 'widow(er)', '3']);
    }

    /* =========================
       Nikahnama logic
    ========================= */

    if (fieldCode === NIKAHNAMA_UPLOAD) {
      return shouldShowNikahnama(values);
    }

    if (fieldCode === NIKAHNAMA_TRANSLATION) {
      return shouldShowNikahnama(values) && Boolean(values[NIKAHNAMA_UPLOAD]);
    }

    /* =========================
       Religion conversion logic
    ========================= */

    if (fieldCode === CONVERSION_CERTIFICATE) {
      const g = normalize(groomReligion);
      const b = normalize(brideReligion);
      if (!g || !b) return false;
      return g !== b;
    }

    /* =========================
       Marriage invitation logic
    ========================= */
    if (
      MARRIAGE_INVITATION_FIELD &&
      UPLOAD_INVITATION_CARD_FIELD &&
      fieldCode === UPLOAD_INVITATION_CARD_FIELD
    ) {
      return shouldShowInvitationUpload(values);
    }

    /* =========================
       Default
    ========================= */

    return true;
  },

  onFieldChange(fieldCode, value, allValues) {
    const updates: Record<string, any> = {};
    const nextValues = { ...(allValues || {}), [fieldCode]: value };

    // If marriage invitation != Yes, clear upload invitation card.
    if (
      MARRIAGE_INVITATION_FIELD &&
      UPLOAD_INVITATION_CARD_FIELD &&
      fieldCode === MARRIAGE_INVITATION_FIELD &&
      !isInvitationYes(value)
    ) {
      updates[UPLOAD_INVITATION_CARD_FIELD] = null;
    }

    const groomStatus = fieldCode === GROOM_MARITAL_STATUS ? value : undefined;
    const brideStatus = fieldCode === BRIDE_MARITAL_STATUS ? value : undefined;

    if (fieldCode === GROOM_MARITAL_STATUS) {
      if (!isOneOf(groomStatus, ['divorced', '2'])) updates[GROOM_COURT_DECREE] = null;
      if (!isOneOf(groomStatus, ['widower', 'widow(er)', '3'])) updates[GROOM_DEATH_CERTIFICATE] = null;
      return updates;
    }

    if (fieldCode === BRIDE_MARITAL_STATUS) {
      if (!isOneOf(brideStatus, ['divorced', '2'])) updates[BRIDE_COURT_DECREE] = null;
      if (!isOneOf(brideStatus, ['widow', 'widower', 'widow(er)', '3'])) updates[BRIDE_DEATH_CERTIFICATE] = null;
      return updates;
    }

    if (
      [SOLEMNIZER_RELIGION, GROOM_RELIGION, BRIDE_RELIGION].includes(fieldCode) &&
      !shouldShowNikahnama(nextValues)
    ) {
      return {
        [NIKAHNAMA_UPLOAD]: null,
        [NIKAHNAMA_TRANSLATION]: null,
      };
    }

    if (fieldCode === NIKAHNAMA_UPLOAD && !value) {
      return {
        [NIKAHNAMA_TRANSLATION]: null,
      };
    }

    return Object.keys(updates).length ? updates : undefined;
  },
};

export default plugin;
=======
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
>>>>>>> e10c09859b261c94b32f4b370b1954353585f7fc
