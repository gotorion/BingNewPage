export interface ToastState {
  id: number;
  message: string;
  tone: 'info' | 'error';
}

interface ToastProps {
  toast: ToastState | null;
}

/** 屏幕底部居中的轻量提示，使用 aria-live 让屏幕阅读器也能读到。 */
export function Toast({ toast }: ToastProps) {
  return (
    <div className="toast-region" aria-live="polite" aria-atomic="true">
      {toast && (
        <div key={toast.id} className={`toast toast--${toast.tone}`} role={toast.tone === 'error' ? 'alert' : 'status'}>
          {toast.message}
        </div>
      )}
    </div>
  );
}
