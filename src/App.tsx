import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BackgroundLayer } from './components/BackgroundLayer';
import { BingLogo } from './components/BingLogo';
import { ConfirmDialog } from './components/ConfirmDialog';
import { CustomizeButton } from './components/CustomizeButton';
import { CustomizePanel } from './components/CustomizePanel';
import { SearchBox } from './components/SearchBox';
import { ShortcutDialog } from './components/ShortcutDialog';
import { ShortcutGrid } from './components/ShortcutGrid';
import { Toast, type ToastState } from './components/Toast';
import { useSystemTheme } from './hooks/useSystemTheme';
import { useTopSites } from './hooks/useTopSites';
import { useWallpaperAssets } from './hooks/useWallpaperAssets';
import { localDateKey } from './services/bingWallpaper';
import { processCustomImage } from './services/imageProcessor';
import {
  loadData,
  saveAll,
  saveSettings,
  saveShortcuts,
  subscribeStorage,
} from './services/storage';
import {
  deleteCustomWallpaper,
  getCustomWallpaper,
  putCustomWallpaper,
} from './services/wallpaperCache';
import {
  BLUR_DEFAULT,
  MAX_CONFIG_FILE_BYTES,
  MAX_SHORTCUTS,
  OVERLAY_DEFAULT,
} from './shared/constants';
import { createDefaultSettings, createDefaultShortcuts } from './shared/defaults';
import { getGradient } from './shared/gradients';
import type { ResolvedTheme, Settings, Shortcut } from './shared/types';
import {
  createId,
  normalizeSettings,
  normalizeStoredShortcuts,
  parseImportConfig,
  serializeConfig,
  type ShortcutDraft,
} from './shared/validation';

type ShortcutDialogState =
  | { mode: 'add' }
  | { mode: 'edit'; shortcut: Shortcut }
  | null;

type ConfirmState = 'reset' | 'remove-custom' | null;

const SETTINGS_SAVE_DEBOUNCE_MS = 150;

