import { ArrowLeft, Mail } from 'lucide-react';
import { GoogleLogoMark } from './GooglePlaceholderModal';

interface AuthMethodPickerProps {
  onEmail: () => void;
  onGoogle: () => void;
  googlePending: boolean;
}

export function AuthMethodPicker({ onEmail, onGoogle, googlePending }: AuthMethodPickerProps) {
  const buttonClass = 'w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl border border-black/[0.12] dark:border-white/[0.14] bg-white dark:bg-[#101319] hover:bg-black/[0.03] dark:hover:bg-white/[0.05] px-4 py-2.5 text-sm font-medium text-[#0A0A0B] dark:text-[#F5F6F8] transition-colors cursor-pointer disabled:opacity-60';
  return (
    <div className="mt-6 space-y-3" aria-label="Sign-in options">
      <button type="button" onClick={onGoogle} disabled={googlePending} className={buttonClass}>
        <GoogleLogoMark className="h-4 w-4 shrink-0" />
        {googlePending ? 'Signing in...' : 'Continue with Google'}
      </button>
      <button type="button" onClick={onEmail} className={buttonClass}>
        <Mail className="h-4 w-4 shrink-0" aria-hidden="true" />
        Continue with email
      </button>
    </div>
  );
}

export function AuthMethodBack({ onBack }: { onBack: () => void }) {
  return <button type="button" onClick={onBack} className="mt-5 inline-flex items-center gap-1.5 text-sm font-medium text-[#1A56DB] dark:text-[#60A5FA]">
    <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Other sign-in options
  </button>;
}
