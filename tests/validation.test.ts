import { describe, expect, it } from 'vitest';
import { BUILTIN_BING_SHORTCUT_ID, createDefaultSettings, createDefaultShortcuts } from '../src/shared/defaults';
import type { Shortcut } from '../src/shared/types';
import {
  getShortcutDraftErrors,
  normalizeSettings,
  normalizeStoredShortcuts,
  normalizeUrlInput,
  parseImportConfig,
  serializeConfig,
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
    expect(result.search.openInNewTab).toBe(true);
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

describe('import / export', () => {
  it('round-trips a valid exported config', () => {
    const settings = createDefaultSettings();
    settings.appearance.theme = 'dark';
    settings.appearance.background = { kind: 'bing-daily', overlay: 25, blur: 8 };
    const shortcuts: Shortcut[] = [
      { id: BUILTIN_BING_SHORTCUT_ID, title: 'Bing', url: 'https://www.bing.com/' },
      { id: 'github-id', title: 'GitHub', url: 'https://github.com/' },
    ];
    const text = serializeConfig(settings, shortcuts);
    const parsed = parseImportConfig(text);
    expect(parsed).toEqual({ ok: true, value: { settings, shortcuts } });
  });

  it('rejects malformed JSON and incompatible configs', () => {
    expect(parseImportConfig('{oops').ok).toBe(false);
    expect(parseImportConfig('[]').ok).toBe(false);
    expect(parseImportConfig(JSON.stringify({ schemaVersion: 2 })).ok).toBe(false);
    expect(
      parseImportConfig(JSON.stringify({ app: 'Other', schemaVersion: 1, settings: {}, shortcuts: [] })).ok,
    ).toBe(false);
  });

  it('rejects invalid settings and shortcuts without partial imports', () => {
    const settings = createDefaultSettings();
    const shortcuts = createDefaultShortcuts();
    const base = JSON.parse(serializeConfig(settings, shortcuts));

    const badTheme = structuredClone(base);
    badTheme.settings.appearance.theme = 'seaside';
    expect(parseImportConfig(JSON.stringify(badTheme)).ok).toBe(false);

    const badOverlay = structuredClone(base);
    badOverlay.settings.appearance.background = { kind: 'bing-daily', overlay: 95, blur: 8 };
    expect(parseImportConfig(JSON.stringify(badOverlay)).ok).toBe(false);

    const badShortcut = structuredClone(base);
    badShortcut.shortcuts[0].url = 'javascript:alert(1)';
    expect(parseImportConfig(JSON.stringify(badShortcut)).ok).toBe(false);

    const tooMany = structuredClone(base);
    tooMany.shortcuts = Array.from({ length: 11 }, (_, index) => ({
      id: `id-${index}`,
      title: `Site ${index}`,
      url: `https://example${index}.com/`,
    }));
    expect(parseImportConfig(JSON.stringify(tooMany)).ok).toBe(false);
  });

  it('repairs duplicate or missing shortcut ids on import', () => {
    const settings = createDefaultSettings();
    const raw = JSON.parse(serializeConfig(settings, createDefaultShortcuts()));
    raw.shortcuts = [
      { id: 'same', title: 'A', url: 'https://a.example/' },
      { id: 'same', title: 'B', url: 'https://b.example/' },
      { title: 'C', url: 'https://c.example/' },
    ];
    const parsed = parseImportConfig(JSON.stringify(raw));
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(new Set(parsed.value.shortcuts.map((item) => item.id)).size).toBe(3);
    }
  });

  it('downgrades legacy gradient background to default on import', () => {
    const settings = createDefaultSettings();
    const raw = JSON.parse(serializeConfig(settings, createDefaultShortcuts()));
    raw.settings.appearance.background = { kind: 'gradient', gradientId: 'ocean' };
    const parsed = parseImportConfig(JSON.stringify(raw));
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.value.settings.appearance.background).toEqual({ kind: 'default' });
    }
  });

  it('round-trips the shortcut source setting', () => {
    const settings = createDefaultSettings();
    settings.shortcuts.source = 'frequent';
    const parsed = parseImportConfig(serializeConfig(settings, createDefaultShortcuts()));
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.value.settings.shortcuts.source).toBe('frequent');
    }
  });

  it('accepts legacy configs without shortcut source and rejects invalid source', () => {
    const settings = createDefaultSettings();
    const raw = JSON.parse(serializeConfig(settings, createDefaultShortcuts()));
    delete raw.settings.shortcuts;
    const legacy = parseImportConfig(JSON.stringify(raw));
    expect(legacy.ok).toBe(true);
    if (legacy.ok) {
      expect(legacy.value.settings.shortcuts.source).toBe('manual');
    }

    const bad = structuredClone(JSON.parse(serializeConfig(settings, createDefaultShortcuts())));
    bad.settings.shortcuts = { source: 'history' };
    expect(parseImportConfig(JSON.stringify(bad)).ok).toBe(false);
  });
});
