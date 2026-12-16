import { useRef, useState, type FormEvent } from 'react';
import { getShortcutDraftErrors, validateShortcutDraft, type ShortcutDraft } from '../shared/validation';
import type { Shortcut } from '../shared/types';
import { CloseIcon } from './icons';
import { Modal } from './Modal';

interface ShortcutDialogProps {
  mode: 'add' | 'edit';
  initial?: Shortcut;
  onSubmit: (draft: ShortcutDraft) => void;
  onClose: () => void;
}

export function ShortcutDialog({ mode, initial, onSubmit, onClose }: ShortcutDialogProps) {
  const [title, setTitle] = useState(initial?.title ?? '');
  const [url, setUrl] = useState(initial?.url ?? '');
  const [errors, setErrors] = useState<{ title?: string; url?: string }>({});
  const titleRef = useRef<HTMLInputElement>(null);
  const urlRef = useRef<HTMLInputElement>(null);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const draft: ShortcutDraft = { title, url };
    const nextErrors = getShortcutDraftErrors(draft);
    if (nextErrors.url || nextErrors.title) {
      setErrors(nextErrors);
      window.requestAnimationFrame(() => {
        if (nextErrors.url) {
          urlRef.current?.focus();
        } else {
          titleRef.current?.focus();
        }
      });
      return;
    }
    const validated = validateShortcutDraft(draft);
    if (!validated.ok) {
      setErrors({ title: validated.error });
      return;
    }
    onSubmit(validated.value);
  };

  const dialogTitleId = 'shortcut-dialog-title';

  return (
    <Modal onClose={onClose} labelledBy={dialogTitleId} variant="center">
      <form className="shortcut-dialog" onSubmit={handleSubmit} noValidate>
        <header className="dialog__header">
          <h2 id={dialogTitleId} className="dialog__title">
            {mode === 'add' ? '添加快捷方式' : '修改快捷方式'}
          </h2>
          <button type="button" className="icon-button" aria-label="关闭" onClick={onClose}>
            <CloseIcon size={20} />
          </button>
        </header>

        <div className="dialog__body">
          <div className="field">
            <label className="field__label" htmlFor="shortcut-title-input">
              名称
            </label>
            <input
              ref={titleRef}
              id="shortcut-title-input"
              className="field__input"
              type="text"
              value={title}
              onChange={(event) => {
                setTitle(event.target.value);
                if (errors.title) {
                  setErrors((previous) => ({ ...previous, title: undefined }));
                }
              }}
              placeholder="留空则使用网站域名"
              aria-invalid={Boolean(errors.title)}
              aria-describedby={errors.title ? 'shortcut-title-error' : undefined}
              autoComplete="off"
              data-autofocus
            />
            {errors.title && (
              <p id="shortcut-title-error" className="field__error" role="alert">
                {errors.title}
              </p>
            )}
          </div>

          <div className="field">
            <label className="field__label" htmlFor="shortcut-url-input">
              网址
            </label>
            <input
              ref={urlRef}
              id="shortcut-url-input"
              className="field__input"
              type="text"
              value={url}
              onChange={(event) => {
                setUrl(event.target.value);
                if (errors.url) {
                  setErrors((previous) => ({ ...previous, url: undefined }));
                }
              }}
              placeholder="例如：github.com"
              aria-invalid={Boolean(errors.url)}
              aria-describedby={errors.url ? 'shortcut-url-error' : undefined}
              autoComplete="off"
              autoCapitalize="off"
              spellCheck={false}
            />
            {errors.url ? (
              <p id="shortcut-url-error" className="field__error" role="alert">
                {errors.url}
              </p>
            ) : (
              <p className="field__hint">没有写 https:// 时自动补全。</p>
            )}
          </div>
        </div>

        <footer className="dialog__footer">
          <button type="button" className="btn btn--text" onClick={onClose}>
            取消
          </button>
          <button type="submit" className="btn btn--primary">
            {mode === 'add' ? '添加' : '保存'}
          </button>
        </footer>
      </form>
    </Modal>
  );
}
