'use client';

import { FormEvent, useEffect, useMemo, useState } from 'react';
import apiClient from '@/lib/api-client';
import { useAuth } from '@/hooks/useAuth';

type RoleOption = {
  id: number;
  name: string;
  description?: string | null;
};

type ServiceOption = {
  id: number;
  serviceId: string;
  serviceName: string;
};

type FieldOption = {
  id: number;
  fieldLabel: string;
  fieldCode: string;
  inputType?: string;
};

type FieldPreference = {
  fieldCode: string;
  originalLabel: string;
  customLabel: string;
};

type StaticPreferenceKey =
  | 'applicationId'
  | 'locality'
  | 'currentStatus'
  | 'currentRole'
  | 'ulbOfficial'
  | 'serviceLevelGuarantee';

type PreferencesResponse = {
  fieldPreferences: FieldPreference[];
  staticPreferences: StaticPreferenceKey[] | null;
};

const STATIC_PREFERENCE_OPTIONS: Array<{
  key: StaticPreferenceKey;
  label: string;
}> = [
  { key: 'applicationId', label: 'Application ID' },
  { key: 'locality', label: 'Locality' },
  { key: 'currentStatus', label: 'Current Status' },
  { key: 'currentRole', label: 'Current Role' },
  { key: 'ulbOfficial', label: 'ULB Official' },
  { key: 'serviceLevelGuarantee', label: 'Service level Guarantee' },
];

const DEFAULT_STATIC_PREFERENCES = STATIC_PREFERENCE_OPTIONS.map(
  (option) => option.key,
);

const getErrorMessage = (error: unknown, fallback: string) => {
  if (
    error &&
    typeof error === 'object' &&
    'response' in error &&
    error.response &&
    typeof error.response === 'object' &&
    'data' in error.response
  ) {
    const data = error.response.data as { message?: string | string[] };
    if (Array.isArray(data.message)) {
      return data.message.join(', ');
    }

    if (data.message) {
      return data.message;
    }
  }

  return fallback;
};

