import { CheckCircle2, AlertCircle, X, Info } from 'lucide-react';

export interface ToastMessage {
  id: string;
  text: string;
  tone?: 'success' | 'error' | 'info';
}

interface ToastProps {
  toast: ToastMessage | null;
  onClose: () => void;
}

export function Toast({ toast, onClose }: ToastProps) {
  if (!toast) return null;

  const toneClasses =
    toast.tone === 'error'
      ? 'bg-missing-bg text-on-missing-bg border-missing/30'
      : toast.tone === 'info'
        ? 'bg-information-bg text-on-information-bg border-information/30'
        : 'bg-confirmed-bg text-on-confirmed-bg border-confirmed/30';

  const Icon = toast.tone === 'error' ? AlertCircle : toast.tone === 'info' ? Info : CheckCircle2;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-5 right-5 z-50 no-print br-toast-in"
    >
      <div className={`flex items-center gap-2.5 px-4 py-3 rounded-xl border shadow-lg text-sm font-medium ${toneClasses}`}>
        <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
        <span className="max-w-xs sm:max-w-md">{toast.text}</span>
        <button
          type="button"
          onClick={onClose}
          aria-label="Dismiss notification"
          className="ml-1 p-1 rounded-md opacity-75 hover:opacity-100 transition-opacity cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
