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

type UserOption = {
  id: string;
  email: string;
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
  userPreferences: Array<{
    userId: string;
    email: string;
    fieldPreferences: FieldPreference[];
    staticPreferences: StaticPreferenceKey[] | null;
  }>;
};

type UserPreferenceSummary = PreferencesResponse['userPreferences'][number];

type SavePreferencesResponse = {
  preferences: FieldPreference[];
  staticPreferences: StaticPreferenceKey[] | null;
  userCount: number;
  userPreferences: UserPreferenceSummary[];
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
  const [users, setUsers] = useState<UserOption[]>([]);
  const [fields, setFields] = useState<FieldOption[]>([]);

  const [selectedRoleId, setSelectedRoleId] = useState('');
  const [selectedServiceId, setSelectedServiceId] = useState('');
  const [selectedUserId, setSelectedUserId] = useState('');
  const [selectedFieldCode, setSelectedFieldCode] = useState('');
  const [customLabel, setCustomLabel] = useState('');
  const [preferences, setPreferences] = useState<FieldPreference[]>([]);
  const [userPreferenceRows, setUserPreferenceRows] = useState<
    UserPreferenceSummary[]
  >([]);
  const [staticPreferences, setStaticPreferences] = useState<StaticPreferenceKey[]>(
    DEFAULT_STATIC_PREFERENCES,
  );

  const [isRolesLoading, setIsRolesLoading] = useState(false);
  const [isServicesLoading, setIsServicesLoading] = useState(false);
  const [isUsersLoading, setIsUsersLoading] = useState(false);
  const [isFieldsLoading, setIsFieldsLoading] = useState(false);
  const [isPreferencesLoading, setIsPreferencesLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  const selectedField = useMemo(
    () => fields.find((field) => field.fieldCode === selectedFieldCode),
    [fields, selectedFieldCode],
  );

  const flattenedPreferenceRows = useMemo(
    () =>
      userPreferenceRows.flatMap((userPreference) => {
        if (userPreference.fieldPreferences.length === 0) {
          return [
            {
              key: `${userPreference.userId}-empty`,
              userId: userPreference.userId,
              email: userPreference.email,
              fieldCode: '',
              originalLabel: '',
              customLabel: '',
              isEmpty: true,
            },
          ];
        }

        return userPreference.fieldPreferences.map((preference) => ({
          key: `${userPreference.userId}-${preference.fieldCode}`,
          userId: userPreference.userId,
          email: userPreference.email,
          fieldCode: preference.fieldCode,
          originalLabel: preference.originalLabel,
          customLabel: preference.customLabel,
          isEmpty: false,
        }));
      }),
    [userPreferenceRows],
  );

  useEffect(() => {
    if (!isTenantAdmin) {
      return;
    }

    const loadServices = async () => {
      setIsServicesLoading(true);
      setErrorMessage('');

      try {
        const response = await apiClient.get<ServiceOption[]>(
          '/admin/config/services',
        );
        setServices(response.data || []);
      } catch (error: unknown) {
        setErrorMessage(getErrorMessage(error, 'Failed to load services'));
      } finally {
        setIsServicesLoading(false);
      }
    };

    loadServices();
  }, [isTenantAdmin]);

  useEffect(() => {
    if (!selectedServiceId) {
      return;
    }

    const loadRoles = async () => {
      setIsRolesLoading(true);
      setErrorMessage('');

      try {
        const response = await apiClient.get<RoleOption[]>(
          '/admin/config/roles/by-service',
          {
            params: { serviceId: selectedServiceId },
          },
        );
        setRoles(response.data || []);
      } catch (error: unknown) {
        setErrorMessage(getErrorMessage(error, 'Failed to load roles'));
      } finally {
        setIsRolesLoading(false);
      }
    };

    loadRoles();
  }, [selectedServiceId]);

  useEffect(() => {
    if (!selectedRoleId) {
      return;
    }

    const loadUsers = async () => {
      setIsUsersLoading(true);
      setErrorMessage('');

      try {
        const response = await apiClient.get<UserOption[]>('/admin/config/users', {
          params: { roleId: selectedRoleId },
        });
        setUsers(response.data || []);
      } catch (error: unknown) {
        setErrorMessage(getErrorMessage(error, 'Failed to load users'));
      } finally {
        setIsUsersLoading(false);
      }
    };

    loadUsers();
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
              ...(selectedUserId ? { userId: selectedUserId } : {}),
            },
          },
        );
        setPreferences(response.data?.fieldPreferences || []);
        setStaticPreferences(
          response.data?.staticPreferences || DEFAULT_STATIC_PREFERENCES,
        );
        setUserPreferenceRows(response.data?.userPreferences || []);
      } catch (error: unknown) {
        setErrorMessage(
          getErrorMessage(error, 'Failed to load saved field mappings'),
        );
      } finally {
        setIsPreferencesLoading(false);
      }
    };

    loadPreferences();
  }, [selectedRoleId, selectedServiceId, selectedUserId]);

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

    const nextPreference = {
      fieldCode: selectedField.fieldCode,
      originalLabel: selectedField.fieldLabel,
      customLabel: normalizedLabel,
    };

    setPreferences((current) => {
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

    setUserPreferenceRows((current) =>
      current.map((userPreference) => {
        if (selectedUserId && userPreference.userId !== selectedUserId) {
          return userPreference;
        }

        const existingIndex = userPreference.fieldPreferences.findIndex(
          (preference) => preference.fieldCode === selectedField.fieldCode,
        );

        if (existingIndex === -1) {
          return {
            ...userPreference,
            fieldPreferences: [...userPreference.fieldPreferences, nextPreference],
          };
        }

        return {
          ...userPreference,
          fieldPreferences: userPreference.fieldPreferences.map((preference, index) =>
            index === existingIndex ? nextPreference : preference,
          ),
        };
      }),
    );

    setSelectedFieldCode('');
    setCustomLabel('');
  };

  const handleRemovePreference = (userId: string, fieldCode: string) => {
    setUserPreferenceRows((current) =>
      current.map((userPreference) =>
        userPreference.userId === userId
          ? {
              ...userPreference,
              fieldPreferences: userPreference.fieldPreferences.filter(
                (preference) => preference.fieldCode !== fieldCode,
              ),
            }
          : userPreference,
      ),
    );

    if (selectedUserId && selectedUserId === userId) {
      setPreferences((current) =>
        current.filter((preference) => preference.fieldCode !== fieldCode),
      );
    }
  };

  const handlePreferenceLabelChange = (
    userId: string,
    fieldCode: string,
    value: string,
  ) => {
    setUserPreferenceRows((current) =>
      current.map((userPreference) =>
        userPreference.userId === userId
          ? {
              ...userPreference,
              fieldPreferences: userPreference.fieldPreferences.map((preference) =>
                preference.fieldCode === fieldCode
                  ? { ...preference, customLabel: value }
                  : preference,
              ),
            }
          : userPreference,
      ),
    );

    if (selectedUserId && selectedUserId === userId) {
      setPreferences((current) =>
        current.map((preference) =>
          preference.fieldCode === fieldCode
            ? { ...preference, customLabel: value }
            : preference,
        ),
      );
    }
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
    const cleanedUserPreferences = userPreferenceRows.map((userPreference) => ({
      userId: userPreference.userId,
      fields: userPreference.fieldPreferences
        .map((preference) => ({
          ...preference,
          customLabel: preference.customLabel.trim(),
        }))
        .filter((preference) => preference.customLabel),
    }));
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
      cleanedUserPreferences.every((userPreference) => userPreference.fields.length === 0) &&
      cleanedStaticPreferences.length === 0
    ) {
      setErrorMessage(
        'Add at least one field mapping or select at least one static dashboard option before saving',
      );
      return;
    }

    setIsSaving(true);

    try {
      const response = await apiClient.post<SavePreferencesResponse>(
        '/admin/config/preferences',
        {
          roleId: Number(selectedRoleId),
          serviceId: selectedServiceId,
          ...(selectedUserId ? { userId: selectedUserId } : {}),
          fields: selectedUserId
            ? cleanedPreferences
            : [],
          ...(selectedUserId
            ? {}
            : { userPreferences: cleanedUserPreferences }),
          staticPreferences: cleanedStaticPreferences,
        },
      );

      setPreferences(response.data.preferences || cleanedPreferences);
      setStaticPreferences(
        response.data.staticPreferences || DEFAULT_STATIC_PREFERENCES,
      );
      setUserPreferenceRows(response.data.userPreferences || []);
      setSuccessMessage(
        `Preferences saved for ${response.data.userCount} user(s).`,
      );
    } catch (error: unknown) {
      setErrorMessage(getErrorMessage(error, 'Failed to save preferences'));
    } finally {
      setIsSaving(false);
    }
  };

  const resetPreferenceState = () => {
    setSelectedFieldCode('');
    setCustomLabel('');
    setPreferences([]);
    setUserPreferenceRows([]);
    setStaticPreferences(DEFAULT_STATIC_PREFERENCES);
    setSuccessMessage('');
  };

  const handleServiceChange = (serviceId: string) => {
    setSelectedServiceId(serviceId);
    setRoles([]);
    setUsers([]);
    setFields([]);
    setSelectedRoleId('');
    setSelectedUserId('');
    resetPreferenceState();
  };

  const handleRoleChange = (roleId: string) => {
    setSelectedRoleId(roleId);
    setUsers([]);
    setSelectedUserId('');
    resetPreferenceState();
  };

  const handleUserChange = (userId: string) => {
    setSelectedUserId(userId);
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
            Configure service field display names for a role or a specific user.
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
        <div className="col-12 col-lg-4">
          <label htmlFor="configService" className="form-label">
            Select Service
          </label>
          <select
            id="configService"
            className="form-select"
            value={selectedServiceId}
            onChange={(event) => handleServiceChange(event.target.value)}
            disabled={isServicesLoading}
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
          {!isServicesLoading && services.length === 0 && (
            <div className="form-text">No services found for this tenant.</div>
          )}
        </div>

        <div className="col-12 col-lg-4">
          <label htmlFor="configRole" className="form-label">
            Select Role
          </label>
          <select
            id="configRole"
            className="form-select"
            value={selectedRoleId}
            onChange={(event) => handleRoleChange(event.target.value)}
            disabled={!selectedServiceId || isRolesLoading}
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
          {selectedServiceId && !isRolesLoading && roles.length === 0 && (
            <div className="form-text">
              No roles found in the selected service workflow.
            </div>
          )}
        </div>

        <div className="col-12 col-lg-4">
          <label htmlFor="configUser" className="form-label">
            Select User (Optional)
          </label>
          <select
            id="configUser"
            className="form-select"
            value={selectedUserId}
            onChange={(event) => handleUserChange(event.target.value)}
            disabled={!selectedRoleId || isUsersLoading}
          >
            <option value="">
              {isUsersLoading ? 'Loading users...' : 'Apply to all users in role'}
            </option>
            {users.map((selectedUser) => (
              <option key={selectedUser.id} value={selectedUser.id}>
                {selectedUser.email}
              </option>
            ))}
          </select>
          {selectedRoleId && !isUsersLoading && users.length === 0 && (
            <div className="form-text">
              No users found for this role in this tenant.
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
              <th>User Email</th>
              <th>Field Code</th>
              <th>Original Label</th>
              <th>Custom Display Label</th>
              <th className="text-end">Action</th>
            </tr>
          </thead>
          <tbody>
            {flattenedPreferenceRows.length === 0 ? (
              <tr>
                <td colSpan={5} className="text-center text-muted py-4">
                  {isPreferencesLoading
                    ? 'Loading saved field mappings...'
                    : 'No field mappings found for the selected role or user.'}
                </td>
              </tr>
            ) : (
              flattenedPreferenceRows.map((row) => (
                <tr key={row.key}>
                  <td className="fw-semibold">{row.email || '-'}</td>
                  {row.isEmpty ? (
                    <td colSpan={4} className="text-muted">
                      No field mappings saved for this user.
                    </td>
                  ) : (
                    <>
                      <td>
                        <span className="fw-semibold">{row.fieldCode}</span>
                      </td>
                      <td>{row.originalLabel}</td>
                      <td>
                        <input
                          className="form-control"
                          value={row.customLabel}
                          onChange={(event) =>
                            handlePreferenceLabelChange(
                              row.userId,
                              row.fieldCode,
                              event.target.value,
                            )
                          }
                        />
                      </td>
                      <td className="text-end">
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-danger"
                          onClick={() =>
                            handleRemovePreference(row.userId, row.fieldCode)
                          }
                        >
                          Remove
                        </button>
                      </td>
                    </>
                  )}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
