import React, { useEffect } from 'react';
import { AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';
import { ToastMessage } from '../types/story';

interface ToastProps {
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}

export const Toast: React.FC<ToastProps> = ({ toasts, onDismiss }) => {
  return (
    <div className="fixed top-5 right-5 z-50 flex flex-col gap-2.5 max-w-md w-full pointer-events-none px-4">
      {toasts.map((toast) => (
        <ToastItem key={toast.id} toast={toast} onDismiss={onDismiss} />
      ))}
    </div>
  );
};

const ToastItem: React.FC<{ toast: ToastMessage; onDismiss: (id: string) => void }> = ({
  toast,
  onDismiss
}) => {
  useEffect(() => {
    const timer = setTimeout(() => {
      onDismiss(toast.id);
    }, 5000);
    return () => clearTimeout(timer);
  }, [toast.id, onDismiss]);

  // YÊU CẦU ĐẶC BIỆT: Tất cả lỗi hoặc cảnh báo đều dùng nền màu vàng (amber/yellow), tuyệt đối KHÔNG dùng màu đỏ.
  const isErrorOrWarning = toast.type === 'error' || toast.type === 'warning';

  return (
    <div
      role="alert"
      className={`pointer-events-auto flex items-start gap-3 p-3.5 rounded-xl border shadow-lg transition-all duration-300 transform translate-y-0 ${
        isErrorOrWarning
          ? 'bg-amber-50 border-amber-300 text-amber-950 shadow-amber-200/40'
          : toast.type === 'success'
          ? 'bg-accent-50 border-accent-300 text-accent-950 shadow-accent-200/30'
          : 'bg-stone-50 border-stone-200 text-stone-800 shadow-stone-200/30'
      }`}
    >
      <div className="mt-0.5 shrink-0">
        {isErrorOrWarning ? (
          <AlertTriangle className="w-5 h-5 text-amber-600" />
        ) : toast.type === 'success' ? (
          <CheckCircle2 className="w-5 h-5 text-accent-600" />
        ) : (
          <Info className="w-5 h-5 text-accent-500" />
        )}
      </div>

      <div className="flex-1 text-sm">
        <p className="font-semibold leading-snug">{toast.message}</p>
        {toast.detail && (
          <p className="mt-1 text-xs opacity-90 leading-relaxed">{toast.detail}</p>
        )}
      </div>

      <button
        onClick={() => onDismiss(toast.id)}
        className="shrink-0 p-1 rounded-md text-stone-400 hover:text-stone-700 hover:bg-black/5 transition-colors"
        aria-label="Đóng thông báo"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
};
