import React from 'react';
 
export interface ServiceFormPlugin {
  onBeforeSubmit?: (values: Record<string, any>) => string | null | Promise<string | null>;
  validateField?: (fieldCode: string, value: any, allValues: Record<string, any>) => string | null;
  onFieldChange?: (fieldCode: string, value: any, allValues: Record<string, any>) => Record<string, any> | void;
  isFieldVisible?: (fieldCode: string, values: Record<string, any>) => boolean;
  ExtraSection?: React.FC<{ values: Record<string, any>; onChange: (code: string, val: any) => void }>;
}