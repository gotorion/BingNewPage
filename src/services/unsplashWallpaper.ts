import {
  UNSPLASH_HOME_URL,
  UNSPLASH_IMAGE_QUALITY,
  UNSPLASH_IMAGE_WIDTH,
  getUnsplashCategory,
} from '../shared/constants';
import type { UnsplashCategoryId, UnsplashWallpaperMeta } from '../shared/types';

const REQUEST_TIMEOUT_MS = 15_000;

export interface UnsplashImage {
  meta: UnsplashWallpaperMeta;
  blob: Blob;
}

/** 用固定的精选 ID 拼出图片直链，避免引入需要 Key 的官方接口。 */
export function unsplashImageUrl(photoId: string): string {
  return `https://images.unsplash.com/${photoId}?auto=format&fit=crop&w=${UNSPLASH_IMAGE_WIDTH}&q=${UNSPLASH_IMAGE_QUALITY}`;
}

/** 缓存是否属于同一小时：同一小时复用，跨小时自动换一张。 */
export function isUnsplashCacheFresh(fetchedAt: number, now: Date = new Date()): boolean {
  const hourKey = (date: Date): string => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    const hour = String(date.getHours()).padStart(2, '0');
    return `${year}-${month}-${day}T${hour}`;
  };
  return hourKey(new Date(fetchedAt)) === hourKey(now);
}

/** 在指定分类里随机选一张精选图；传入 excludeId 可避开当前图片。 */
export function pickUnsplashPhoto(
  category: UnsplashCategoryId,
  excludeId?: string | null,
): UnsplashWallpaperMeta {
  const categoryDef = getUnsplashCategory(category);
  const pool = excludeId
    ? categoryDef.photoIds.filter((id) => id !== excludeId)
    : categoryDef.photoIds;
  const list = pool.length > 0 ? pool : categoryDef.photoIds;
  const photoId = list[Math.floor(Math.random() * list.length)];
  return {
    categoryId: category,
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