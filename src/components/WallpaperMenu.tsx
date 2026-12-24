import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import type { UnsplashCategoryId } from '../shared/types';
import { CheckIcon, ImageIcon } from './icons';

const SOURCES: { id: UnsplashCategoryId; label: string }[] = [
  { id: 'nature', label: '自然风光' },
  { id: 'ocean', label: '海洋沙滩' },
  { id: 'city', label: '城市建筑' },
  { id: 'night', label: '星空夜色' },
  { id: 'renaissance', label: '文艺复兴' },
];

interface WallpaperMenuProps {
  value: UnsplashCategoryId;
  onChange: (category: UnsplashCategoryId) => void;
}

export function WallpaperMenu({ value, onChange }: WallpaperMenuProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const itemRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const closeMenu = () => {
    setOpen(false);
    buttonRef.current?.focus();
  };

  useEffect(() => {
    if (!open) {
      return;
    }
    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [open]);

  useEffect(() => {
    if (!open) {
      return;
    }
    const index = SOURCES.findIndex((source) => source.id === value);
    itemRefs.current[Math.max(0, index)]?.focus();
  }, [open, value]);

  const handleItemKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      closeMenu();
      return;
    }
    let next = index;
    if (event.key === 'ArrowDown') {
      next = (index + 1) % SOURCES.length;
    } else if (event.key === 'ArrowUp') {
      next = (index - 1 + SOURCES.length) % SOURCES.length;
    } else if (event.key === 'Home') {
      next = 0;
    } else if (event.key === 'End') {
      next = SOURCES.length - 1;
    } else {
      return;
    }
    event.preventDefault();
    itemRefs.current[next]?.focus();
  };

  return (
    <div className="wallpaper-menu" ref={rootRef}>
      <button
        ref={buttonRef}
        type="button"
        className="wallpaper-menu__button"
        aria-label="选择壁纸"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((previous) => !previous)}
        onKeyDown={(event) => {
          if (event.key === 'Escape' && open) {
            event.preventDefault();
            closeMenu();
          }
        }}
      >
        <ImageIcon size={18} />
      </button>

      {open && (
        <div className="wallpaper-menu__popup" role="menu" aria-label="壁纸来源">
          {SOURCES.map((source, index) => (
            <button
              key={source.id}
              ref={(element) => {
                itemRefs.current[index] = element;
              }}
              type="button"
              role="menuitemradio"
              aria-checked={value === source.id}
              className="wallpaper-menu__item"
              onClick={() => {
                onChange(source.id);
                setOpen(false);
                buttonRef.current?.focus();
              }}
              onKeyDown={(event) => handleItemKeyDown(event, index)}
            >
              <span className="wallpaper-menu__check" aria-hidden="true">
                {value === source.id && <CheckIcon size={14} />}
              </span>
              <span>{source.label}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