export default function AdminConfigPage() {
  const { user, loading } = useAuth();
  const isTenantAdmin = user?.roleName === 'TENANT_ADMIN';

  const [roles, setRoles] = useState<RoleOption[]>([]);
  const [services, setServices] = useState<ServiceOption[]>([]);
  const [fields, setFields] = useState<FieldOption[]>([]);

  const [selectedRoleId, setSelectedRoleId] = useState('');
  const [selectedServiceId, setSelectedServiceId] = useState('');
  const [selectedFieldCode, setSelectedFieldCode] = useState('');
  const [customLabel, setCustomLabel] = useState('');
  const [preferences, setPreferences] = useState<FieldPreference[]>([]);
  const [staticPreferences, setStaticPreferences] = useState<StaticPreferenceKey[]>(
    DEFAULT_STATIC_PREFERENCES,
  );

  const [isRolesLoading, setIsRolesLoading] = useState(false);
  const [isServicesLoading, setIsServicesLoading] = useState(false);
  const [isFieldsLoading, setIsFieldsLoading] = useState(false);
  const [isPreferencesLoading, setIsPreferencesLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  const selectedField = useMemo(
    () => fields.find((field) => field.fieldCode === selectedFieldCode),
    [fields, selectedFieldCode],
  );

  useEffect(() => {
    if (!isTenantAdmin) {
      return;
    }

    const loadRoles = async () => {
      setIsRolesLoading(true);
      setErrorMessage('');

      try {
        const response = await apiClient.get<RoleOption[]>('/admin/config/roles');
        setRoles(response.data || []);
      } catch (error: unknown) {
        setErrorMessage(getErrorMessage(error, 'Failed to load roles'));
      } finally {
        setIsRolesLoading(false);
      }
    };

    loadRoles();
  }, [isTenantAdmin]);

  useEffect(() => {
    if (!selectedRoleId) {
      return;
    }

    const loadServices = async () => {
      setIsServicesLoading(true);
      setErrorMessage('');

      try {
        const response = await apiClient.get<ServiceOption[]>('/admin/config/services', {
          params: { roleId: selectedRoleId },
        });
        setServices(response.data || []);
      } catch (error: unknown) {
        setErrorMessage(getErrorMessage(error, 'Failed to load services'));
      } finally {
        setIsServicesLoading(false);
      }
    };

    loadServices();
  }, [selectedRoleId]);

  useEffect(() => {
    if (!selectedServiceId) {
      return;
    }

    const loadFields = async () => {
      setIsFieldsLoading(true);
      setErrorMessage('');

      try {
        const response = await apiClient.get<FieldOption[]>('/admin/config/fields', {
          params: { serviceId: selectedServiceId, formId: 1 },
        });
        setFields(response.data || []);
      } catch (error: unknown) {
        setErrorMessage(getErrorMessage(error, 'Failed to load fields'));
      } finally {
        setIsFieldsLoading(false);
      }
    };

    loadFields();
  }, [selectedServiceId]);

  useEffect(() => {
    if (!selectedRoleId || !selectedServiceId) {
      return;
    }

    const loadPreferences = async () => {
      setIsPreferencesLoading(true);
      setErrorMessage('');

      try {
        const response = await apiClient.get<PreferencesResponse>(
          '/admin/config/preferences',
          {
            params: {
              roleId: selectedRoleId,
              serviceId: selectedServiceId,
            },
          },
        );
        setPreferences(response.data?.fieldPreferences || []);
        setStaticPreferences(
          response.data?.staticPreferences || DEFAULT_STATIC_PREFERENCES,
        );
      } catch (error: unknown) {
        setErrorMessage(
          getErrorMessage(error, 'Failed to load saved field mappings'),
        );
      } finally {
        setIsPreferencesLoading(false);
      }
    };

    loadPreferences();
  }, [selectedRoleId, selectedServiceId]);

  const handleAddPreference = (event: FormEvent) => {
    event.preventDefault();
    setErrorMessage('');
    setSuccessMessage('');

    if (!selectedField) {
      setErrorMessage('Select a field before adding a mapping');
      return;
    }

    const normalizedLabel = customLabel.trim();
    if (!normalizedLabel) {
      setErrorMessage('Enter a display field name');
      return;
    }

    setPreferences((current) => {
      const nextPreference = {
        fieldCode: selectedField.fieldCode,
        originalLabel: selectedField.fieldLabel,
        customLabel: normalizedLabel,
      };

      const existingIndex = current.findIndex(
        (preference) => preference.fieldCode === selectedField.fieldCode,
      );

      if (existingIndex === -1) {
        return [...current, nextPreference];
      }

      return current.map((preference, index) =>
        index === existingIndex ? nextPreference : preference,
      );
    });

    setSelectedFieldCode('');
    setCustomLabel('');
  };

  const handleRemovePreference = (fieldCode: string) => {
    setPreferences((current) =>
      current.filter((preference) => preference.fieldCode !== fieldCode),
    );
  };

  const handlePreferenceLabelChange = (fieldCode: string, value: string) => {
    setPreferences((current) =>
      current.map((preference) =>
        preference.fieldCode === fieldCode
          ? { ...preference, customLabel: value }
          : preference,
      ),
    );
  };

  const handleSave = async () => {
    setErrorMessage('');
    setSuccessMessage('');

    const cleanedPreferences = preferences
      .map((preference) => ({
        ...preference,
        customLabel: preference.customLabel.trim(),
      }))
      .filter((preference) => preference.customLabel);
    const cleanedStaticPreferences = Array.from(new Set(staticPreferences));

    if (!selectedRoleId) {
      setErrorMessage('Select a role before saving');
      return;
    }

    if (!selectedServiceId) {
      setErrorMessage('Select a service before saving');
      return;
    }

    if (
      cleanedPreferences.length === 0 &&
      cleanedStaticPreferences.length === 0
    ) {
      setErrorMessage(
        'Add at least one field mapping or select at least one static dashboard option before saving',
      );
      return;
    }

    setIsSaving(true);

    try {
      const response = await apiClient.post('/admin/config/preferences', {
        roleId: Number(selectedRoleId),
        serviceId: selectedServiceId,
        fields: cleanedPreferences,
        staticPreferences: cleanedStaticPreferences,
      });

      setPreferences(response.data.preferences || cleanedPreferences);
      setStaticPreferences(
        response.data.staticPreferences || DEFAULT_STATIC_PREFERENCES,
      );
      setSuccessMessage(
        `Preferences saved for ${response.data.userCount} user(s).`,
      );
    } catch (error: unknown) {
      setErrorMessage(getErrorMessage(error, 'Failed to save preferences'));
    } finally {
      setIsSaving(false);
    }
  };

  const handleRoleChange = (roleId: string) => {
    setSelectedRoleId(roleId);
    setServices([]);
    setFields([]);
    setSelectedServiceId('');
    setSelectedFieldCode('');
    setCustomLabel('');
    setPreferences([]);
    setStaticPreferences(DEFAULT_STATIC_PREFERENCES);
    setSuccessMessage('');
  };

  const handleServiceChange = (serviceId: string) => {
    setSelectedServiceId(serviceId);
    setFields([]);
    setSelectedFieldCode('');
    setCustomLabel('');
    setPreferences([]);
    setStaticPreferences(DEFAULT_STATIC_PREFERENCES);
    setSuccessMessage('');
  };

  const handleStaticPreferenceToggle = (key: StaticPreferenceKey) => {
    setStaticPreferences((current) =>
      current.includes(key)
        ? current.filter((item) => item !== key)
        : [...current, key],
    );
  };

  if (loading) {
    return (
      <div className="container-fluid py-4">
        <div className="d-flex justify-content-center p-5">
          <div className="spinner-border text-primary" role="status" />
        </div>
      </div>
    );
  }

  if (!isTenantAdmin) {
    return (
      <div className="container-fluid py-4">
        <div className="alert alert-danger" role="alert">
          <strong>Unauthorized Access</strong>
          <p className="mb-0">Only tenant admins can view this page.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="container-fluid py-4">
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-4">
        <div>
          <h1 className="h4 mb-1">Configure Columns</h1>
          <p className="text-muted mb-0">
            Configure service field display names for users in a selected role.
          </p>
        </div>
        <button
          type="button"
          className="btn btn-primary"
          onClick={handleSave}
          disabled={isSaving}
        >
          {isSaving ? 'Saving...' : 'Save Preferences'}
        </button>
      </div>

      {errorMessage && (
        <div className="alert alert-danger" role="alert">
          {errorMessage}
        </div>
      )}

      {successMessage && (
        <div className="alert alert-success" role="alert">
          {successMessage}
        </div>
      )}

      <div className="row g-3 mb-4">
        <div className="col-12 col-lg-6">
          <label htmlFor="configRole" className="form-label">
            Select Role
          </label>
          <select
            id="configRole"
            className="form-select"
            value={selectedRoleId}
            onChange={(event) => handleRoleChange(event.target.value)}
            disabled={isRolesLoading}
          >
            <option value="">
              {isRolesLoading ? 'Loading roles...' : 'Select Role'}
            </option>
            {roles.map((role) => (
              <option key={role.id} value={role.id}>
                {role.name}
              </option>
            ))}
          </select>
          {!isRolesLoading && roles.length === 0 && (
            <div className="form-text">No roles found for this tenant.</div>
          )}
        </div>

        <div className="col-12 col-lg-6">
          <label htmlFor="configService" className="form-label">
            Select Service
          </label>
          <select
            id="configService"
            className="form-select"
            value={selectedServiceId}
            onChange={(event) => handleServiceChange(event.target.value)}
            disabled={!selectedRoleId || isServicesLoading}
          >
            <option value="">
              {isServicesLoading ? 'Loading services...' : 'Select Service'}
            </option>
            {services.map((service) => (
              <option key={service.serviceId} value={service.serviceId}>
                {service.serviceName} ({service.serviceId})
              </option>
            ))}
          </select>
          {selectedRoleId && !isServicesLoading && services.length === 0 && (
            <div className="form-text">
              No published workflow services found for this role.
            </div>
          )}
        </div>
      </div>

      <form className="border rounded p-3 mb-4 bg-white" onSubmit={handleAddPreference}>
        <div className="row g-3 align-items-end">
          <div className="col-12 col-lg-5">
            <label htmlFor="configField" className="form-label">
              Select Field
            </label>
            <select
              id="configField"
              className="form-select"
              value={selectedFieldCode}
              onChange={(event) => setSelectedFieldCode(event.target.value)}
              disabled={!selectedServiceId || isFieldsLoading}
            >
              <option value="">
                {isFieldsLoading ? 'Loading fields...' : 'Select Field'}
              </option>
              {fields.map((field) => (
                <option key={field.id} value={field.fieldCode}>
                  {field.fieldLabel} ({field.fieldCode})
                </option>
              ))}
            </select>
            {selectedServiceId && !isFieldsLoading && fields.length === 0 && (
              <div className="form-text">No fields found for this service.</div>
            )}
          </div>

          <div className="col-12 col-lg-5">
            <label htmlFor="customLabel" className="form-label">
              Display Field Name
            </label>
            <input
              id="customLabel"
              className="form-control"
              value={customLabel}
              onChange={(event) => setCustomLabel(event.target.value)}
              placeholder="Application Number"
              disabled={!selectedFieldCode}
            />
          </div>

          <div className="col-12 col-lg-2 d-grid">
            <button type="submit" className="btn btn-outline-primary">
              Add Field
            </button>
          </div>
        </div>
      </form>

      <div className="border rounded p-3 mb-4 bg-white">
        <div className="mb-3">
          <h2 className="h6 mb-1">Static Dashboard Preferences</h2>
          <p className="text-muted mb-0">
            Choose which existing dashboard columns should remain visible for
            the selected role and service.
          </p>
        </div>

        <div className="row g-2">
          {STATIC_PREFERENCE_OPTIONS.map((option) => (
            <div key={option.key} className="col-12 col-md-6 col-xl-4">
              <div className="form-check border rounded px-3 py-2 h-100">
                <input
                  id={`staticPreference-${option.key}`}
                  className="form-check-input"
                  type="checkbox"
                  checked={staticPreferences.includes(option.key)}
                  onChange={() => handleStaticPreferenceToggle(option.key)}
                />
                <label
                  htmlFor={`staticPreference-${option.key}`}
                  className="form-check-label"
                >
                  {option.label}
                </label>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="table-responsive bg-white border rounded">
        <table className="table table-striped table-hover align-middle mb-0">
          <thead>
            <tr>
              <th>Field Code</th>
              <th>Original Label</th>
              <th>Custom Display Label</th>
              <th className="text-end">Action</th>
            </tr>
          </thead>
          <tbody>
            {preferences.length === 0 ? (
              <tr>
                <td colSpan={4} className="text-center text-muted py-4">
                  {isPreferencesLoading
                    ? 'Loading saved field mappings...'
                    : 'No field mappings added yet.'}
                </td>
              </tr>
            ) : (
              preferences.map((preference) => (
                <tr key={preference.fieldCode}>
                  <td>
                    <span className="fw-semibold">{preference.fieldCode}</span>
                  </td>
                  <td>{preference.originalLabel}</td>
                  <td>
                    <input
                      className="form-control"
                      value={preference.customLabel}
                      onChange={(event) =>
                        handlePreferenceLabelChange(
                          preference.fieldCode,
                          event.target.value,
                        )
                      }
                    />
                  </td>
                  <td className="text-end">
                    <button
                      type="button"
                      className="btn btn-sm btn-outline-danger"
                      onClick={() => handleRemovePreference(preference.fieldCode)}
                    >
                      Remove
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
