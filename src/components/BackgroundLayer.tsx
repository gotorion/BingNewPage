import { useEffect, useState } from 'react';
import { FALLBACK_IMAGE_BACKGROUND, GRADIENTS, getGradient } from '../shared/gradients';
import { OVERLAY_MAX } from '../shared/constants';
import type { BackgroundSetting } from '../shared/types';

interface BackgroundLayerProps {
  background: BackgroundSetting;
  imageUrl: string | null;
}

/** 纯展示的背景层：默认 / 渐变 / 图片（含备用渐变、遮罩与模糊）。 */
export function BackgroundLayer({ background, imageUrl }: BackgroundLayerProps) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);

  useEffect(() => {
    setFailedUrl(null);
  }, [imageUrl]);

  if (background.kind === 'default') {
    return null;
  }

  if (background.kind === 'gradient') {
    const gradient = getGradient(background.gradientId) ?? GRADIENTS[0];
    return (
      <div
        className="background-layer background-layer--gradient"
        style={{ backgroundImage: gradient.css }}
        aria-hidden="true"
      />
    );
  }

  const usableUrl = imageUrl && imageUrl !== failedUrl ? imageUrl : null;
  const overlayOpacity = Math.min(1, Math.max(0, background.overlay / OVERLAY_MAX));

  return (
    <div
      className="background-layer background-layer--media"
      style={{ backgroundImage: FALLBACK_IMAGE_BACKGROUND }}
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
