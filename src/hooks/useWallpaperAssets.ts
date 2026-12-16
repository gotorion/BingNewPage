import { useCallback, useEffect, useState } from 'react';
import {
  fetchBingDaily,
  localDateKey,
} from '../services/bingWallpaper';
import {
  getBingWallpaper,
  getCustomWallpaper,
  getLatestBingWallpaper,
  putBingWallpaper,
} from '../services/wallpaperCache';
import type { BackgroundKind, BingWallpaperMeta } from '../shared/types';

export type BingStatus = 'idle' | 'loading' | 'ready' | 'unavailable';
export type CustomStatus = 'idle' | 'loading' | 'ready' | 'error';

export interface BingWallpaperUi {
  status: BingStatus;
  url: string | null;
  meta: BingWallpaperMeta | null;
  error: string | null;
  isToday: boolean;
}

export interface WallpaperAssets {
  bing: BingWallpaperUi;
  customUrl: string | null;
  customStatus: CustomStatus;
  refreshCustom: () => void;
  retryBing: () => void;
}

const IDLE_BING: BingWallpaperUi = {
  status: 'idle',
  url: null,
  meta: null,
  error: null,
  isToday: false,
};

function metaFromRecord(record: BingWallpaperMeta): BingWallpaperMeta {
  return {
    title: record.title,
    copyright: record.copyright,
    copyrightLink: record.copyrightLink,
    imageUrl: record.imageUrl,
    date: record.date,
  };
}

/**
 * 根据当前背景类型加载图片：Bing 每日一图走缓存 + 网络更新，自定义图片只读本地。
 * 返回的对象 URL 会在背景切换或组件卸载时释放。
 */
export function useWallpaperAssets(kind: BackgroundKind): WallpaperAssets {
  const [bing, setBing] = useState<BingWallpaperUi>(IDLE_BING);
  const [custom, setCustom] = useState<{ url: string | null; status: CustomStatus }>({
    url: null,
    status: 'idle',
  });
  const [bingRevision, setBingRevision] = useState(0);
  const [customRevision, setCustomRevision] = useState(0);

  useEffect(() => {
    if (kind !== 'bing-daily') {
      setBing(IDLE_BING);
      return;
    }

    let cancelled = false;
    const createdUrls: string[] = [];
    const controller = new AbortController();
    setBing({ status: 'loading', url: null, meta: null, error: null, isToday: false });

    const load = async () => {
      const today = localDateKey();
      let cached: Awaited<ReturnType<typeof getBingWallpaper>> = null;

      try {
        cached = await getBingWallpaper(today);
        if (!cached) {
          cached = await getLatestBingWallpaper();
        }
      } catch (error) {
        console.warn('读取壁纸缓存失败', error);
      }
      if (cancelled) {
        return;
      }

      if (cached) {
        const cachedUrl = URL.createObjectURL(cached.blob);
        createdUrls.push(cachedUrl);
        const isToday = cached.date === today;
        setBing({
          status: isToday ? 'ready' : 'loading',
          url: cachedUrl,
          meta: metaFromRecord(cached),
          error: null,
          isToday,
        });
        if (isToday) {
          return;
        }
      }

      try {
        const fresh = await fetchBingDaily(controller.signal);
        if (cancelled) {
          return;
        }
        const freshUrl = URL.createObjectURL(fresh.blob);
        createdUrls.push(freshUrl);
        setBing({
          status: 'ready',
          url: freshUrl,
          meta: fresh.meta,
          error: null,
          isToday: true,
        });
        try {
          await putBingWallpaper({ ...fresh.meta, blob: fresh.blob, fetchedAt: Date.now() });
        } catch (error) {
          console.warn('缓存 Bing 壁纸失败', error);
        }
      } catch (error) {
        if (cancelled) {
          return;
        }
        console.warn('获取 Bing 每日一图失败', error);
        setBing((previous) => ({
          ...previous,
          status: previous.url ? 'ready' : 'unavailable',
          error: '暂时无法获取今日图片',
        }));
      }
    };

    void load();
    return () => {
      cancelled = true;
      controller.abort();
      createdUrls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [kind, bingRevision]);

  // 自定义图片始终从本地读取：即使当前选的是别的背景，自定义面板里也能显示「我的图片」卡片。
  useEffect(() => {
    let cancelled = false;
    let objectUrl: string | null = null;
    setCustom({ url: null, status: 'loading' });
    void (async () => {
      try {
        const record = await getCustomWallpaper();
        if (cancelled) {
          return;
        }
        if (!record) {
          setCustom({ url: null, status: 'idle' });
          return;
        }
        objectUrl = URL.createObjectURL(record.blob);
        setCustom({ url: objectUrl, status: 'ready' });
      } catch (error) {
        console.warn('读取自定义壁纸失败', error);
        if (!cancelled) {
          setCustom({ url: null, status: 'error' });
        }
      }
    })();

    return () => {
      cancelled = true;
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [customRevision]);

  const refreshCustom = useCallback(() => setCustomRevision((value) => value + 1), []);
  const retryBing = useCallback(() => setBingRevision((value) => value + 1), []);

  return {
    bing,
    customUrl: custom.url,
    customStatus: custom.status,
    refreshCustom,
    retryBing,
  };
}
