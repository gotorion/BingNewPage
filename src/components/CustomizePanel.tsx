import {
  useRef,
  useState,
  type CSSProperties,
  type DragEvent,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import type { TopSitesState } from '../hooks/useTopSites';
import type { WallpaperAssets } from '../hooks/useWallpaperAssets';
import {
  BLUR_DEFAULT,
  BLUR_MAX,
  BLUR_MIN,
  MAX_IMAGE_BYTES,
  MAX_SHORTCUTS,
  OVERLAY_DEFAULT,
  OVERLAY_MAX,
  OVERLAY_MIN,
} from '../shared/constants';
import { GRADIENTS } from '../shared/gradients';
import type {
  BackgroundKind,
  GradientId,
  Settings,
  Shortcut,
  ThemeMode,
} from '../shared/types';
import { Favicon } from './Favicon';
import {
  CheckIcon,
  ChevronDownIcon,
  ChevronUpIcon,
  CloseIcon,
  GripIcon,
  PencilIcon,
  PlusIcon,
  TrashIcon,
  UploadIcon,
} from './icons';
import { Modal } from './Modal';

type TabId = 'background' | 'shortcuts' | 'theme' | 'search';

interface CustomizePanelProps {
  settings: Settings;
  shortcuts: Shortcut[];
  wallpaper: WallpaperAssets;
  topSites: TopSitesState;
  onClose: () => void;
  onChangeSettings: (updater: (previous: Settings) => Settings) => void;
  onAddShortcut: () => void;
  onEditShortcut: (shortcut: Shortcut) => void;
  onRemoveShortcut: (id: string) => void;
  onReorderShortcuts: (fromIndex: number, toIndex: number) => void;
  onUploadImage: (file: File) => Promise<void>;
  onRequestRemoveCustomImage: () => void;
  onRetryBing: () => void;
  onExportConfig: () => void;
  onImportConfig: (file: File) => Promise<void>;
  onRequestReset: () => void;
}

const TABS: { id: TabId; label: string }[] = [
  { id: 'background', label: '背景' },
  { id: 'shortcuts', label: '快捷方式' },
  { id: 'theme', label: '主题' },
  { id: 'search', label: '搜索' },
];

export function CustomizePanel({
  settings,
  shortcuts,
  wallpaper,
  topSites,
  onClose,
  onChangeSettings,
  onAddShortcut,
  onEditShortcut,
  onRemoveShortcut,
  onReorderShortcuts,
  onUploadImage,
  onRequestRemoveCustomImage,
  onRetryBing,
  onExportConfig,
  onImportConfig,
  onRequestReset,
}: CustomizePanelProps) {
  const [activeTab, setActiveTab] = useState<TabId>('background');
  const tablistRef = useRef<HTMLDivElement>(null);
  const importInputRef = useRef<HTMLInputElement>(null);

  const focusTab = (tabId: TabId) => {
    window.requestAnimationFrame(() => {
      tablistRef.current
        ?.querySelector<HTMLButtonElement>(`[data-tab="${tabId}"]`)
        ?.focus();
    });
  };

  const handleTabKeyDown = (
    event: KeyboardEvent<HTMLButtonElement>,
    currentIndex: number,
  ) => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) {
      return;
    }
    event.preventDefault();
    let nextIndex = currentIndex;
    if (event.key === 'ArrowRight') {
      nextIndex = (currentIndex + 1) % TABS.length;
    } else if (event.key === 'ArrowLeft') {
      nextIndex = (currentIndex - 1 + TABS.length) % TABS.length;
    } else if (event.key === 'Home') {
      nextIndex = 0;
    } else if (event.key === 'End') {
      nextIndex = TABS.length - 1;
    }
    const nextTab = TABS[nextIndex];
    setActiveTab(nextTab.id);
    focusTab(nextTab.id);
  };

  return (
    <Modal onClose={onClose} labelledBy="customize-title" variant="drawer">
      <div className="customize-panel">
        <header className="customize-panel__header">
          <h2 id="customize-title" className="customize-panel__title">
            自定义新标签页
          </h2>
          <button
            type="button"
            className="icon-button"
            aria-label="关闭自定义面板"
            onClick={onClose}
            data-autofocus
          >
            <CloseIcon size={22} />
          </button>
        </header>

        <div
          ref={tablistRef}
          className="customize-tabs"
          role="tablist"
          aria-label="自定义分类"
        >
          {TABS.map((tab, index) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              id={`customize-tab-${tab.id}`}
              data-tab={tab.id}
              className="customize-tab"
              aria-selected={activeTab === tab.id}
              aria-controls={`customize-tabpanel-${tab.id}`}
              tabIndex={activeTab === tab.id ? 0 : -1}
              onClick={() => setActiveTab(tab.id)}
              onKeyDown={(event) => handleTabKeyDown(event, index)}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div
          className="customize-panel__body"
          id={`customize-tabpanel-${activeTab}`}
          role="tabpanel"
          aria-labelledby={`customize-tab-${activeTab}`}
          tabIndex={0}
        >
          {activeTab === 'background' && (
            <BackgroundTab
              settings={settings}
              wallpaper={wallpaper}
              onChangeSettings={onChangeSettings}
              onUploadImage={onUploadImage}
              onRequestRemoveCustomImage={onRequestRemoveCustomImage}
              onRetryBing={onRetryBing}
            />
          )}
          {activeTab === 'shortcuts' && (
            <ShortcutsTab
              shortcuts={shortcuts}
              showShortcuts={settings.appearance.showShortcuts}
              source={settings.shortcuts.source}
              topSites={topSites}
              onChangeSettings={onChangeSettings}
              onAddShortcut={onAddShortcut}
              onEditShortcut={onEditShortcut}
              onRemoveShortcut={onRemoveShortcut}
              onReorderShortcuts={onReorderShortcuts}
            />
          )}
          {activeTab === 'theme' && (
            <ThemeTab
              theme={settings.appearance.theme}
              onChangeSettings={onChangeSettings}
            />
          )}
          {activeTab === 'search' && (
            <SearchTab
              openInNewTab={settings.search.openInNewTab}
              onChangeSettings={onChangeSettings}
            />
          )}
        </div>

        <footer className="customize-panel__footer">
          <span className="customize-panel__footer-label">备份与恢复</span>
          <div className="customize-panel__footer-actions">
            <button type="button" className="footer-action" onClick={onExportConfig}>
              导出配置
            </button>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              className="footer-action"
              onClick={() => importInputRef.current?.click()}
            >
              导入配置
            </button>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              className="footer-action footer-action--danger"
              onClick={onRequestReset}
            >
              恢复默认
            </button>
          </div>
          <input
            ref={importInputRef}
            type="file"
            accept=".json,application/json"
            hidden
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = '';
              if (file) {
                void onImportConfig(file);
              }
            }}
          />
        </footer>
      </div>
    </Modal>
  );
}

