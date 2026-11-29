import { useState } from 'react';

/** Key of the collapsed sidebar (T-80) in localStorage: per device, like the colour scheme. */
export const SIDEBAR_STORAGE_KEY = 'hochbeet-sidebar';

export function readSidebarCollapsed(): boolean {
  try {
    return localStorage.getItem(SIDEBAR_STORAGE_KEY) === 'collapsed';
  } catch {
    return false;
  }
}

/**
 * Whether the desktop sidebar is collapsed to its icon rail. Expanded by default; the choice
 * stays on this device. Storage errors (private mode) only lose the memory, not the toggle.
 */
export function useSidebarCollapsed() {
  const [collapsed, setCollapsed] = useState(readSidebarCollapsed);
  const toggle = () => {
    setCollapsed((current) => {
      const next = !current;
      try {
        if (next) localStorage.setItem(SIDEBAR_STORAGE_KEY, 'collapsed');
        else localStorage.removeItem(SIDEBAR_STORAGE_KEY);
      } catch {
        // Not stored, still toggled.
      }
      return next;
    });
  };
  return { collapsed, toggle };
}
