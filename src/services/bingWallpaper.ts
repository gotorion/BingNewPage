import { BING_WALLPAPER_API } from '../shared/constants';
import type { BingWallpaperMeta } from '../shared/types';
import { isRecord } from '../shared/validation';

const REQUEST_TIMEOUT_MS = 15_000;

export interface BingDailyImage {
  meta: BingWallpaperMeta;
  blob: Blob;
}

export function localDateKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * 解析 Bing 每日图片接口的响应。返回 null 表示数据不符合预期。
 */
export function parseBingResponse(data: unknown, date: string): BingWallpaperMeta | null {
  if (!isRecord(data) || !Array.isArray(data.images) || data.images.length === 0) {
    return null;
  }
  const first: unknown = data.images[0];
  if (!isRecord(first) || typeof first.url !== 'string' || !first.url.trim()) {
    return null;
  }

  let imageUrl: URL;
  try {
    imageUrl = new URL(first.url, 'https://www.bing.com');
  } catch {
    return null;
  }
  if (imageUrl.protocol !== 'https:' && imageUrl.protocol !== 'http:') {
    return null;
  }

  const title =
    typeof first.title === 'string' && first.title.trim()
      ? first.title.trim().slice(0, 240)
      : 'Bing 每日一图';
  const copyright = typeof first.copyright === 'string' ? first.copyright.trim().slice(0, 500) : '';

  let copyrightLink = 'https://www.bing.com';
  if (typeof first.copyrightlink === 'string' && first.copyrightlink.trim()) {
    try {
      const parsed = new URL(first.copyrightlink, 'https://www.bing.com');
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        copyrightLink = parsed.href;
      }
    } catch {
      // 保持默认的 Bing 首页链接。
    }
  }

  return { title, copyright, copyrightLink, imageUrl: imageUrl.href, date };
}

/**
 * 获取今日 Bing 每日一图。包含元数据请求和图片下载，总超时 15 秒。
 */
export async function fetchBingDaily(externalSignal?: AbortSignal): Promise<BingDailyImage> {
  const controller = new AbortController();
  let timedOut = false;
  const timeout = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, REQUEST_TIMEOUT_MS);
  const forwardAbort = () => controller.abort();
  externalSignal?.addEventListener('abort', forwardAbort);

  try {
    const response = await fetch(BING_WALLPAPER_API, {
      signal: controller.signal,
      cache: 'no-store',
      credentials: 'omit',
    });
    if (!response.ok) {
      throw new Error(`Bing 壁纸接口返回 ${response.status}`);
    }
    const data: unknown = await response.json();
    const meta = parseBingResponse(data, localDateKey());
    if (!meta) {
      throw new Error('Bing 壁纸接口返回的数据不完整');
    }

    const imageResponse = await fetch(meta.imageUrl, {
      signal: controller.signal,
      cache: 'no-store',
      credentials: 'omit',
    });
    if (!imageResponse.ok) {
      throw new Error(`Bing 壁纸图片返回 ${imageResponse.status}`);
    }
    const blob = await imageResponse.blob();
    if (blob.size === 0 || (blob.type && !blob.type.startsWith('image/'))) {
      throw new Error('Bing 返回的内容不是有效图片');
    }
    return { meta, blob };
  } catch (error) {
    if (timedOut) {
      throw new Error('请求超时');
    }
    throw error;
  } finally {
    clearTimeout(timeout);
    externalSignal?.removeEventListener('abort', forwardAbort);
  }
}
