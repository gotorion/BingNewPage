import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import type { BackgroundKind } from '../shared/types';
import { CheckIcon, ImageIcon } from './icons';

const SOURCES: { kind: BackgroundKind; label: string }[] = [
  { kind: 'default', label: '默认背景' },
  { kind: 'bing-daily', label: 'Bing 每日一图' },
  { kind: 'unsplash', label: 'Unsplash 精选图' },
];

interface WallpaperMenuProps {
  value: BackgroundKind;
  onChange: (kind: BackgroundKind) => void;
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
    const index = SOURCES.findIndex((source) => source.kind === value);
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
              key={source.kind}
              ref={(element) => {
                itemRefs.current[index] = element;
              }}
              type="button"
              role="menuitemradio"
              aria-checked={value === source.kind}
              className="wallpaper-menu__item"
              onClick={() => {
                onChange(source.kind);
                setOpen(false);
                buttonRef.current?.focus();
              }}
              onKeyDown={(event) => handleItemKeyDown(event, index)}
            >
              <span className="wallpaper-menu__check" aria-hidden="true">
                {value === source.kind && <CheckIcon size={14} />}
              </span>
              <span>{source.label}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
