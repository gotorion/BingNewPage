import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent as ReactKeyboardEvent,
} from 'react';
import { resolveSearchInput } from '../features/search/search';
import { CloseIcon, SearchIcon } from './icons';

interface SearchBoxProps {
  openInNewTab: boolean;
  /** 面板或弹窗打开时暂时关闭全局快捷键。 */
  shortcutsEnabled?: boolean;
}

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {
    return false;
  }
  return (
    target.tagName === 'INPUT' ||
    target.tagName === 'TEXTAREA' ||
    target.tagName === 'SELECT' ||
    target.isContentEditable
  );
}

export function SearchBox({ openInNewTab, shortcutsEnabled = true }: SearchBoxProps) {
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const composingRef = useRef(false);

  // 新标签页打开后自动聚焦搜索框，可以立刻打字。
  useEffect(() => {
    inputRef.current?.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    if (!shortcutsEnabled) {
      return;
    }
    const handleGlobalKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented) {
        return;
      }
      const key = event.key.toLowerCase();
      const modifierShortcut = (event.ctrlKey || event.metaKey) && !event.altKey && key === 'k';
      const slashShortcut =
        event.key === '/' && !event.ctrlKey && !event.metaKey && !event.altKey;

      if (modifierShortcut) {
        event.preventDefault();
        inputRef.current?.focus({ preventScroll: true });
        inputRef.current?.select();
      } else if (slashShortcut && !isEditableTarget(event.target)) {
        event.preventDefault();
        inputRef.current?.focus({ preventScroll: true });
        inputRef.current?.select();
      }
    };
    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, [shortcutsEnabled]);

  const navigate = (url: string) => {
    if (openInNewTab) {
      window.open(url, '_blank', 'noopener,noreferrer');
    } else {
      window.location.assign(url);
    }
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (composingRef.current) {
      return;
    }
    const trimmed = query.trim();
    if (!trimmed) {
      return;
    }
    navigate(resolveSearchInput(trimmed).url);
  };

  const handleKeyDown = (event: ReactKeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Escape' && query) {
      event.preventDefault();
      event.stopPropagation();
      setQuery('');
      return;
    }
    if (
      event.key === 'Enter' &&
      (composingRef.current || event.nativeEvent.isComposing || event.keyCode === 229)
    ) {
      event.preventDefault();
    }
  };

  const handleClear = () => {
    setQuery('');
    inputRef.current?.focus({ preventScroll: true });
  };

  return (
    <form
      className="search"
      role="search"
      aria-label="Bing 搜索"
      onSubmit={handleSubmit}
    >
      <span className="search__icon" aria-hidden="true">
        <SearchIcon size={20} />
      </span>
      <input
        ref={inputRef}
        className="search__input"
        type="text"
        name="q"
        aria-label="在 Bing 上搜索或输入网址"
        placeholder="在 Bing 上搜索，或输入网址…"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        onKeyDown={handleKeyDown}
        onCompositionStart={() => {
          composingRef.current = true;
        }}
        onCompositionEnd={() => {
          composingRef.current = false;
        }}
        autoComplete="off"
        autoCapitalize="off"
        autoCorrect="off"
        spellCheck={false}
        enterKeyHint="search"
      />
      {query && (
        <button
          type="button"
          className="search__clear"
          aria-label="清空搜索内容"
          title="清空"
          onClick={handleClear}
          onMouseDown={(event) => event.preventDefault()}
        >
          <CloseIcon size={18} />
        </button>
      )}
    </form>
  );
}
