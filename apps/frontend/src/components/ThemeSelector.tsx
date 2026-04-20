'use client';
import React from 'react';
import { useTheme } from '@/hooks/useTheme';
import { useThemes } from '@/hooks/useThemes';

export default function ThemeSelector({ tenantId = 1 }: { tenantId?: number }) {
  const { theme, changeTheme, mounted } = useTheme();
  const { data: themes = [], isLoading } = useThemes(tenantId);

  if (!mounted || isLoading) return null;

  return (
    <div className="theme-selector">
      <select
        value={theme}
        onChange={(e) => changeTheme(e.target.value as any)}
        style={{
          padding: '8px 16px',
          borderRadius: '6px',
          border: '1px solid var(--border-color)',
          backgroundColor: 'var(--background-color)',
          color: 'var(--text-color)',
          cursor: 'pointer',
          fontFamily: 'Montserrat, sans-serif',
          fontSize: '14px',
          fontWeight: 500,
          transition: 'all 0.3s ease',
        }}
      >
        {themes.map((themeOption) => (
          <option key={themeOption.id} value={themeOption.id}>
            {themeOption.label}
          </option>
        ))}
      </select>
    </div>
  );
}
