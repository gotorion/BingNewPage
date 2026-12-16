import { CloseIcon } from './icons';
import { Modal } from './Modal';

interface ConfirmDialogProps {
  title: string;
  message: string;
  confirmLabel: string;
  danger?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}

export function ConfirmDialog({
  title,
  message,
  confirmLabel,
  danger = false,
  onConfirm,
  onClose,
}: ConfirmDialogProps) {
  return (
    <Modal onClose={onClose} labelledBy="confirm-dialog-title" describedBy="confirm-dialog-message">
      <div className="confirm-dialog">
        <header className="dialog__header">
          <h2 id="confirm-dialog-title" className="dialog__title">
            {title}
          </h2>
          <button type="button" className="icon-button" aria-label="关闭" onClick={onClose}>
            <CloseIcon size={20} />
          </button>
        </header>
        <div className="dialog__body">
          <p id="confirm-dialog-message" className="confirm-dialog__message">
            {message}
          </p>
        </div>
        <footer className="dialog__footer">
          <button type="button" className="btn btn--text" onClick={onClose} data-autofocus>
            取消
          </button>
          <button
            type="button"
            className={danger ? 'btn btn--danger' : 'btn btn--primary'}
            onClick={onConfirm}
          >
            {confirmLabel}
          </button>
        </footer>
      </div>
    </Modal>
  );
}
