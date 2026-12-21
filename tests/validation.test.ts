import { describe, expect, it } from 'vitest';
import { createDefaultSettings } from '../src/shared/defaults';
import {
  getShortcutDraftErrors,
  normalizeSettings,
  normalizeStoredShortcuts,
  normalizeUrlInput,
  validateShortcutDraft,
} from '../src/shared/validation';

describe('normalizeUrlInput', () => {
  it('adds https:// when no protocol is given', () => {
    expect(normalizeUrlInput('github.com')).toEqual({
      ok: true,
      value: 'https://github.com/',
    });
    expect(normalizeUrlInput('www.bing.com/search?q=test')).toEqual({
      ok: true,
      value: 'https://www.bing.com/search?q=test',
    });
  });

  it('keeps http/https URLs and handles host:port inputs', () => {
    expect(normalizeUrlInput('http://example.com')).toEqual({
      ok: true,
      value: 'http://example.com/',
    });
    expect(normalizeUrlInput('localhost:5173')).toEqual({
      ok: true,
      value: 'https://localhost:5173/',
    });
    expect(normalizeUrlInput('example.com:8080/path')).toEqual({
      ok: true,
      value: 'https://example.com:8080/path',
    });
  });

  it('rejects dangerous protocols and invalid input', () => {
    for (const input of [
      'javascript:alert(1)',
      'data:text/html,<script>alert(1)</script>',
      'file:///C:/secret.txt',
      'ftp://example.com',
      'mailto:someone@example.com',
    ]) {
      expect(normalizeUrlInput(input).ok).toBe(false);
    }
    expect(normalizeUrlInput('').ok).toBe(false);
    expect(normalizeUrlInput('   ').ok).toBe(false);
    expect(normalizeUrlInput('not a valid url').ok).toBe(false);
    expect(normalizeUrlInput('http://').ok).toBe(false);
    expect(normalizeUrlInput(`https://example.com/${'a'.repeat(2100)}`).ok).toBe(false);
  });
});

describe('shortcut validation', () => {
  it('uses the domain as the title when name is empty', () => {
    expect(validateShortcutDraft({ title: '', url: 'https://www.github.com/foo' })).toEqual({
      ok: true,
      value: { title: 'github.com', url: 'https://www.github.com/foo' },
    });
  });

  it('reports field errors for the dialog', () => {
    const errors = getShortcutDraftErrors({ title: '', url: 'javascript:alert(1)' });
    expect(errors.url).toBeTruthy();
    expect(errors.title).toBeUndefined();
    expect(getShortcutDraftErrors({ title: 'x'.repeat(61), url: 'github.com' }).title).toBeTruthy();
    expect(getShortcutDraftErrors({ title: 'a\nb', url: 'github.com' }).title).toBeTruthy();
    expect(getShortcutDraftErrors({ title: '', url: 'github.com' })).toEqual({});
  });
});

describe('normalizeSettings', () => {
  it('returns defaults for missing or broken data', () => {
    expect(normalizeSettings(undefined)).toEqual(createDefaultSettings());
    expect(normalizeSettings('broken')).toEqual(createDefaultSettings());
  });

  it('keeps valid fields and clamps image adjustments', () => {
    const result = normalizeSettings({
      schemaVersion: 1,
      appearance: {
        theme: 'dark',
        showShortcuts: false,
        background: { kind: 'bing-daily', overlay: 200, blur: -5 },
      },
      search: { openInNewTab: true },
    });
    expect(result.appearance.theme).toBe('dark');
    expect(result.appearance.showShortcuts).toBe(false);
    expect(result.appearance.background).toEqual({
      kind: 'bing-daily',
      overlay: 70,
      blur: 0,
    });
    expect(result).not.toHaveProperty('search');
    expect(result.shortcuts.source).toBe('manual');
  });

  it('normalizes the shortcut source', () => {
    const result = normalizeSettings({
      schemaVersion: 1,
      appearance: {},
      search: {},
      shortcuts: { source: 'frequent' },
    });
    expect(result.shortcuts.source).toBe('frequent');
    expect(normalizeSettings({ shortcuts: { source: 'history' } }).shortcuts.source).toBe('manual');
  });

  it('drops invalid theme and legacy gradient backgrounds', () => {
    const result = normalizeSettings({
      appearance: {
        theme: 'neon',
        background: { kind: 'gradient', gradientId: 'dusk' },
      },
    });
    expect(result.appearance.theme).toBe('system');
    expect(result.appearance.background).toEqual({ kind: 'default' });
  });

  it('keeps valid image backgrounds', () => {
    const result = normalizeSettings({
      appearance: {
        background: { kind: 'bing-daily', overlay: 200, blur: 30 },
      },
    });
    expect(result.appearance.background).toEqual({ kind: 'bing-daily', overlay: 70, blur: 20 });
  });

  it('keeps and clamps the unsplash background', () => {
    const result = normalizeSettings({
      appearance: {
        background: { kind: 'unsplash', overlay: -5, blur: 99 },
      },
    });
    expect(result.appearance.background).toEqual({ kind: 'unsplash', overlay: 0, blur: 20 });
  });
});

describe('normalizeStoredShortcuts', () => {
  it('drops invalid items, fixes duplicate ids and caps at 10', () => {
    const raw = Array.from({ length: 14 }, (_, index) => ({
      id: index < 2 ? 'same' : `id-${index}`,
      title: `Site ${index}`,
      url: `example${index}.com`,
    }));
    raw.push({ id: 'bad', title: 'Bad', url: 'javascript:alert(1)' });
    const result = normalizeStoredShortcuts(raw);
    expect(result).toHaveLength(10);
    expect(new Set(result!.map((item) => item.id)).size).toBe(10);
    expect(result![0].title).toBe('Site 0');
    expect(normalizeStoredShortcuts('not-an-array')).toBeNull();
  });
});
