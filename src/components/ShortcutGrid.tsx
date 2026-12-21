import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
} from 'react';
import type { Shortcut } from '../shared/types';
import { Favicon } from './Favicon';
import { MoreIcon, PlusIcon } from './icons';

interface ShortcutGridProps {
  shortcuts: Shortcut[];
  canAdd: boolean;
  readOnly?: boolean;
  onAdd: () => void;
  onEdit: (shortcut: Shortcut) => void;
  onRemove: (id: string) => void;
}

interface ShortcutTileProps {
  shortcut: Shortcut;
  readOnly: boolean;
  menuOpen: boolean;
  onToggleMenu: () => void;
  onCloseMenu: () => void;
  onEdit: () => void;
  onRemove: () => void;
}

function ShortcutTile({
  shortcut,
  readOnly,
  menuOpen,
  onToggleMenu,
  onCloseMenu,
  onEdit,
  onRemove,
}: ShortcutTileProps) {
  const moreRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (menuOpen) {
      menuRef.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus();
    }
  }, [menuOpen]);

  const closeAndRefocus = () => {
    onCloseMenu();
    window.requestAnimationFrame(() => moreRef.current?.focus());
  };

  const handleMenuKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      closeAndRefocus();
      return;
    }
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      const items = Array.from(
        menuRef.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]') ?? [],
      );
      if (items.length === 0) {
        return;
      }
      event.preventDefault();
      const currentIndex = items.indexOf(document.activeElement as HTMLButtonElement);
      const step = event.key === 'ArrowDown' ? 1 : -1;
      const nextIndex = (currentIndex + step + items.length) % items.length;
      items[nextIndex]?.focus();
    }
  };

  return (
    <li className="shortcut-item" data-menu-open={menuOpen}>
      <a className="shortcut" href={shortcut.url} title={shortcut.title}>
        <span className="shortcut__icon">
          <Favicon shortcut={shortcut} size={30} />
        </span>
        <span className="shortcut__title">{shortcut.title}</span>
      </a>
      {!readOnly && (
        <button
          ref={moreRef}
          type="button"
          className="shortcut__more"
          aria-label={`${shortcut.title} 的选项`}
          aria-haspopup="menu"
          aria-expanded={menuOpen}
          onClick={(event) => {
            event.preventDefault();
            event.stopPropagation();
            onToggleMenu();
          }}
        >
          <MoreIcon size={18} />
        </button>
      )}
      {menuOpen && !readOnly && (
        <div
          ref={menuRef}
          className="shortcut-menu"
          role="menu"
          aria-label={`${shortcut.title} 选项`}
          onKeyDown={handleMenuKeyDown}
        >
          <button
            type="button"
            role="menuitem"
            className="shortcut-menu__item"
            onClick={() => {
              onCloseMenu();
              onEdit();
            }}
          >
            修改快捷方式
          </button>
          <button
            type="button"
            role="menuitem"
            className="shortcut-menu__item shortcut-menu__item--danger"
            onClick={() => {
              onCloseMenu();
              onRemove();
            }}
          >
            移除
          </button>
        </div>
      )}
    </li>
  );
}

export function ShortcutGrid({
  shortcuts,
  canAdd,
  readOnly = false,
  onAdd,
  onEdit,
  onRemove,
}: ShortcutGridProps) {
  const [menuForId, setMenuForId] = useState<string | null>(null);

  useEffect(() => {
    if (!menuForId) {
      return;
    }
    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target;
      if (target instanceof Element && target.closest('.shortcut-menu, .shortcut__more')) {
        return;
      }
      setMenuForId(null);
    };
    document.addEventListener('pointerdown', handlePointerDown, true);
    return () => document.removeEventListener('pointerdown', handlePointerDown, true);
  }, [menuForId]);

  useEffect(() => {
    if (menuForId && !shortcuts.some((shortcut) => shortcut.id === menuForId)) {
      setMenuForId(null);
    }
  }, [menuForId, shortcuts]);

  return (
    <section className="shortcuts" aria-label="快捷方式">
      <ul className="shortcut-grid">
        {shortcuts.map((shortcut) => (
          <ShortcutTile
            key={shortcut.id}
            shortcut={shortcut}
            readOnly={readOnly}
            menuOpen={menuForId === shortcut.id}
            onToggleMenu={() =>
              setMenuForId((current) => (current === shortcut.id ? null : shortcut.id))
            }
            onCloseMenu={() => setMenuForId(null)}
            onEdit={() => onEdit(shortcut)}
            onRemove={() => onRemove(shortcut.id)}
          />
        ))}
        {canAdd && !readOnly && (
          <li className="shortcut-item shortcut-item--add">
            <button
              type="button"
              className="shortcut shortcut--add"
              onClick={onAdd}
              aria-label="添加快捷方式"
              title="添加快捷方式"
            >
              <span className="shortcut__icon shortcut__icon--add">
                <PlusIcon size={24} />
              </span>
              <span className="shortcut__title">添加快捷方式</span>
            </button>
          </li>
        )}
      </ul>
    </section>
  );
}
