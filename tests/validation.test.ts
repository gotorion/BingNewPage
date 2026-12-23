import { describe, expect, it } from 'vitest';
import { createDefaultSettings } from '../src/shared/defaults';
import { normalizeSettings } from '../src/shared/validation';

describe('normalizeSettings', () => {
  it('returns defaults for missing or broken data', () => {
    expect(normalizeSettings(undefined)).toEqual(createDefaultSettings());
    expect(normalizeSettings('broken')).toEqual(createDefaultSettings());
  });

  it('drops legacy theme, shortcuts and image adjustments', () => {
    const result = normalizeSettings({
      schemaVersion: 1,
      appearance: {
        theme: 'dark',
        showShortcuts: false,
        background: { kind: 'bing-daily', overlay: 200, blur: -5 },
      },
      shortcuts: { source: 'frequent' },
      search: { openInNewTab: true },
    });
    expect(result).toEqual({
      schemaVersion: 1,
      appearance: { background: { kind: 'bing-daily' } },
    });
  });

  it('drops invalid theme and legacy gradient backgrounds', () => {
    const result = normalizeSettings({
      appearance: {
        theme: 'neon',
        background: { kind: 'gradient', gradientId: 'dusk' },
      },
    });
    expect(result.appearance.background).toEqual({ kind: 'bing-daily' });
  });

  it('keeps all valid image background kinds', () => {
    for (const kind of ['bing-daily', 'unsplash']) {
      const result = normalizeSettings({ appearance: { background: { kind } } });
      expect(result.appearance.background).toEqual({ kind });
    }
  });

  it('drops the removed custom and default backgrounds from stored settings', () => {
    for (const kind of ['custom', 'default']) {
      const result = normalizeSettings({ appearance: { background: { kind } } });
      expect(result.appearance.background).toEqual({ kind: 'bing-daily' });
    }
  });
});
