import { useEffect, useState } from 'react';
import { FALLBACK_BACKGROUND_COLOR } from '../shared/constants';

interface BackgroundLayerProps {
  imageUrl: string | null;
}

/** 纯展示的背景层：原样显示图片，图片未就绪或加载失败时兜底纯色。 */
export function BackgroundLayer({ imageUrl }: BackgroundLayerProps) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);

  useEffect(() => {
    setFailedUrl(null);
  }, [imageUrl]);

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
