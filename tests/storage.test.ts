import { beforeEach, describe, expect, it, vi } from 'vitest';
import { loadData, saveSettings, saveShortcuts, subscribeStorage } from '../src/services/storage';
import { createDefaultSettings, createDefaultShortcuts } from '../src/shared/defaults';

describe('storage fallback (localStorage)', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('returns default settings and shortcuts when nothing is stored', async () => {
    const data = await loadData();
    expect(data.settings).toEqual(createDefaultSettings());
    expect(data.shortcuts).toEqual(createDefaultShortcuts());
  });

  it('persists settings and shortcuts', async () => {
    const settings = createDefaultSettings();
    settings.appearance.theme = 'dark';
    await saveSettings(settings);
    await saveShortcuts([{ id: 'a', title: 'Example', url: 'https://example.com/' }]);
    const data = await loadData();
    expect(data.settings.appearance.theme).toBe('dark');
    expect(data.shortcuts).toEqual([
      { id: 'a', title: 'Example', url: 'https://example.com/' },
    ]);
  });

  it('notifies subscribers about same-page writes', async () => {
    const listener = vi.fn();
    const unsubscribe = subscribeStorage(listener);
    await saveShortcuts([]);
    expect(listener).toHaveBeenCalledWith({ shortcuts: [] });
    unsubscribe();
    await saveShortcuts([]);
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('falls back to defaults when stored data is corrupted', async () => {
    window.localStorage.setItem('bingnewpage:settings', '{broken');
    window.localStorage.setItem('bingnewpage:shortcuts', 'not-an-array');
    const data = await loadData();
    expect(data.settings).toEqual(createDefaultSettings());
    expect(data.shortcuts).toEqual(createDefaultShortcuts());
  });
});
