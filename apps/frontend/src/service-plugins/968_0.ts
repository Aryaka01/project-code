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
const NIKAHNAMA_TRANSLATION = 'UK-FCL-04020_0';

// Religion conversion
const CONVERSION_CERTIFICATE = 'UK-FCL-04022_0';

/* =========================
   MARRIAGE INVITATION
========================= */
const MARRIAGE_INVITATION_FIELD = 'UK-FCL-03018_0'; // Yes/No field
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

function normalizeMaritalStatus(value: unknown): 'unmarried' | 'divorced' | 'widowed' | '' {
  const token = normalize(value).replace(/\s+/g, ' ');
  if (!token) return '';

  if (
    token.includes('unmarried') ||
    token.includes('never married') ||
    ['1', '21', '412872'].includes(token)
  ) {
    return 'unmarried';
  }

  if (
    token.includes('divorc') ||
    ['2', '31', '412873'].includes(token)
  ) {
    return 'divorced';
  }

  if (
    token.includes('widow') ||
    token.includes('widower') ||
    token.includes('widow(er)') ||
    token.includes('wndower') ||
    ['3', '41', '412874'].includes(token)
  ) {
    return 'widowed';
  }

  return '';
}

function isDivorcedStatus(value: unknown): boolean {
  return normalizeMaritalStatus(value) === 'divorced';
}

function isWidowedStatus(value: unknown): boolean {
  return normalizeMaritalStatus(value) === 'widowed';
}

function isMuslim(value: unknown): boolean {
  const token = normalize(value);
  if (!token) return false;

  // Handles label-style values ("Muslim", "Islam") and mixed text values.
  if (token.includes('muslim') || token.includes('islam')) return true;

  // Common coded values seen in master/dropdown data.
  return ['2', '13', '412876'].includes(token);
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

  // Master-data ids from the live 968.0 form config:
  // 3048 = Yes, I Have Invitation Card
  // 3049 = No, I Do Not Have Invitation Card
  if (token === '3048') return true;
  if (token === '3049') return false;

  if (
    token === 'no' ||
    token === 'n' ||
    token === '0' ||
    token === 'false' ||
    token === 'off' ||
    token.startsWith('no') ||
    token.includes('not available') ||
    token.includes("don't have") ||
    token.includes('do not have')
  ) {
    return false;
  }

  if (['yes', 'y', '1', 'true', 'on'].includes(token)) return true;
  if (['available', 'invitation card available'].includes(token)) return true;

  // Handles full-label options like:
  // "Yes, I Have Invitation Card"
  return token.startsWith('yes') || token.includes('available');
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
      return isDivorcedStatus(groomStatus);
    }

    if (fieldCode === GROOM_DEATH_CERTIFICATE) {
      return isWidowedStatus(groomStatus);
    }

    /* =========================
       Bride marital status logic
    ========================= */

    if (fieldCode === BRIDE_COURT_DECREE) {
      return isDivorcedStatus(brideStatus);
    }

    if (fieldCode === BRIDE_DEATH_CERTIFICATE) {
      return isWidowedStatus(brideStatus);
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
      if (!isDivorcedStatus(groomStatus)) updates[GROOM_COURT_DECREE] = null;
      if (!isWidowedStatus(groomStatus)) updates[GROOM_DEATH_CERTIFICATE] = null;
      return updates;
    }

    if (fieldCode === BRIDE_MARITAL_STATUS) {
      if (!isDivorcedStatus(brideStatus)) updates[BRIDE_COURT_DECREE] = null;
      if (!isWidowedStatus(brideStatus)) updates[BRIDE_DEATH_CERTIFICATE] = null;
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

  validateField(fieldCode, value, allValues) {
    const groomStatus = allValues?.[GROOM_MARITAL_STATUS];
    const brideStatus = allValues?.[BRIDE_MARITAL_STATUS];
    const invitationStatus = allValues?.[MARRIAGE_INVITATION_FIELD];

    if (fieldCode === GROOM_COURT_DECREE && isDivorcedStatus(groomStatus) && !value) {
      return 'Upload Court Decree is required';
    }

    if (fieldCode === GROOM_DEATH_CERTIFICATE && isWidowedStatus(groomStatus) && !value) {
      return 'Upload Death Certificate is required';
    }

    if (fieldCode === BRIDE_COURT_DECREE && isDivorcedStatus(brideStatus) && !value) {
      return 'Upload Court Decree is required';
    }

    if (fieldCode === BRIDE_DEATH_CERTIFICATE && isWidowedStatus(brideStatus) && !value) {
      return 'Upload Death Certificate is required';
    }

    if (fieldCode === UPLOAD_INVITATION_CARD_FIELD && isInvitationYes(invitationStatus) && !value) {
      return 'Upload Marriage Invitation Card is required';
    }

    return undefined;
  },

  isFieldRequired(fieldCode, values) {
    if (fieldCode === UPLOAD_INVITATION_CARD_FIELD) {
      return shouldShowInvitationUpload(values);
    }

    return undefined;
  },
};

export default plugin;
