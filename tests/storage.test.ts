import { beforeEach, describe, expect, it, vi } from 'vitest';
import { loadSettings, saveSettings, subscribeStorage } from '../src/services/storage';
import { createDefaultSettings } from '../src/shared/defaults';

describe('storage fallback (localStorage)', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('returns default settings when nothing is stored', async () => {
    expect(await loadSettings()).toEqual(createDefaultSettings());
  });

  it('persists settings', async () => {
    const settings = createDefaultSettings();
    settings.appearance.background = { kind: 'unsplash' };
    await saveSettings(settings);
    const loaded = await loadSettings();
    expect(loaded.appearance.background).toEqual({ kind: 'unsplash' });
  });

  it('notifies subscribers about same-page writes', async () => {
    const listener = vi.fn();
    const unsubscribe = subscribeStorage(listener);
    await saveSettings(createDefaultSettings());
    expect(listener).toHaveBeenCalledWith({ settings: createDefaultSettings() });
    unsubscribe();
    await saveSettings(createDefaultSettings());
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('falls back to defaults when stored data is corrupted', async () => {
    window.localStorage.setItem('bingnewpage:settings', '{broken');
    expect(await loadSettings()).toEqual(createDefaultSettings());
  });
});
