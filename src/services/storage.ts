import { createDefaultShortcuts } from '../shared/defaults';
import type { Settings, Shortcut } from '../shared/types';
import { normalizeSettings, normalizeStoredShortcuts } from '../shared/validation';

export interface StoredData {
  settings: Settings;
  shortcuts: Shortcut[];
}

export interface StorageChanges {
  settings?: unknown;
  shortcuts?: unknown;
}

const SETTINGS_KEY = 'settings';
const SHORTCUTS_KEY = 'shortcuts';
const FALLBACK_SETTINGS_KEY = 'bingnewpage:settings';
const FALLBACK_SHORTCUTS_KEY = 'bingnewpage:shortcuts';
const FALLBACK_EVENT = 'bingnewpage:storage';

function hasChromeStorage(): boolean {
  return (
    typeof chrome !== 'undefined' &&
    typeof chrome.storage !== 'undefined' &&
    typeof chrome.storage.local !== 'undefined'
  );
}

function readFallback(key: string): unknown {
  try {
    const raw = window.localStorage.getItem(key);
    return raw === null ? undefined : (JSON.parse(raw) as unknown);
  } catch {
    return undefined;
  }
}

function writeFallback(key: string, value: unknown): void {
  window.localStorage.setItem(key, JSON.stringify(value));
}

function notifyFallback(changes: StorageChanges): void {
  window.dispatchEvent(new CustomEvent<StorageChanges>(FALLBACK_EVENT, { detail: changes }));
}

export async function loadData(): Promise<StoredData> {
  if (hasChromeStorage()) {
    const raw = await chrome.storage.local.get([SETTINGS_KEY, SHORTCUTS_KEY]);
    const settings = normalizeSettings(raw[SETTINGS_KEY]);
    const normalizedShortcuts = normalizeStoredShortcuts(raw[SHORTCUTS_KEY]);
    const shortcuts =
      raw[SHORTCUTS_KEY] === undefined || normalizedShortcuts === null
        ? createDefaultShortcuts()
        : normalizedShortcuts;
    return { settings, shortcuts };
  }

  // 普通网页里运行（vite dev / 测试）时的本地存储后备，方便预览界面。
  const rawSettings = readFallback(FALLBACK_SETTINGS_KEY);
  const rawShortcuts = readFallback(FALLBACK_SHORTCUTS_KEY);
  const normalizedShortcuts = normalizeStoredShortcuts(rawShortcuts);
  return {
    settings: normalizeSettings(rawSettings),
    shortcuts:
      rawShortcuts === undefined || normalizedShortcuts === null
        ? createDefaultShortcuts()
        : normalizedShortcuts,
  };
}

export async function saveSettings(settings: Settings): Promise<void> {
  if (hasChromeStorage()) {
    await chrome.storage.local.set({ [SETTINGS_KEY]: settings });
    return;
  }
  writeFallback(FALLBACK_SETTINGS_KEY, settings);
  notifyFallback({ settings });
}

export async function saveShortcuts(shortcuts: Shortcut[]): Promise<void> {
  if (hasChromeStorage()) {
    await chrome.storage.local.set({ [SHORTCUTS_KEY]: shortcuts });
    return;
  }
  writeFallback(FALLBACK_SHORTCUTS_KEY, shortcuts);
  notifyFallback({ shortcuts });
}

export async function saveAll(settings: Settings, shortcuts: Shortcut[]): Promise<void> {
  if (hasChromeStorage()) {
    await chrome.storage.local.set({
      [SETTINGS_KEY]: settings,
      [SHORTCUTS_KEY]: shortcuts,
    });
    return;
  }
  writeFallback(FALLBACK_SETTINGS_KEY, settings);
  writeFallback(FALLBACK_SHORTCUTS_KEY, shortcuts);
  notifyFallback({ settings, shortcuts });
}

/**
 * 监听其他新标签页/其他上下文对本地配置的改动。
 * 返回取消监听的函数。
 */
export function subscribeStorage(listener: (changes: StorageChanges) => void): () => void {
  if (hasChromeStorage() && chrome.storage.onChanged) {
    const handler = (
      changes: Record<string, chrome.storage.StorageChange>,
      areaName: string,
    ): void => {
      if (areaName !== 'local') {
        return;
      }
      const next: StorageChanges = {};
      if (SETTINGS_KEY in changes) {
        next.settings = changes[SETTINGS_KEY].newValue;
      }
      if (SHORTCUTS_KEY in changes) {
        next.shortcuts = changes[SHORTCUTS_KEY].newValue;
      }
      if ('settings' in next || 'shortcuts' in next) {
        listener(next);
      }
    };
    chrome.storage.onChanged.addListener(handler);
    return () => chrome.storage.onChanged.removeListener(handler);
  }

  const fallbackHandler = (event: Event) => {
    const detail = (event as CustomEvent<StorageChanges>).detail;
    if (detail) {
      listener(detail);
    }
  };
  window.addEventListener(FALLBACK_EVENT, fallbackHandler);
  return () => window.removeEventListener(FALLBACK_EVENT, fallbackHandler);
}
