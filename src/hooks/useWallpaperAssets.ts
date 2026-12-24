import { useEffect, useRef, useState } from 'react';
import { getUnsplashCategory } from '../shared/constants';
import { fetchUnsplashImage, isUnsplashCacheFresh, pickUnsplashPhoto } from '../services/unsplashWallpaper';
import { getUnsplashWallpaper, putUnsplashWallpaper } from '../services/wallpaperCache';
import type { UnsplashCategoryId, UnsplashWallpaperMeta, UnsplashWallpaperRecord } from '../shared/types';

export type UnsplashStatus = 'idle' | 'loading' | 'ready' | 'unavailable';

export interface UnsplashWallpaperUi {
  status: UnsplashStatus;
  url: string | null;
  meta: UnsplashWallpaperMeta | null;
  error: string | null;
}

function metaFromRecord(category: UnsplashCategoryId, record: UnsplashWallpaperRecord): UnsplashWallpaperMeta {
  return {
    categoryId: category,
    photoId: record.photoId,
    title: record.title,
    copyright: record.copyright,
    copyrightLink: record.copyrightLink,
    imageUrl: record.imageUrl,
  };
}

/**
 * 按分类加载 Unsplash 图片：同一小时且分类匹配时复用缓存，
 * 否则在该分类里随机取一张新图。返回的对象 URL 在分类切换或组件卸载时释放。
 */
export function useWallpaperAssets(category: UnsplashCategoryId): UnsplashWallpaperUi {
  const [unsplash, setUnsplash] = useState<UnsplashWallpaperUi>({
    status: 'idle',
    url: null,
    meta: null,
    error: null,
  });
  const photoIdRef = useRef<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const createdUrls: string[] = [];
    const controller = new AbortController();

    const show = (meta: UnsplashWallpaperMeta, blob: Blob) => {
      const url = URL.createObjectURL(blob);
      createdUrls.push(url);
      photoIdRef.current = meta.photoId;
      setUnsplash({ status: 'ready', url, meta, error: null });
    };

    const load = async () => {
      let cached: UnsplashWallpaperRecord | null = null;
      try {
        cached = await getUnsplashWallpaper();
      } catch (error) {
        console.warn('读取壁纸缓存失败', error);
      }
      if (cancelled) {
        return;
      }

      const categoryDef = getUnsplashCategory(category);
      const cachedInCategory = !!cached && categoryDef.photoIds.includes(cached.photoId);
      if (cached && cachedInCategory) {
        // 先显示上一张，避免换图时出现空白；跨小时时后台再取一张新的。
        show(metaFromRecord(category, cached), cached.blob);
        if (isUnsplashCacheFresh(cached.fetchedAt)) {
          return;
        }
      }
      setUnsplash((previous) =>
        previous.status === 'ready' ? previous : { status: 'loading', url: null, meta: null, error: null },
      );

      const meta = pickUnsplashPhoto(category, photoIdRef.current);
      try {
        const fresh = await fetchUnsplashImage(meta, controller.signal);
        if (cancelled) {
          return;
        }
        show(fresh.meta, fresh.blob);
        try {
          await putUnsplashWallpaper({
            ...fresh.meta,
            id: 'current',
            blob: fresh.blob,
            fetchedAt: Date.now(),
          });
        } catch (error) {
          console.warn('缓存壁纸失败', error);
        }
      } catch (error) {
        if (cancelled) {
          return;
        }
        console.warn('获取 Unsplash 图片失败', error);
        setUnsplash((previous) => ({
          ...previous,
          status: previous.url ? 'ready' : 'unavailable',
          error: '暂时无法获取图片',
        }));
      }
    };

    void load();
    return () => {
      cancelled = true;
      controller.abort();
      createdUrls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [category]);

  return unsplash;
}