/* -------------------------------------------------------------------------- */
/*                                  背景                                      */
/* -------------------------------------------------------------------------- */

interface BackgroundCardProps {
  label: string;
  selected: boolean;
  onClick: () => void;
  previewClassName?: string;
  previewStyle?: CSSProperties;
  previewContent?: ReactNode;
}

function BackgroundCard({
  label,
  selected,
  onClick,
  previewClassName,
  previewStyle,
  previewContent,
}: BackgroundCardProps) {
  return (
    <button
      type="button"
      className={`background-card${selected ? ' is-selected' : ''}`}
      aria-pressed={selected}
      onClick={onClick}
    >
      <span
        className={`background-card__preview${previewClassName ? ` ${previewClassName}` : ''}`}
        style={previewStyle}
        aria-hidden="true"
      >
        {previewContent}
        {selected && (
          <span className="background-card__check">
            <CheckIcon size={13} />
          </span>
        )}
      </span>
      <span className="background-card__label">{label}</span>
    </button>
  );
}

interface BackgroundTabProps {
  settings: Settings;
  wallpaper: WallpaperAssets;
  onChangeSettings: (updater: (previous: Settings) => Settings) => void;
  onUploadImage: (file: File) => Promise<void>;
  onRequestRemoveCustomImage: () => void;
  onRetryBing: () => void;
}

