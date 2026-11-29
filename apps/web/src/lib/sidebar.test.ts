import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { readSidebarCollapsed, SIDEBAR_STORAGE_KEY, useSidebarCollapsed } from './sidebar';

describe('useSidebarCollapsed', () => {
  afterEach(() => {
    localStorage.clear();
  });

  it('starts expanded and remembers the choice on this device', () => {
    const { result } = renderHook(() => useSidebarCollapsed());
    expect(result.current.collapsed).toBe(false);
    act(() => {
      result.current.toggle();
    });
    expect(result.current.collapsed).toBe(true);
    expect(localStorage.getItem(SIDEBAR_STORAGE_KEY)).toBe('collapsed');
    expect(renderHook(() => useSidebarCollapsed()).result.current.collapsed).toBe(true);

    act(() => {
      result.current.toggle();
    });
    expect(result.current.collapsed).toBe(false);
    expect(readSidebarCollapsed()).toBe(false);
  });

  it('ignores unknown stored values', () => {
    localStorage.setItem(SIDEBAR_STORAGE_KEY, 'yes');
    expect(readSidebarCollapsed()).toBe(false);
  });
});
