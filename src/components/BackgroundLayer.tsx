import { useEffect, useState } from 'react';
import { FALLBACK_BACKGROUND_COLOR, OVERLAY_MAX } from '../shared/constants';
import type { BackgroundSetting } from '../shared/types';

interface BackgroundLayerProps {
  background: BackgroundSetting;
  imageUrl: string | null;
}

/** 纯展示的背景层：默认纯色，或图片（含兜底纯色、遮罩与模糊）。 */
export function BackgroundLayer({ background, imageUrl }: BackgroundLayerProps) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);

  useEffect(() => {
    setFailedUrl(null);
  }, [imageUrl]);

  if (background.kind === 'default') {
    return null;
  }

  const usableUrl = imageUrl && imageUrl !== failedUrl ? imageUrl : null;
  const overlayOpacity = Math.min(1, Math.max(0, background.overlay / OVERLAY_MAX));

  return (
    <div
      className="background-layer background-layer--media"
      style={{ backgroundColor: FALLBACK_BACKGROUND_COLOR }}
      aria-hidden="true"
    >
      {usableUrl && (
        <img
          key={usableUrl}
          className="background-layer__image"
          src={usableUrl}
          alt=""
          draggable={false}
          style={background.blur > 0 ? { filter: `blur(${background.blur}px)` } : undefined}
          onError={() => setFailedUrl(usableUrl)}
        />
      )}
      <div className="background-layer__scrim" style={{ opacity: overlayOpacity }} />
    </div>
  );
}
