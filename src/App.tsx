import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BackgroundLayer } from './components/BackgroundLayer';
import { Toast, type ToastState } from './components/Toast';
import { WallpaperMenu } from './components/WallpaperMenu';
import { useSystemTheme } from './hooks/useSystemTheme';
import { useWallpaperAssets } from './hooks/useWallpaperAssets';
import { loadSettings, saveSettings, subscribeStorage } from './services/storage';
import { createDefaultSettings } from './shared/defaults';
import type { Settings } from './shared/types';
import { normalizeSettings } from './shared/validation';

const SETTINGS_SAVE_DEBOUNCE_MS = 150;

export default function App() {
  const systemTheme = useSystemTheme();
  const [settings, setSettings] = useState<Settings>(() => createDefaultSettings());
  const [toast, setToast] = useState<ToastState | null>(null);

  const settingsRef = useRef(settings);
  const pendingSettingsRef = useRef<Settings | null>(null);
  const saveTimerRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const toastSequenceRef = useRef(0);

  const showToast = useCallback((message: string, tone: ToastState['tone'] = 'info') => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    const id = toastSequenceRef.current + 1;
    toastSequenceRef.current = id;
    setToast({ id, message, tone });
    toastTimerRef.current = window.setTimeout(
      () => {
        toastTimerRef.current = null;
        setToast(null);
      },
      tone === 'error' ? 4500 : 2800,
    );
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  /* ------------------------------- 配置加载 ------------------------------- */

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const loaded = await loadSettings();
        if (cancelled) {
          return;
        }
        settingsRef.current = loaded;
        setSettings(loaded);
      } catch (error) {
        console.error('读取本地设置失败', error);
        if (!cancelled) {
          showToast('读取本地设置失败，已使用默认配置', 'error');
        }
      }
    })();

    const unsubscribe = subscribeStorage((changes) => {
      if (cancelled) {
        return;
      }
      if (
        'settings' in changes &&
        changes.settings !== undefined &&
        pendingSettingsRef.current === null
      ) {
        const next = normalizeSettings(changes.settings);
        if (JSON.stringify(next) !== JSON.stringify(settingsRef.current)) {
          settingsRef.current = next;
          setSettings(next);
        }
      }
    });

    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [showToast]);

  /* ------------------------------- 设置持久化 ------------------------------ */

  const persistSettingsNow = useCallback(
    async (next: Settings) => {
      try {
        await saveSettings(next);
      } catch (error) {
        console.error('保存设置失败', error);
        showToast('设置未保存，请检查浏览器存储权限', 'error');
      }
    },
    [showToast],
  );

  const scheduleSettingsSave = useCallback(
    (next: Settings) => {
      pendingSettingsRef.current = next;
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
      }
      saveTimerRef.current = window.setTimeout(() => {
        saveTimerRef.current = null;
        const pending = pendingSettingsRef.current;
        pendingSettingsRef.current = null;
        if (pending) {
          void persistSettingsNow(pending);
        }
      }, SETTINGS_SAVE_DEBOUNCE_MS);
    },
    [persistSettingsNow],
  );

  const flushSettingsSave = useCallback(() => {
    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    const pending = pendingSettingsRef.current;
    pendingSettingsRef.current = null;
    if (pending) {
      void persistSettingsNow(pending);
    }
  }, [persistSettingsNow]);

  const updateSettings = useCallback(
    (updater: (previous: Settings) => Settings) => {
      const previous = settingsRef.current;
      const next = updater(previous);
      if (next === previous) {
        return;
      }
      settingsRef.current = next;
      setSettings(next);
      scheduleSettingsSave(next);
    },
    [scheduleSettingsSave],
  );

  const handleCategoryChange = useCallback(
    (category: Settings['appearance']['category']) => {
      updateSettings((previous) => ({
        ...previous,
        appearance: { ...previous.appearance, category },
      }));
    },
    [updateSettings],
  );

  useEffect(() => {
    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') {
        flushSettingsSave();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('pagehide', flushSettingsSave);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('pagehide', flushSettingsSave);
      // 卸载前把还在去抖中的设置立即写入。
      flushSettingsSave();
    };
  }, [flushSettingsSave]);

  /* -------------------------------- 主题与背景 ------------------------------ */

  useEffect(() => {
    document.documentElement.dataset.theme = systemTheme;
    document.documentElement.style.setProperty('color-scheme', systemTheme);
  }, [systemTheme]);

  const category = settings.appearance.category;
  const wallpaper = useWallpaperAssets(category);

  const imageUrl = wallpaper.url;

  /* --------------------------------- 渲染 --------------------------------- */

  const attribution = useMemo(() => {
    if (wallpaper.url && wallpaper.meta) {
      const meta = wallpaper.meta;
      return (
        <a
          className="attribution"
          href={meta.copyrightLink || 'https://unsplash.com'}
          target="_blank"
          rel="noreferrer"
          title="在 Unsplash 上查看"
        >
          图片来自 Unsplash
        </a>
      );
    }
    return null;
  }, [wallpaper.meta, wallpaper.url]);

  return (
    <div className="page" data-ink="light">
      <BackgroundLayer imageUrl={imageUrl} />

      {attribution}

      <WallpaperMenu value={category} onChange={handleCategoryChange} />

      <Toast toast={toast} />
    </div>
  );
}
