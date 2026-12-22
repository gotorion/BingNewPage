import {
  UNSPLASH_HOME_URL,
  UNSPLASH_IMAGE_QUALITY,
  UNSPLASH_IMAGE_WIDTH,
  UNSPLASH_PHOTO_IDS,
} from '../shared/constants';
import type { UnsplashWallpaperMeta } from '../shared/types';
import { localDateKey } from './bingWallpaper';

const REQUEST_TIMEOUT_MS = 15_000;

export interface UnsplashImage {
  meta: UnsplashWallpaperMeta;
  blob: Blob;
}

/** 用固定的精选 ID 拼出图片直链，避免引入需要 Key 的官方接口。 */
export function unsplashImageUrl(photoId: string): string {
  return `https://images.unsplash.com/${photoId}?auto=format&fit=crop&w=${UNSPLASH_IMAGE_WIDTH}&q=${UNSPLASH_IMAGE_QUALITY}`;
}

/** 缓存是否属于今天：同一天复用，跨天自动换一张。 */
export function isUnsplashCacheFresh(fetchedAt: number, now: Date = new Date()): boolean {
  return localDateKey(new Date(fetchedAt)) === localDateKey(now);
}

/** 随机选一张精选图；传入 excludeId 可在「换一张」时避开当前图片。 */
export function pickUnsplashPhoto(excludeId?: string | null): UnsplashWallpaperMeta {
  const pool = excludeId
    ? UNSPLASH_PHOTO_IDS.filter((id) => id !== excludeId)
    : UNSPLASH_PHOTO_IDS;
  const list = pool.length > 0 ? pool : UNSPLASH_PHOTO_IDS;
  const photoId = list[Math.floor(Math.random() * list.length)];
  return {
    photoId,
    title: 'Unsplash 精选',
    copyright: '',
    copyrightLink: UNSPLASH_HOME_URL,
    imageUrl: unsplashImageUrl(photoId),
  };
}

/** 下载一张 Unsplash 图片，总超时 15 秒。 */
export async function fetchUnsplashImage(
  meta: UnsplashWallpaperMeta,
  externalSignal?: AbortSignal,
): Promise<UnsplashImage> {
  const controller = new AbortController();
  let timedOut = false;
  const timeout = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, REQUEST_TIMEOUT_MS);
  const forwardAbort = () => controller.abort();
  externalSignal?.addEventListener('abort', forwardAbort);

  try {
    const response = await fetch(meta.imageUrl, {
      signal: controller.signal,
      cache: 'no-store',
      credentials: 'omit',
    });
    if (!response.ok) {
      throw new Error(`Unsplash 图片返回 ${response.status}`);
    }
    const blob = await response.blob();
    if (blob.size === 0 || (blob.type && !blob.type.startsWith('image/'))) {
      throw new Error('Unsplash 返回的内容不是有效图片');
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
