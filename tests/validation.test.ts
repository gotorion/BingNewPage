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
        category: 'city',
        background: { kind: 'unsplash', overlay: 200, blur: -5 },
      },
      shortcuts: { source: 'frequent' },
      search: { openInNewTab: true },
    });
    expect(result).toEqual({
      schemaVersion: 1,
      appearance: { category: 'city' },
    });
  });

  it('keeps every valid category', () => {
    for (const category of ['nature', 'ocean', 'city', 'night', 'renaissance']) {
      const result = normalizeSettings({ appearance: { category } });
      expect(result.appearance.category).toBe(category);
    }
  });

  it('falls back to nature for unknown categories', () => {
    const result = normalizeSettings({ appearance: { category: 'abstract' } });
    expect(result.appearance.category).toBe('nature');
  });

  it('maps legacy wallpaper kinds to nature', () => {
    for (const kind of ['unsplash', 'bing-daily', 'custom', 'default', 'gradient']) {
      const result = normalizeSettings({ appearance: { background: { kind } } });
      expect(result.appearance.category).toBe('nature');
    }
  });
});