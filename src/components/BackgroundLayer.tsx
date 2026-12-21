import { useEffect, useState } from 'react';
import { FALLBACK_BACKGROUND_COLOR } from '../shared/constants';
import type { BackgroundSetting } from '../shared/types';

interface BackgroundLayerProps {
  background: BackgroundSetting;
  imageUrl: string | null;
}

/** 纯展示的背景层：默认纯色，或原样显示图片（含兜底纯色）。 */
export function BackgroundLayer({ background, imageUrl }: BackgroundLayerProps) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);

  useEffect(() => {
    setFailedUrl(null);
  }, [imageUrl]);

  if (background.kind === 'default') {
    return null;
  }

  const usableUrl = imageUrl && imageUrl !== failedUrl ? imageUrl : null;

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
          onError={() => setFailedUrl(usableUrl)}
        />
      )}
    </div>
  );
}
