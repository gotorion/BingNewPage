import { isUnsplashCategoryId } from './constants';
import { createDefaultSettings } from './defaults';
import type { Settings } from './types';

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

  let category = defaults.appearance.category;
  if (typeof appearance.category === 'string' && isUnsplashCategoryId(appearance.category)) {
    category = appearance.category;
  } else {
    // 旧存储中的壁纸 kind（bing-daily / unsplash 等）已移除，统一归入自然风光。
    const background = isRecord(appearance.background) ? appearance.background : null;
    if (background && background.kind === 'unsplash') {
      category = 'nature';
    }
  }

  return {
    schemaVersion: 1,
    appearance: { category },
  };
}