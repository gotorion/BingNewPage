import {
  BLUR_DEFAULT,
  BLUR_MAX,
  BLUR_MIN,
  MAX_SHORTCUTS,
  MAX_SHORTCUT_TITLE_LENGTH,
  MAX_SHORTCUT_URL_LENGTH,
  OVERLAY_DEFAULT,
  OVERLAY_MAX,
  OVERLAY_MIN,
} from './constants';
import { createDefaultSettings } from './defaults';
import type {
  BackgroundSetting,
  ImageBackground,
  Settings,
  Shortcut,
  ShortcutSource,
  ThemeMode,
} from './types';

export type Result<T> = { ok: true; value: T } | { ok: false; error: string };

export interface ShortcutDraft {
  title: string;
  url: string;
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function createId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `s-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * 接受用户输入的网址：没有协议时补全 https://，只允许 http/https。
 * `example.com:8080`、`localhost:5173` 也会被当成不带协议的地址处理。
 */
export function normalizeUrlInput(input: string): Result<string> {
  const trimmed = input.trim();
  if (!trimmed) {
    return { ok: false, error: '请输入网址' };
  }
  if (trimmed.length > MAX_SHORTCUT_URL_LENGTH) {
    return { ok: false, error: `网址不能超过 ${MAX_SHORTCUT_URL_LENGTH} 个字符` };
  }

  let candidate = trimmed;
  const hasSchemeWithSlashes = /^[a-zA-Z][a-zA-Z\d+.-]*:\/\//.test(trimmed);

  if (!hasSchemeWithSlashes) {
    if (/^(javascript|data|file|vbscript|mailto|blob|ftp|ws|wss|chrome|edge|about):/i.test(trimmed)) {
      return { ok: false, error: '只支持 http:// 或 https:// 网址' };
    }
    candidate = `https://${trimmed}`;
  }

  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    return { ok: false, error: '请输入有效的网址，例如 github.com' };
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { ok: false, error: '只支持 http:// 或 https:// 网址' };
  }
  if (!parsed.hostname) {
    return { ok: false, error: '请输入有效的网址，例如 github.com' };
  }
  if (parsed.href.length > MAX_SHORTCUT_URL_LENGTH) {
    return { ok: false, error: `网址不能超过 ${MAX_SHORTCUT_URL_LENGTH} 个字符` };
  }
  return { ok: true, value: parsed.href };
}

export function titleFromUrl(url: string): string {
  try {
    const hostname = new URL(url).hostname;
    return hostname.replace(/^www\./i, '') || hostname;
  } catch {
    return '';
  }
}

export function validateShortcutDraft(draft: ShortcutDraft): Result<ShortcutDraft> {
  const urlResult = normalizeUrlInput(draft.url);
  if (!urlResult.ok) {
    return urlResult;
  }

  const typedTitle = draft.title.trim();
  const title = typedTitle || titleFromUrl(urlResult.value);
  if (!title) {
    return { ok: false, error: '请输入名称' };
  }
  if (title.length > MAX_SHORTCUT_TITLE_LENGTH) {
    return { ok: false, error: `名称不能超过 ${MAX_SHORTCUT_TITLE_LENGTH} 个字符` };
  }
  if (/[\r\n\t]/.test(title)) {
    return { ok: false, error: '名称不能包含换行或制表符' };
  }
  return { ok: true, value: { title, url: urlResult.value } };
}

export interface ShortcutValidationError {
  field?: 'title' | 'url';
  message: string;
}

/** 弹窗表单用：优先标出网址错误，再标名称错误。 */
export function getShortcutDraftErrors(draft: ShortcutDraft): {
  title?: string;
  url?: string;
} {
  const urlResult = normalizeUrlInput(draft.url);
  const errors: { title?: string; url?: string } = {};
  if (!urlResult.ok) {
    errors.url = urlResult.error;
  }
  const typedTitle = draft.title.trim();
  if (!typedTitle && urlResult.ok) {
    return errors;
  }
  if (typedTitle.length > MAX_SHORTCUT_TITLE_LENGTH) {
    errors.title = `名称不能超过 ${MAX_SHORTCUT_TITLE_LENGTH} 个字符`;
  } else if (/[\r\n\t]/.test(typedTitle)) {
    errors.title = '名称不能包含换行或制表符';
  }
  return errors;
}

