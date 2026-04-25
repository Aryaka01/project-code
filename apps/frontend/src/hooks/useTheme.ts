'use client';
import { useEffect, useState } from 'react';

export const ACTIVE_TENANT_SLUG_STORAGE_KEY = 'activeTenantSlug';

const TENANT_THEME_ALIASES: Record<string, string> = {
  cp: 'cpcb',
  cpcb: 'cpcb',
  nmc: 'nmc',
  tsra: 'rera',
  trsra: 'rera',
  trera: 'rera',
  rera: 'rera',
  default: 'default',
};

function normalizeThemeValue(value?: string | null) {
  const normalizedValue = String(value || '')
    .trim()
    .toLowerCase();

  return TENANT_THEME_ALIASES[normalizedValue] ?? normalizedValue ?? 'default';
}

export function resolveTenantTheme(tenantSlug?: string | null, availableThemes?: unknown) {
  const normalizedTenantTheme = normalizeThemeValue(tenantSlug);

  if (normalizedTenantTheme !== 'default') {
    return normalizedTenantTheme;
  }

  if (Array.isArray(availableThemes)) {
    for (const theme of availableThemes) {
      if (typeof theme === 'string') {
        const normalizedTheme = normalizeThemeValue(theme);
        if (normalizedTheme !== 'default') return normalizedTheme;
        continue;
      }

      if (theme && typeof theme === 'object') {
        const themeRecord = theme as Record<string, unknown>;
        const candidate = normalizeThemeValue(
          String(themeRecord.id ?? themeRecord.name ?? ''),
        );

        if (candidate !== 'default') return candidate;
      }
    }
  }

  return 'default';
}

export function useTheme() {
  const [theme, setTheme] = useState<string>('default');
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    const savedTheme = normalizeThemeValue(localStorage.getItem('theme'));
    setTheme(savedTheme);
    document.documentElement.setAttribute('data-theme', savedTheme);
  }, []);

  const changeTheme = (newTheme: string) => {
    const normalizedTheme = normalizeThemeValue(newTheme);
    document.documentElement.setAttribute('data-theme', normalizedTheme);
    localStorage.setItem('theme', normalizedTheme);
    setTheme(normalizedTheme);
  };

  return { theme, changeTheme, mounted };
}
