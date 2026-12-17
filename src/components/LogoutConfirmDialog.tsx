import { LogOut, X } from 'lucide-react';
import { useModalBehavior } from '../hooks/useModalBehavior';

interface LogoutConfirmDialogProps {
  profileName: string;
  onCancel: () => void;
  onConfirm: () => void;
}

export function LogoutConfirmDialog({
  profileName,
  onCancel,
  onConfirm,
}: LogoutConfirmDialogProps) {
  useModalBehavior(onCancel);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4 animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="logout-dialog-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onCancel();
      }}
    >
      <div className="w-full max-w-md rounded-3xl border border-black/[0.08] dark:border-white/[0.1] bg-white dark:bg-[#14171E] p-6 sm:p-7 animate-fade-slide-up">
        <div className="flex items-start justify-between gap-4">
          <h2
            id="logout-dialog-title"
            className="font-display text-xl font-bold tracking-tight text-[#0A0A0B] dark:text-[#F5F6F8]"
          >
            Log out of tocket?
          </h2>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close dialog"
            className="min-h-[40px] min-w-[40px] -mt-1 -mr-1 flex items-center justify-center rounded-xl text-[#646870] hover:text-[#0A0A0B] dark:text-[#9499A6] dark:hover:text-[#F5F6F8] cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <p className="mt-2.5 text-sm leading-relaxed text-[#646870] dark:text-[#9499A6]">
          You will be signed out of{' '}
          <strong className="font-medium text-[#0A0A0B] dark:text-[#F5F6F8]">
            {profileName}
          </strong>{' '}
          on this browser. Your local account and saved tickets will remain stored in{' '}
          <code className="font-mono text-xs">localStorage</code> until you sign back in.
        </p>

        <div className="mt-6 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            className="min-h-[44px] rounded-xl border border-black/[0.1] dark:border-white/[0.12] px-4 py-2 text-sm font-medium text-[#0A0A0B] dark:text-[#F5F6F8] hover:bg-black/[0.03] dark:hover:bg-white/[0.05] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-[#0A0A0B] hover:bg-[#1E2026] dark:bg-[#F5F6F8] dark:hover:bg-white px-5 py-2 text-sm font-semibold text-white dark:text-[#0A0A0B] transition-colors cursor-pointer"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            <span>Log out</span>
          </button>
        </div>
      </div>
    </div>
  );
}
