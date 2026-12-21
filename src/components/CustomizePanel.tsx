import { useRef, useState, type CSSProperties, type ReactNode } from 'react';
import type { WallpaperAssets } from '../hooks/useWallpaperAssets';
import { MAX_IMAGE_BYTES } from '../shared/constants';
import type { BackgroundKind, Settings } from '../shared/types';
import { CheckIcon, CloseIcon, UploadIcon } from './icons';
import { Modal } from './Modal';

interface CustomizePanelProps {
  settings: Settings;
  wallpaper: WallpaperAssets;
  onClose: () => void;
  onChangeSettings: (updater: (previous: Settings) => Settings) => void;
  onUploadImage: (file: File) => Promise<void>;
  onRequestRemoveCustomImage: () => void;
  onRetryBing: () => void;
  onShuffleUnsplash: () => void;
}

export function CustomizePanel({
  settings,
  wallpaper,
  onClose,
  onChangeSettings,
  onUploadImage,
  onRequestRemoveCustomImage,
  onRetryBing,
  onShuffleUnsplash,
}: CustomizePanelProps) {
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

        <div className="customize-panel__body" tabIndex={0}>
          <BackgroundTab
            settings={settings}
            wallpaper={wallpaper}
            onChangeSettings={onChangeSettings}
            onUploadImage={onUploadImage}
            onRequestRemoveCustomImage={onRequestRemoveCustomImage}
            onRetryBing={onRetryBing}
            onShuffleUnsplash={onShuffleUnsplash}
          />
        </div>
      </div>
    </Modal>
  );
}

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
  onShuffleUnsplash: () => void;
}

function BackgroundTab({
  settings,
  wallpaper,
  onChangeSettings,
  onUploadImage,
  onRequestRemoveCustomImage,
  onRetryBing,
  onShuffleUnsplash,
}: BackgroundTabProps) {
  const background = settings.appearance.background;
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploadBusy, setUploadBusy] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);

  const setBackground = (next: Settings['appearance']['background']) => {
    onChangeSettings((previous) => ({
      ...previous,
      appearance: { ...previous.appearance, background: next },
    }));
  };

  const selectKind = (kind: BackgroundKind) => {
    setBackground({ kind });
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
  const unsplash = wallpaper.unsplash;
  const isBingSelected = background.kind === 'bing-daily';
  const isUnsplashSelected = background.kind === 'unsplash';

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

  const bingPreviewStyle: CSSProperties = bing.url ? { backgroundImage: `url("${bing.url}")` } : {};

  let unsplashStatusText = '';
  if (isUnsplashSelected) {
    if (unsplash.status === 'loading') {
      unsplashStatusText = unsplash.url ? '正在更新图片…' : '正在获取图片…';
    } else if (unsplash.status === 'unavailable') {
      unsplashStatusText = '暂时无法获取图片，已使用备用背景。';
    } else if (unsplash.error) {
      unsplashStatusText = '暂时无法获取图片，正在显示上一张缓存的壁纸。';
    } else if (unsplash.status === 'ready') {
      unsplashStatusText = '已加载一张精选图片';
    }
  }

  const unsplashPreviewStyle: CSSProperties = unsplash.url
    ? { backgroundImage: `url("${unsplash.url}")` }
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
            previewContent={!bing.url ? <span className="background-card__bing">Bing</span> : null}
          />
          <BackgroundCard
            label="Unsplash"
            selected={isUnsplashSelected}
            onClick={() => selectKind('unsplash')}
            previewClassName="background-card__preview--unsplash"
            previewStyle={unsplashPreviewStyle}
            previewContent={!unsplash.url ? <span className="background-card__bing">Unsplash</span> : null}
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

        {isUnsplashSelected && (
          <div className="unsplash-details" aria-live="polite">
            <div className="unsplash-details__text">
              <strong className="unsplash-details__title">
                {unsplash.meta?.title || 'Unsplash 精选'}
              </strong>
              <span className="unsplash-details__status">{unsplashStatusText}</span>
            </div>
            <button
              type="button"
              className="btn btn--text btn--small unsplash-details__action"
              onClick={onShuffleUnsplash}
            >
              换一张
            </button>
          </div>
        )}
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
    </div>
  );
}
