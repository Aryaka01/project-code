import type { ServiceFormPlugin } from './_types';
import MapLocationPicker from '../components/investor/MapLocationPicker';
import React from 'react';

type ExtraSectionProps = {
  values: Record<string, any>;
  addMoreValues: Record<number, any[]>;
  onChange: (fieldCode: string, value: any) => void;
  pageIndex: number;
  placement?: 'button' | 'map';
};

function parseDate(val: any): Date | null {
  if (!val) return null;
  if (val instanceof Date) return isNaN(val.getTime()) ? null : val;

  const strVal = String(val).trim();
  if (/^\d{2}\/\d{2}\/\d{4}$/.test(strVal)) {
    const [month, day, year] = strVal.split('/').map((part) => parseInt(part, 10));
    const dt = new Date(year, month - 1, day, 0, 0, 0, 0);
    return isNaN(dt.getTime()) ? null : dt;
  }

  return null;
}

function isNumberValue(value: any): boolean {
  return value !== undefined && value !== null && value !== '' && !Number.isNaN(Number(value));
}

function normalizeFloat(value: any): number | null {
  if (!isNumberValue(value)) return null;
  const num = Number(value);
  return Number.isFinite(num) ? num : null;
}

function roundValue(value: number, decimals = 6): number {
  const factor = Math.pow(10, decimals);
  return Math.round(value * factor) / factor;
}

const LocationPickerSection: React.FC<ExtraSectionProps> = ({ values, onChange, pageIndex, placement }) => {
  // This hoarding form should render the map section only on the second page (pageIndex 1).
  if (pageIndex !== 1) {
    return null;
  }

  const latitude = normalizeFloat(values['UK-FCL-04399_0']);
  const longitude = normalizeFloat(values['UK-FCL-04400_0']);

  const handleLocationChange = (lat: number, lon: number) => {
    onChange('UK-FCL-04399_0', roundValue(lat));
    onChange('UK-FCL-04400_0', roundValue(lon));
  };

  // placement: 'button' renders only the detect button+info; 'map' renders only the map UI.
  const showButton = placement === 'button';
  const showMap = placement === 'map';

  return React.createElement(MapLocationPicker, {
    latitude: latitude ?? undefined,
    longitude: longitude ?? undefined,
    onChange: handleLocationChange,
    disabled: false,
    showButton,
    showMap,
  });
};

const plugin: ServiceFormPlugin = {
  validateField(fieldCode, value, allValues) {
    if (fieldCode === 'UK-FCL-04399_0') {
      if (value === undefined || value === null || String(value).trim() === '') {
        return null;
      }
      const numeric = Number(value);
      if (Number.isNaN(numeric)) {
        return 'Latitude must be a valid number.';
      }
      if (numeric < -90 || numeric > 90) {
        return 'Latitude must be between -90 and +90.';
      }
      return null;
    }

    if (fieldCode === 'UK-FCL-04400_0') {
      if (value === undefined || value === null || String(value).trim() === '') {
        return null;
      }
      const numeric = Number(value);
      if (Number.isNaN(numeric)) {
        return 'Longitude must be a valid number.';
      }
      if (numeric < -180 || numeric > 180) {
        return 'Longitude must be between -180 and +180.';
      }
      return null;
    }

    if (!String(fieldCode).includes('04350')) {
      return null;
    }

    if (!value) {
      return null;
    }

    let startDateValue = null;
    for (const key in allValues) {
      if (String(key).includes('04353')) {
        startDateValue = allValues[key];
        break;
      }
    }

    if (!startDateValue) {
      return null;
    }

    const startDate = parseDate(startDateValue);
    const endDate = parseDate(value);
    if (!startDate || !endDate) {
      return null;
    }

    if (endDate <= startDate) {
      return 'End Date must be greater than Start Date';
    }

    return null;
  },

  isFieldVisible(fieldCode) {
    if (fieldCode === 'UK-FCL-04398_0') {
      return false;
    }
    return undefined;
  },

  getFieldMeta(fieldCode, _values) {
    if (fieldCode === 'UK-FCL-04399_0') {
      return {
        helperText: 'Enter the exact latitude. Range: -90 to +90.',
      };
    }
    if (fieldCode === 'UK-FCL-04400_0') {
      return {
        helperText: 'Enter the exact longitude. Range: -180 to +180.',
      };
    }
    return { helperText: undefined, helperTextStyle: undefined };
  },

  getFieldDefaultValue(fieldCode) {
    if (fieldCode === 'UK-FCL-04403_0') {
      return 'Nashik';
    }
    return undefined;
  },

  ExtraSection: LocationPickerSection,
};

export default plugin;
