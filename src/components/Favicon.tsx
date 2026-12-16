import { useEffect, useMemo, useState } from 'react';
import { getFaviconUrl, getFallbackVisual } from '../services/favicon';
import type { Shortcut } from '../shared/types';

interface FaviconProps {
  shortcut: Pick<Shortcut, 'title' | 'url'>;
  size?: number;
}

/**
 * 用扩展的本地 _favicon 接口取站点图标；失败或普通网页预览时显示彩色首字母方块。
 */
export function Favicon({ shortcut, size = 32 }: FaviconProps) {
  const [failed, setFailed] = useState(false);
  const source = useMemo(() => getFaviconUrl(shortcut.url, 64), [shortcut.url]);

  useEffect(() => {
    setFailed(false);
  }, [shortcut.url]);

  if (source && !failed) {
    return (
      <img
        className="favicon favicon--image"
        src={source}
        alt=""
        width={size}
        height={size}
        style={{ width: size, height: size }}
        draggable={false}
        onError={() => setFailed(true)}
      />
    );
  }

  const visual = getFallbackVisual(shortcut.title, shortcut.url);
  return (
    <span
      className="favicon favicon--fallback"
      aria-hidden="true"
      style={{
        width: size,
        height: size,
        fontSize: Math.round(size * 0.48),
        background: visual.background,
        color: visual.color,
      }}
    >
      {visual.letter}
    </span>
  );
}