export default function App() {
  const systemTheme = useSystemTheme();
  const [settings, setSettings] = useState<Settings>(() => createDefaultSettings());
  const [shortcuts, setShortcuts] = useState<Shortcut[]>(() => createDefaultShortcuts());
  const [panelOpen, setPanelOpen] = useState(false);
  const [shortcutDialog, setShortcutDialog] = useState<ShortcutDialogState>(null);
  const [confirm, setConfirm] = useState<ConfirmState>(null);
  const [toast, setToast] = useState<ToastState | null>(null);

  const settingsRef = useRef(settings);
  const shortcutsRef = useRef(shortcuts);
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
        const data = await loadData();
        if (cancelled) {
          return;
        }
        settingsRef.current = data.settings;
        shortcutsRef.current = data.shortcuts;
        setSettings(data.settings);
        setShortcuts(data.shortcuts);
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
      if ('shortcuts' in changes && changes.shortcuts !== undefined) {
        const next = normalizeStoredShortcuts(changes.shortcuts) ?? createDefaultShortcuts();
        if (JSON.stringify(next) !== JSON.stringify(shortcutsRef.current)) {
          shortcutsRef.current = next;
          setShortcuts(next);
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

  const clearPendingSettingsSave = useCallback(() => {
    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    pendingSettingsRef.current = null;
  }, []);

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

  const persistShortcuts = useCallback(
    async (next: Shortcut[]) => {
      try {
        await saveShortcuts(next);
      } catch (error) {
        console.error('保存快捷方式失败', error);
        showToast('快捷方式未保存，请检查浏览器存储权限', 'error');
      }
    },
    [showToast],
  );

  const applyShortcuts = useCallback(
    (next: Shortcut[]) => {
      shortcutsRef.current = next;
      setShortcuts(next);
      void persistShortcuts(next);
    },
    [persistShortcuts],
  );

  /* -------------------------------- 主题与背景 ------------------------------ */

  const resolvedTheme: ResolvedTheme =
    settings.appearance.theme === 'system' ? systemTheme : settings.appearance.theme;

  useEffect(() => {
    document.documentElement.dataset.theme = resolvedTheme;
    document.documentElement.style.setProperty('color-scheme', resolvedTheme);
  }, [resolvedTheme]);

  const background = settings.appearance.background;
  const wallpaper = useWallpaperAssets(background.kind);
  const { refreshCustom } = wallpaper;

  const shortcutSource = settings.shortcuts.source;
  const topSites = useTopSites(shortcutSource === 'frequent');
  const frequentMode = shortcutSource === 'frequent';
  const displayedShortcuts = frequentMode ? topSites.shortcuts : shortcuts;

  const media = background.kind !== 'default';
  const ink: 'light' | 'dark' =
    background.kind === 'gradient'
      ? (getGradient(background.gradientId)?.ink ?? 'light')
      : background.kind === 'default'
        ? resolvedTheme === 'dark'
          ? 'light'
          : 'dark'
        : 'light';

  const imageUrl =
    background.kind === 'bing-daily'
      ? wallpaper.bing.url
      : background.kind === 'custom'
        ? wallpaper.customUrl
        : null;

  const anyModalOpen = panelOpen || shortcutDialog !== null || confirm !== null;

  /* -------------------------------- 快捷方式 -------------------------------- */

  const handleAddShortcut = useCallback(() => {
    setShortcutDialog({ mode: 'add' });
  }, []);

  const handleEditShortcut = useCallback((shortcut: Shortcut) => {
    setShortcutDialog({ mode: 'edit', shortcut });
  }, []);

  const handleSubmitShortcut = useCallback(
    (draft: ShortcutDraft) => {
      if (!shortcutDialog) {
        return;
      }
      let next: Shortcut[];
      if (shortcutDialog.mode === 'add') {
        if (shortcutsRef.current.length >= MAX_SHORTCUTS) {
          showToast(`最多只能添加 ${MAX_SHORTCUTS} 个快捷方式`, 'error');
          return;
        }
        next = [...shortcutsRef.current, { id: createId(), ...draft }];
      } else {
        const targetId = shortcutDialog.shortcut.id;
        next = shortcutsRef.current.map((shortcut) =>
          shortcut.id === targetId ? { ...shortcut, ...draft } : shortcut,
        );
      }
      applyShortcuts(next);
      setShortcutDialog(null);
      showToast(shortcutDialog.mode === 'add' ? '已添加快捷方式' : '快捷方式已更新');
    },
    [applyShortcuts, shortcutDialog, showToast],
  );

  const handleRemoveShortcut = useCallback(
    (id: string) => {
      const next = shortcutsRef.current.filter((shortcut) => shortcut.id !== id);
      if (next.length !== shortcutsRef.current.length) {
        applyShortcuts(next);
      }
    },
    [applyShortcuts],
  );

  const handleReorderShortcuts = useCallback(
    (fromIndex: number, toIndex: number) => {
      const next = [...shortcutsRef.current];
      if (
        fromIndex === toIndex ||
        fromIndex < 0 ||
        toIndex < 0 ||
        fromIndex >= next.length ||
        toIndex >= next.length
      ) {
        return;
      }
      const [moved] = next.splice(fromIndex, 1);
      next.splice(toIndex, 0, moved);
      applyShortcuts(next);
    },
    [applyShortcuts],
  );

  /* ------------------------------- 自定义图片 ------------------------------- */

  const handleUploadImage = useCallback(
    async (file: File) => {
      const processed = await processCustomImage(file);
      try {
        await putCustomWallpaper({
          id: 'current',
          blob: processed.blob,
          mimeType: processed.blob.type || 'image/webp',
          width: processed.width,
          height: processed.height,
          updatedAt: Date.now(),
        });
      } catch (error) {
        console.error('保存自定义图片失败', error);
        throw new Error('保存图片失败，浏览器本地存储空间可能不足');
      }

      refreshCustom();
      updateSettings((previous) => {
        const current = previous.appearance.background;
        const adjustments =
          current.kind === 'bing-daily' || current.kind === 'custom'
            ? { overlay: current.overlay, blur: current.blur }
            : { overlay: OVERLAY_DEFAULT, blur: BLUR_DEFAULT };
        return {
          ...previous,
          appearance: {
            ...previous.appearance,
            background: { kind: 'custom', ...adjustments },
          },
        };
      });
      showToast('自定义图片已设置');
    },
    [refreshCustom, showToast, updateSettings],
  );

  const handleConfirmRemoveCustom = useCallback(async () => {
    try {
      await deleteCustomWallpaper();
    } catch (error) {
      console.error('移除自定义图片失败', error);
      showToast('移除图片失败，请重试', 'error');
      setConfirm(null);
      return;
    }
    refreshCustom();
    updateSettings((previous) => {
      if (previous.appearance.background.kind !== 'custom') {
        return previous;
      }
      return {
        ...previous,
        appearance: {
          ...previous.appearance,
          background: { kind: 'default' },
        },
      };
    });
    setConfirm(null);
    showToast('已移除自定义图片');
  }, [refreshCustom, showToast, updateSettings]);

  /* ------------------------------- 导入 / 导出 / 重置 ----------------------- */

  const handleExportConfig = useCallback(() => {
    try {
      const json = serializeConfig(settingsRef.current, shortcutsRef.current);
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `bingnewpage-config-${localDateKey()}.json`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      showToast('配置已导出（自定义图片不包含在配置文件中）');
    } catch (error) {
      console.error('导出配置失败', error);
      showToast('导出失败，请重试', 'error');
    }
  }, [showToast]);

  const handleImportConfig = useCallback(
    async (file: File) => {
      if (file.size > MAX_CONFIG_FILE_BYTES) {
        showToast('导入失败：配置文件过大', 'error');
        return;
      }
      let text: string;
      try {
        text = await file.text();
      } catch (error) {
        console.error('读取配置文件失败', error);
        showToast('导入失败：无法读取文件', 'error');
        return;
      }

      const parsed = parseImportConfig(text);
      if (!parsed.ok) {
        showToast(`导入失败：${parsed.error}`, 'error');
        return;
      }

      let nextSettings = parsed.value.settings;
      const nextShortcuts = parsed.value.shortcuts;
      if (nextSettings.appearance.background.kind === 'custom') {
        let hasCustomImage = false;
        try {
          hasCustomImage = (await getCustomWallpaper()) !== null;
        } catch (error) {
          console.warn('检查自定义图片失败', error);
        }
        if (!hasCustomImage) {
          nextSettings = {
            ...nextSettings,
            appearance: {
              ...nextSettings.appearance,
              background: { kind: 'default' },
            },
          };
        }
      }

      clearPendingSettingsSave();
      try {
        await saveAll(nextSettings, nextShortcuts);
      } catch (error) {
        console.error('写入导入配置失败', error);
        showToast('导入失败：无法写入本地存储', 'error');
        return;
      }
      settingsRef.current = nextSettings;
      shortcutsRef.current = nextShortcuts;
      setSettings(nextSettings);
      setShortcuts(nextShortcuts);
      showToast('配置已导入');
    },
    [clearPendingSettingsSave, showToast],
  );

  const handleConfirmReset = useCallback(async () => {
    clearPendingSettingsSave();
    const nextSettings = createDefaultSettings();
    const nextShortcuts = createDefaultShortcuts();
    let saveFailed = false;
    try {
      await deleteCustomWallpaper();
    } catch (error) {
      console.warn('清理自定义图片失败', error);
    }
    try {
      await saveAll(nextSettings, nextShortcuts);
    } catch (error) {
      console.error('恢复默认设置写入失败', error);
      saveFailed = true;
    }
    settingsRef.current = nextSettings;
    shortcutsRef.current = nextShortcuts;
    setSettings(nextSettings);
    setShortcuts(nextShortcuts);
    refreshCustom();
    setConfirm(null);
    showToast(
      saveFailed ? '已恢复默认，但写入本地存储失败' : '已恢复默认设置',
      saveFailed ? 'error' : 'info',
    );
  }, [clearPendingSettingsSave, refreshCustom, showToast]);

  /* --------------------------------- 渲染 --------------------------------- */

  const attribution = useMemo(() => {
    if (
      background.kind !== 'bing-daily' ||
      !wallpaper.bing.url ||
      !wallpaper.bing.meta
    ) {
      return null;
    }
    const meta = wallpaper.bing.meta;
    return (
      <a
        className="attribution"
        href={meta.copyrightLink || 'https://www.bing.com'}
        target="_blank"
        rel="noreferrer"
        title={meta.copyright || meta.title}
      >
        图片来自 Bing 每日一图
      </a>
    );
  }, [background.kind, wallpaper.bing.meta, wallpaper.bing.url]);

  return (
    <div
      className="page"
      data-media={media ? 'true' : 'false'}
      data-ink={ink}
      data-bg={background.kind}
    >
      <BackgroundLayer background={background} imageUrl={imageUrl} />

      <main className="newtab">
        <div className="newtab__center">
          <BingLogo className="newtab__logo" />
          <SearchBox
            openInNewTab={settings.search.openInNewTab}
            shortcutsEnabled={!anyModalOpen}
          />
          {settings.appearance.showShortcuts && (
            <ShortcutGrid
              shortcuts={displayedShortcuts}
              canAdd={!frequentMode && shortcuts.length < MAX_SHORTCUTS}
              readOnly={frequentMode}
              onAdd={handleAddShortcut}
              onEdit={handleEditShortcut}
              onRemove={handleRemoveShortcut}
            />
          )}
        </div>
      </main>

      {attribution}

      <CustomizeButton
        onClick={() => setPanelOpen(true)}
        expanded={panelOpen}
      />

      {panelOpen && (
        <CustomizePanel
          settings={settings}
          shortcuts={shortcuts}
          wallpaper={wallpaper}
          topSites={topSites}
          onClose={() => setPanelOpen(false)}
          onChangeSettings={updateSettings}
          onAddShortcut={handleAddShortcut}
          onEditShortcut={handleEditShortcut}
          onRemoveShortcut={handleRemoveShortcut}
          onReorderShortcuts={handleReorderShortcuts}
          onUploadImage={handleUploadImage}
          onRequestRemoveCustomImage={() => setConfirm('remove-custom')}
          onRetryBing={wallpaper.retryBing}
          onExportConfig={handleExportConfig}
          onImportConfig={handleImportConfig}
          onRequestReset={() => setConfirm('reset')}
        />
      )}

      {shortcutDialog && (
        <ShortcutDialog
          key={shortcutDialog.mode === 'edit' ? shortcutDialog.shortcut.id : 'new-shortcut'}
          mode={shortcutDialog.mode}
          initial={shortcutDialog.mode === 'edit' ? shortcutDialog.shortcut : undefined}
          onSubmit={handleSubmitShortcut}
          onClose={() => setShortcutDialog(null)}
        />
      )}

      {confirm === 'reset' && (
        <ConfirmDialog
          title="恢复默认设置？"
          message="背景、主题、搜索设置和快捷方式都会恢复初始状态，已上传的自定义图片也会被删除。此操作无法撤销。"
          confirmLabel="恢复默认"
          danger
          onConfirm={() => {
            void handleConfirmReset();
          }}
          onClose={() => setConfirm(null)}
        />
      )}

      {confirm === 'remove-custom' && (
        <ConfirmDialog
          title="移除自定义图片？"
          message="移除后无法恢复，当前自定义背景会改为默认背景。"
          confirmLabel="移除"
          danger
          onConfirm={() => {
            void handleConfirmRemoveCustom();
          }}
          onClose={() => setConfirm(null)}
        />
      )}

      <Toast toast={toast} />
    </div>
  );
}
