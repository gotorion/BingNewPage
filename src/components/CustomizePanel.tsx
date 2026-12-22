import type { CSSProperties, ReactNode } from 'react';
import type { WallpaperAssets } from '../hooks/useWallpaperAssets';
import type { BackgroundKind, Settings } from '../shared/types';
import { CheckIcon, CloseIcon } from './icons';
import { Modal } from './Modal';

interface CustomizePanelProps {
  settings: Settings;
  wallpaper: WallpaperAssets;
  onClose: () => void;
  onChangeSettings: (updater: (previous: Settings) => Settings) => void;
  onRetryBing: () => void;
  onShuffleUnsplash: () => void;
}

export function CustomizePanel({
  settings,
  wallpaper,
  onClose,
  onChangeSettings,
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
  onRetryBing: () => void;
  onShuffleUnsplash: () => void;
}

function BackgroundTab({
  settings,
  wallpaper,
  onChangeSettings,
  onRetryBing,
  onShuffleUnsplash,
}: BackgroundTabProps) {
  const background = settings.appearance.background;

  const setBackground = (next: Settings['appearance']['background']) => {
    onChangeSettings((previous) => ({
      ...previous,
      appearance: { ...previous.appearance, background: next },
    }));
  };

  const selectKind = (kind: BackgroundKind) => {
    setBackground({ kind });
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
            previewContent={
              !unsplash.url ? <span className="background-card__bing">Unsplash</span> : null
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
    </div>
  );
}