function BackgroundTab({
  settings,
  wallpaper,
  onChangeSettings,
  onUploadImage,
  onRequestRemoveCustomImage,
  onRetryBing,
}: BackgroundTabProps) {
  const background = settings.appearance.background;
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploadBusy, setUploadBusy] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);

  const currentImageAdjustments = () => {
    const current = settings.appearance.background;
    if (current.kind === 'bing-daily' || current.kind === 'custom') {
      return { overlay: current.overlay, blur: current.blur };
    }
    return { overlay: OVERLAY_DEFAULT, blur: BLUR_DEFAULT };
  };

  const setBackground = (next: Settings['appearance']['background']) => {
    onChangeSettings((previous) => ({
      ...previous,
      appearance: { ...previous.appearance, background: next },
    }));
  };

  const selectKind = (kind: BackgroundKind) => {
    if (kind === 'default') {
      setBackground({ kind: 'default' });
    } else if (kind === 'bing-daily' || kind === 'custom') {
      setBackground({ kind, ...currentImageAdjustments() });
    }
  };

  const updateImageAdjustments = (patch: Partial<{ overlay: number; blur: number }>) => {
    onChangeSettings((previous) => {
      const current = previous.appearance.background;
      if (current.kind !== 'bing-daily' && current.kind !== 'custom') {
        return previous;
      }
      return {
        ...previous,
        appearance: {
          ...previous.appearance,
          background: { ...current, ...patch },
        },
      };
    });
  };

  const handleFile = async (file: File) => {
    if (uploadBusy) {
      return;
    }
    setUploadError(null);
    setUploadBusy(true);
    try {
      await onUploadImage(file);
    } catch (error) {
      setUploadError(error instanceof Error ? error.message : '图片处理失败，请换一张试试');
    } finally {
      setUploadBusy(false);
    }
  };

  const openFilePicker = () => {
    if (!uploadBusy) {
      setUploadError(null);
      fileInputRef.current?.click();
    }
  };

  const bing = wallpaper.bing;
  const isBingSelected = background.kind === 'bing-daily';
  const isImageBackground = background.kind === 'bing-daily' || background.kind === 'custom';

  let bingStatusText = '';
  if (isBingSelected) {
    if (bing.status === 'loading') {
      bingStatusText = bing.url ? '正在更新今日图片…' : '正在获取今日图片…';
    } else if (bing.status === 'unavailable') {
      bingStatusText = '暂时无法获取今日图片，已使用备用背景。';
    } else if (bing.error) {
      bingStatusText = '今日图片暂时无法获取，正在显示已缓存的壁纸。';
    } else if (bing.status === 'ready' && bing.isToday) {
      bingStatusText = '今日图片已加载';
    } else if (bing.status === 'ready') {
      bingStatusText = '正在显示已缓存的壁纸';
    }
  }

  const bingPreviewStyle: CSSProperties = wallpaper.bing.url
    ? { backgroundImage: `url("${wallpaper.bing.url}")` }
    : {};

  return (
    <div className="bg-tab">
      <section className="panel-section">
        <h3 className="panel-section__title">选择背景</h3>
        <div className="background-grid">
          <BackgroundCard
            label="默认"
            selected={background.kind === 'default'}
            onClick={() => selectKind('default')}
            previewClassName="background-card__preview--default"
            previewContent={<span className="background-card__bing">Bing</span>}
          />
          <BackgroundCard
            label="Bing 每日一图"
            selected={isBingSelected}
            onClick={() => selectKind('bing-daily')}
            previewClassName="background-card__preview--bing"
            previewStyle={bingPreviewStyle}
            previewContent={
              !wallpaper.bing.url ? <span className="background-card__bing">Bing</span> : null
            }
          />
        </div>

        {isBingSelected && (
          <div className="bing-details" aria-live="polite">
            <div className="bing-details__text">
              <strong className="bing-details__title">{bing.meta?.title || 'Bing 每日一图'}</strong>
              {bing.meta?.copyright && (
                <span className="bing-details__copyright">{bing.meta.copyright}</span>
              )}
              <span className="bing-details__status">{bingStatusText}</span>
            </div>
            {(bing.error || bing.status === 'unavailable') && (
              <button
                type="button"
                className="btn btn--text btn--small bing-details__retry"
                onClick={onRetryBing}
              >
                重试
              </button>
            )}
          </div>
        )}
      </section>

      <section className="panel-section">
        <h3 className="panel-section__title">渐变</h3>
        <div className="gradient-grid">
          {GRADIENTS.map((gradient) => {
            const selected =
              background.kind === 'gradient' && background.gradientId === gradient.id;
            return (
              <button
                key={gradient.id}
                type="button"
                className={`gradient-card${selected ? ' is-selected' : ''}`}
                aria-pressed={selected}
                onClick={() =>
                  setBackground({ kind: 'gradient', gradientId: gradient.id as GradientId })
                }
              >
                <span
                  className="gradient-card__swatch"
                  style={{ backgroundImage: gradient.css }}
                  aria-hidden="true"
                >
                  {selected && (
                    <span className="background-card__check">
                      <CheckIcon size={12} />
                    </span>
                  )}
                </span>
                <span className="gradient-card__label">{gradient.name}</span>
              </button>
            );
          })}
        </div>
      </section>

      <section className="panel-section">
        <h3 className="panel-section__title">自定义图片</h3>
        {wallpaper.customUrl ? (
          <div className="custom-bg">
            <BackgroundCard
              label="我的图片"
              selected={background.kind === 'custom'}
              onClick={() => selectKind('custom')}
              previewClassName="background-card__preview--custom"
              previewStyle={{ backgroundImage: `url("${wallpaper.customUrl}")` }}
            />
            <div className="custom-bg__actions">
              <button
                type="button"
                className="btn btn--outline btn--small"
                onClick={openFilePicker}
                disabled={uploadBusy}
              >
                {uploadBusy ? '正在处理…' : '更换图片'}
              </button>
              <button
                type="button"
                className="btn btn--text btn--small btn--danger-text"
                onClick={onRequestRemoveCustomImage}
                disabled={uploadBusy}
              >
                移除图片
              </button>
            </div>
            <p className="panel-hint">图片只保存在本机，会在上传前压缩。</p>
          </div>
        ) : (
          <button
            type="button"
            className={`upload-dropzone${dragOver ? ' is-drag-over' : ''}`}
            onClick={openFilePicker}
            disabled={uploadBusy}
            onDragEnter={(event) => {
              event.preventDefault();
              if (!uploadBusy) {
                setDragOver(true);
              }
            }}
            onDragOver={(event) => {
              event.preventDefault();
              if (event.dataTransfer) {
                event.dataTransfer.dropEffect = 'copy';
              }
            }}
            onDragLeave={(event) => {
              if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
                setDragOver(false);
              }
            }}
            onDrop={(event) => {
              event.preventDefault();
              setDragOver(false);
              const file = event.dataTransfer.files?.[0];
              if (file) {
                void handleFile(file);
              }
            }}
          >
            {uploadBusy ? (
              <>
                <span className="upload-dropzone__spinner" aria-hidden="true" />
                <span className="upload-dropzone__title">正在处理图片…</span>
              </>
            ) : (
              <>
                <UploadIcon size={26} />
                <span className="upload-dropzone__title">上传图片</span>
                <span className="upload-dropzone__hint">点击选择，或把图片拖到这里</span>
                <span className="upload-dropzone__hint">
                  JPG / PNG / WebP · 最大 {Math.round(MAX_IMAGE_BYTES / 1024 / 1024)}MB
                </span>
              </>
            )}
          </button>
        )}
        {background.kind === 'custom' && !wallpaper.customUrl && wallpaper.customStatus === 'idle' && (
          <p className="inline-note">当前自定义背景没有对应的本地图片，请重新上传。</p>
        )}
        {wallpaper.customStatus === 'error' && (
          <p className="inline-error" role="alert">
            读取自定义图片失败，请重新上传。
          </p>
        )}
        {uploadError && (
          <p className="inline-error" role="alert">
            {uploadError}
          </p>
        )}
        {uploadBusy && wallpaper.customUrl && (
          <p className="inline-status" role="status">
            正在处理新图片…
          </p>
        )}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          hidden
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = '';
            if (file) {
              void handleFile(file);
            }
          }}
        />
      </section>

      {isImageBackground && (background.kind === 'bing-daily' || background.kind === 'custom') && (
        <section className="panel-section image-adjustments">
          <h3 className="panel-section__title">图片调节</h3>
          <div className="slider-row">
            <div className="slider-row__head">
              <label htmlFor="overlay-slider">遮罩强度</label>
              <span className="slider-row__value">{background.overlay}%</span>
            </div>
            <input
              id="overlay-slider"
              className="slider"
              type="range"
              min={OVERLAY_MIN}
              max={OVERLAY_MAX}
              step={5}
              value={background.overlay}
              aria-valuetext={`${background.overlay}%`}
              onChange={(event) => updateImageAdjustments({ overlay: Number(event.target.value) })}
            />
          </div>
          <div className="slider-row">
            <div className="slider-row__head">
              <label htmlFor="blur-slider">模糊</label>
              <span className="slider-row__value">{background.blur}px</span>
            </div>
            <input
              id="blur-slider"
              className="slider"
              type="range"
              min={BLUR_MIN}
              max={BLUR_MAX}
              step={1}
              value={background.blur}
              aria-valuetext={`${background.blur} 像素`}
              onChange={(event) => updateImageAdjustments({ blur: Number(event.target.value) })}
            />
          </div>
        </section>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                                快捷方式                                     */
/* -------------------------------------------------------------------------- */

interface ShortcutsTabProps {
  shortcuts: Shortcut[];
  showShortcuts: boolean;
  source: Settings['shortcuts']['source'];
  topSites: TopSitesState;
  onChangeSettings: (updater: (previous: Settings) => Settings) => void;
  onAddShortcut: () => void;
  onEditShortcut: (shortcut: Shortcut) => void;
  onRemoveShortcut: (id: string) => void;
  onReorderShortcuts: (fromIndex: number, toIndex: number) => void;
}

function ShortcutsTab({
  shortcuts,
  showShortcuts,
  source,
  topSites,
  onChangeSettings,
  onAddShortcut,
  onEditShortcut,
  onRemoveShortcut,
  onReorderShortcuts,
}: ShortcutsTabProps) {
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [overId, setOverId] = useState<string | null>(null);
  const atLimit = shortcuts.length >= MAX_SHORTCUTS;

  const resetDrag = () => {
    setDraggedId(null);
    setOverId(null);
  };

  const handleDragStart = (event: DragEvent<HTMLLIElement>, shortcut: Shortcut) => {
    setDraggedId(shortcut.id);
    if (event.dataTransfer) {
      event.dataTransfer.effectAllowed = 'move';
      event.dataTransfer.setData('text/plain', shortcut.id);
    }
  };

  const handleDragOver = (event: DragEvent<HTMLLIElement>, targetId: string) => {
    if (!draggedId || draggedId === targetId) {
      return;
    }
    event.preventDefault();
    if (event.dataTransfer) {
      event.dataTransfer.dropEffect = 'move';
    }
    if (overId !== targetId) {
      setOverId(targetId);
    }
  };

  const handleDrop = (event: DragEvent<HTMLLIElement>, targetId: string) => {
    event.preventDefault();
    if (draggedId && draggedId !== targetId) {
      const from = shortcuts.findIndex((shortcut) => shortcut.id === draggedId);
      const to = shortcuts.findIndex((shortcut) => shortcut.id === targetId);
      if (from >= 0 && to >= 0) {
        onReorderShortcuts(from, to);
      }
    }
    resetDrag();
  };

  return (
    <div className="shortcuts-tab">
      <div className="switch-row">
        <div className="switch-row__text">
          <span id="show-shortcuts-label" className="switch-row__title">
            显示快捷方式
          </span>
          <span className="switch-row__hint">关闭后主页隐藏，已添加的快捷方式仍保留。</span>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={showShortcuts}
          aria-labelledby="show-shortcuts-label"
          className="switch"
          onClick={() =>
            onChangeSettings((previous) => ({
              ...previous,
              appearance: {
                ...previous.appearance,
                showShortcuts: !previous.appearance.showShortcuts,
              },
            }))
          }
        >
          <span className="switch__thumb" aria-hidden="true" />
        </button>
      </div>

      <fieldset className="radio-fieldset">
        <legend className="panel-section__title">主页显示</legend>
        <label className="radio-row">
          <input
            type="radio"
            name="shortcut-source"
            checked={source === 'manual'}
            onChange={() =>
              onChangeSettings((previous) => ({
                ...previous,
                shortcuts: { ...previous.shortcuts, source: 'manual' },
              }))
            }
          />
          <span>
            <span className="radio-row__title">我添加的</span>
            <span className="radio-row__hint">显示下面你自己添加的快捷方式</span>
          </span>
        </label>
        <label className="radio-row">
          <input
            type="radio"
            name="shortcut-source"
            checked={source === 'frequent'}
            onChange={() =>
              onChangeSettings((previous) => ({
                ...previous,
                shortcuts: { ...previous.shortcuts, source: 'frequent' },
              }))
            }
          />
          <span>
            <span className="radio-row__title">最近使用的</span>
            <span className="radio-row__hint">显示浏览器最常访问的网站，自动更新</span>
          </span>
        </label>
        {source === 'frequent' && (
          <div className="shortcuts-source-note" aria-live="polite">
            {topSites.loading ? (
              <span>正在读取常访站点…</span>
            ) : topSites.available ? (
              topSites.shortcuts.length > 0 ? (
                <span>已读取 {topSites.shortcuts.length} 个常访站点，主页上不能编辑或删除它们。</span>
              ) : (
                <span>浏览器暂时没有常访站点数据，可切回「我添加的」使用自己的列表。</span>
              )
            ) : (
              <>
                <span>当前环境无法读取常访站点（需要在扩展中打开）。</span>
                <button type="button" className="btn btn--text btn--small" onClick={topSites.retry}>
                  重试
                </button>
              </>
            )}
          </div>
        )}
      </fieldset>

      <div className="shortcuts-tab__heading">
        <h3 className="panel-section__title">我添加的</h3>
        <span className="shortcuts-tab__count" aria-label={`已添加 ${shortcuts.length} 个，最多 ${MAX_SHORTCUTS} 个`}>
          {shortcuts.length} / {MAX_SHORTCUTS}
        </span>
      </div>

      {shortcuts.length === 0 ? (
        <div className="empty-state">
          <p>还没有快捷方式</p>
          <span>添加常用的网站，它们会出现在主页搜索框下方。</span>
        </div>
      ) : (
        <ul className="shortcut-editor" aria-label="编辑快捷方式">
          {shortcuts.map((shortcut, index) => (
            <li
              key={shortcut.id}
              className={`shortcut-row${draggedId === shortcut.id ? ' is-dragging' : ''}${
                overId === shortcut.id ? ' is-drag-over' : ''
              }`}
              draggable
              onDragStart={(event) => handleDragStart(event, shortcut)}
              onDragOver={(event) => handleDragOver(event, shortcut.id)}
              onDrop={(event) => handleDrop(event, shortcut.id)}
              onDragEnd={resetDrag}
            >
              <span className="shortcut-row__handle" aria-hidden="true">
                <GripIcon size={16} />
              </span>
              <span className="shortcut-row__favicon">
                <Favicon shortcut={shortcut} size={24} />
              </span>
              <span className="shortcut-row__text">
                <span className="shortcut-row__title" title={shortcut.title}>
                  {shortcut.title}
                </span>
                <span className="shortcut-row__url" title={shortcut.url}>
                  {shortcut.url}
                </span>
              </span>
              <span className="shortcut-row__actions">
                <button
                  type="button"
                  className="row-icon-button"
                  aria-label={`上移 ${shortcut.title}`}
                  title="上移"
                  disabled={index === 0}
                  onClick={() => onReorderShortcuts(index, index - 1)}
                >
                  <ChevronUpIcon size={18} />
                </button>
                <button
                  type="button"
                  className="row-icon-button"
                  aria-label={`下移 ${shortcut.title}`}
                  title="下移"
                  disabled={index === shortcuts.length - 1}
                  onClick={() => onReorderShortcuts(index, index + 1)}
                >
                  <ChevronDownIcon size={18} />
                </button>
                <button
                  type="button"
                  className="row-icon-button"
                  aria-label={`修改 ${shortcut.title}`}
                  title="修改"
                  onClick={() => onEditShortcut(shortcut)}
                >
                  <PencilIcon size={16} />
                </button>
                <button
                  type="button"
                  className="row-icon-button row-icon-button--danger"
                  aria-label={`移除 ${shortcut.title}`}
                  title="移除"
                  onClick={() => onRemoveShortcut(shortcut.id)}
                >
                  <TrashIcon size={16} />
                </button>
              </span>
            </li>
          ))}
        </ul>
      )}

      <button
        type="button"
        className="btn btn--outline btn--full shortcuts-tab__add"
        onClick={onAddShortcut}
        disabled={atLimit}
      >
        <PlusIcon size={18} />
        添加快捷方式
      </button>
      {atLimit && (
        <p className="panel-hint">已达到 {MAX_SHORTCUTS} 个上限，移除一个后才能继续添加。</p>
      )}
      {shortcuts.length > 1 && (
        <p className="panel-hint">拖动左侧手柄或使用箭头调整顺序，最多显示 {MAX_SHORTCUTS} 个。</p>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                                   主题                                      */
/* -------------------------------------------------------------------------- */

const THEME_OPTIONS: { id: ThemeMode; label: string; hint: string }[] = [
  { id: 'light', label: '浅色', hint: '始终使用明亮外观' },
  { id: 'dark', label: '深色', hint: '始终使用深色外观' },
  { id: 'system', label: '跟随系统', hint: '随 Windows 的浅色/深色设置切换' },
];

interface ThemeTabProps {
  theme: ThemeMode;
  onChangeSettings: (updater: (previous: Settings) => Settings) => void;
}

function ThemeTab({ theme, onChangeSettings }: ThemeTabProps) {
  return (
    <div className="theme-tab">
      <h3 className="panel-section__title">颜色模式</h3>
      <div className="theme-grid">
        {THEME_OPTIONS.map((option) => {
          const selected = theme === option.id;
          return (
            <button
              key={option.id}
              type="button"
              className={`theme-option${selected ? ' is-selected' : ''}`}
              aria-pressed={selected}
              onClick={() =>
                onChangeSettings((previous) => ({
                  ...previous,
                  appearance: { ...previous.appearance, theme: option.id },
                }))
              }
            >
              <span
                className={`theme-option__preview theme-option__preview--${option.id}`}
                aria-hidden="true"
              >
                <span className="theme-option__logo">Bing</span>
                <span className="theme-option__bar" />
                {selected && (
                  <span className="background-card__check">
                    <CheckIcon size={12} />
                  </span>
                )}
              </span>
              <span className="theme-option__label">{option.label}</span>
            </button>
          );
        })}
      </div>
      <p className="panel-hint">
        主题会切换默认背景、文字、搜索框和面板的颜色；图片或渐变背景有自己的文字配色。
      </p>
      <div className="theme-note">
        <span className="theme-note__swatch" aria-hidden="true" />
        <span>当前：{THEME_OPTIONS.find((option) => option.id === theme)?.hint}</span>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                                   搜索                                      */
/* -------------------------------------------------------------------------- */

interface SearchTabProps {
  openInNewTab: boolean;
  onChangeSettings: (updater: (previous: Settings) => Settings) => void;
}

function SearchTab({ openInNewTab, onChangeSettings }: SearchTabProps) {
  const setOpenMode = (value: boolean) => {
    onChangeSettings((previous) => ({
      ...previous,
      search: { ...previous.search, openInNewTab: value },
    }));
  };

  return (
    <div className="search-tab">
      <h3 className="panel-section__title">搜索引擎</h3>
      <div className="engine-card">
        <span className="engine-card__mark" aria-hidden="true">
          b
        </span>
        <span className="engine-card__text">
          <strong>Bing</strong>
          <span>搜索由 Bing 提供，当前版本固定使用 Bing。</span>
        </span>
      </div>

      <fieldset className="radio-fieldset">
        <legend className="panel-section__title">搜索结果的打开方式</legend>
        <label className="radio-row">
          <input
            type="radio"
            name="open-in-new-tab"
            checked={!openInNewTab}
            onChange={() => setOpenMode(false)}
          />
          <span>
            <span className="radio-row__title">当前标签页</span>
            <span className="radio-row__hint">默认，和 Chrome 新标签页一致</span>
          </span>
        </label>
        <label className="radio-row">
          <input
            type="radio"
            name="open-in-new-tab"
            checked={openInNewTab}
            onChange={() => setOpenMode(true)}
          />
          <span>
            <span className="radio-row__title">新标签页</span>
            <span className="radio-row__hint">保留当前新标签页，在后台标签中显示结果</span>
          </span>
        </label>
      </fieldset>

      <p className="panel-hint">
        直接输入以 http:// 或 https:// 开头的网址时会直接打开，不经过搜索。按{' '}
        <kbd>Ctrl</kbd> + <kbd>K</kbd> 或 <kbd>/</kbd> 可以回到搜索框，<kbd>Esc</kbd> 清空内容。
      </p>
      <p className="panel-hint">当前版本不发送搜索建议，输入过程中不会向 Bing 发送半截关键词。</p>
    </div>
  );
}
