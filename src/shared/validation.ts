import { createDefaultSettings } from './defaults';
import type { BackgroundSetting, Settings } from './types';

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** 读取本地存储或写回时的宽松规范化，永远返回一份可用的设置。 */
export function normalizeSettings(raw: unknown): Settings {
  const defaults = createDefaultSettings();
  if (!isRecord(raw)) {
    return defaults;
  }
  const appearance = isRecord(raw.appearance) ? raw.appearance : {};

  let background: BackgroundSetting = defaults.appearance.background;
  const rawBackground = appearance.background;
  if (isRecord(rawBackground)) {
    // 旧存储中的默认纯色、渐变和自定义图片已移除，读取时降级为 Bing 每日一图。
    if (rawBackground.kind === 'bing-daily' || rawBackground.kind === 'unsplash') {
      background = { kind: rawBackground.kind };
    }
  }

  return {
    schemaVersion: 1,
    appearance: { background },
  };
}