function normalizeShortcutRecord(raw: unknown): Shortcut | null {
  if (!isRecord(raw) || typeof raw.url !== 'string') {
    return null;
  }
  const validated = validateShortcutDraft({
    title: typeof raw.title === 'string' ? raw.title : '',
    url: raw.url,
  });
  if (!validated.ok) {
    return null;
  }
  const rawId = typeof raw.id === 'string' ? raw.id.trim().slice(0, 80) : '';
  return {
    id: rawId || createId(),
    title: validated.value.title,
    url: validated.value.url,
  };
}

/** 从本地存储读取时的宽松处理：跳过坏条目、截断到上限、修复重复 id。 */
export function normalizeStoredShortcuts(raw: unknown): Shortcut[] | null {
  if (!Array.isArray(raw)) {
    return null;
  }
  const result: Shortcut[] = [];
  const seenIds = new Set<string>();
  for (const item of raw) {
    if (result.length >= MAX_SHORTCUTS) {
      break;
    }
    const shortcut = normalizeShortcutRecord(item);
    if (!shortcut) {
      continue;
    }
    if (seenIds.has(shortcut.id)) {
      shortcut.id = createId();
    }
    seenIds.add(shortcut.id);
    result.push(shortcut);
  }
  return result;
}

function clampi(value: unknown, fallback: number, min: number, max: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return fallback;
  }
  return Math.min(max, Math.max(min, Math.round(value)));
}

function normalizeImageBackgroundFields(
  raw: Record<string, unknown>,
  kind: ImageBackground['kind'],
): ImageBackground {
  return {
    kind,
    overlay: clampi(raw.overlay, OVERLAY_DEFAULT, OVERLAY_MIN, OVERLAY_MAX),
    blur: clampi(raw.blur, BLUR_DEFAULT, BLUR_MIN, BLUR_MAX),
  };
}

/** 读取本地存储或写回时的宽松规范化，永远返回一份可用的设置。 */
export function normalizeSettings(raw: unknown): Settings {
  const defaults = createDefaultSettings();
  if (!isRecord(raw)) {
    return defaults;
  }
  const appearance = isRecord(raw.appearance) ? raw.appearance : {};
  const search = isRecord(raw.search) ? raw.search : {};

  const theme: ThemeMode =
    appearance.theme === 'light' || appearance.theme === 'dark' || appearance.theme === 'system'
      ? appearance.theme
      : defaults.appearance.theme;
  const showShortcuts =
    typeof appearance.showShortcuts === 'boolean'
      ? appearance.showShortcuts
      : defaults.appearance.showShortcuts;
  const openInNewTab =
    typeof search.openInNewTab === 'boolean'
      ? search.openInNewTab
      : defaults.search.openInNewTab;
  const shortcutsRaw = isRecord(raw.shortcuts) ? raw.shortcuts : {};
  const source: ShortcutSource =
    shortcutsRaw.source === 'manual' || shortcutsRaw.source === 'frequent'
      ? shortcutsRaw.source
      : defaults.shortcuts.source;

  let background: BackgroundSetting = defaults.appearance.background;
  const rawBackground = appearance.background;
  if (isRecord(rawBackground)) {
    // 旧存储中的渐变背景已移除，读取时降级为默认背景。
    if (rawBackground.kind === 'bing-daily' || rawBackground.kind === 'custom') {
      background = normalizeImageBackgroundFields(rawBackground, rawBackground.kind);
    }
  }

  return {
    schemaVersion: 1,
    appearance: { theme, background, showShortcuts },
    search: { openInNewTab },
    shortcuts: { source },
  };
}
