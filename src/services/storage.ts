import type { Settings } from '../shared/types';
import { normalizeSettings } from '../shared/validation';

export interface StorageChanges {
  settings?: unknown;
}

const SETTINGS_KEY = 'settings';
const FALLBACK_SETTINGS_KEY = 'bingnewpage:settings';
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

export async function loadSettings(): Promise<Settings> {
  if (hasChromeStorage()) {
    const raw = await chrome.storage.local.get([SETTINGS_KEY]);
    return normalizeSettings(raw[SETTINGS_KEY]);
  }

  // 普通网页里运行（vite dev / 测试）时的本地存储后备，方便预览界面。
  return normalizeSettings(readFallback(FALLBACK_SETTINGS_KEY));
}

export async function saveSettings(settings: Settings): Promise<void> {
  if (hasChromeStorage()) {
    await chrome.storage.local.set({ [SETTINGS_KEY]: settings });
    return;
  }
  writeFallback(FALLBACK_SETTINGS_KEY, settings);
  notifyFallback({ settings });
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
      if (areaName !== 'local' || !(SETTINGS_KEY in changes)) {
        return;
      }
      listener({ settings: changes[SETTINGS_KEY].newValue });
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
