import { FormEvent, useState } from 'react';
import { AlertCircle, ArrowRight, X } from 'lucide-react';
import { UserProfile } from '../../types/ticket';
import { continueWithGooglePlaceholder, isValidEmail } from '../../services/authService';
import { useModalBehavior } from '../../hooks/useModalBehavior';

export function GoogleLogoMark({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.47a5.54 5.54 0 0 1-2.4 3.63v3.01h3.88c2.27-2.09 3.54-5.17 3.54-8.88Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.07 7.94-2.91l-3.88-3.01c-1.07.72-2.44 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.96H1.28v3.1A12 12 0 0 0 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.27A7.2 7.2 0 0 1 4.9 12c0-.79.14-1.56.38-2.27v-3.1H1.28A12 12 0 0 0 0 12c0 1.94.46 3.77 1.28 5.37l4-3.1Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.77c1.76 0 3.34.61 4.59 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.28 6.63l4 3.1c.95-2.85 3.6-4.96 6.72-4.96Z"
      />
    </svg>
  );
}

interface GooglePlaceholderModalProps {
  mode: 'signin' | 'signup';
  onClose: () => void;
  onSuccess: (profile: UserProfile) => void;
}

const SIMULATED_GOOGLE_USER = {
  name: 'Jordan Ellis',
  email: 'jordan.ellis@gmail.com',
};

export function GooglePlaceholderModal({
  mode,
  onClose,
  onSuccess,
}: GooglePlaceholderModalProps) {
  useModalBehavior(onClose);

  const [showCustomForm, setShowCustomForm] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSelectSimulatedProfile = async (profileName: string, profileEmail: string) => {
    setError(null);
    setIsSubmitting(true);
    try {
      const result = await continueWithGooglePlaceholder({
        name: profileName,
        email: profileEmail,
      });
      if (!result.ok || !result.profile) {
        setError(result.error ?? 'Could not continue with simulated Google profile.');
        return;
      }
      onSuccess(result.profile);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCustomSubmit = (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!name.trim()) {
      setError('Enter a name for the simulated Google account.');
      return;
    }
    if (!isValidEmail(email)) {
      setError('Enter a valid email address.');
      return;
    }

    void handleSelectSimulatedProfile(name, email);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4 animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="google-placeholder-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md rounded-3xl border border-black/[0.08] dark:border-white/[0.1] bg-white dark:bg-[#14171E] p-6 sm:p-7 animate-fade-slide-up">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-black/[0.08] dark:border-white/[0.1] bg-[#FAFAFA] dark:bg-[#101319]">
              <GoogleLogoMark className="h-5 w-5" />
            </div>
            <div>
              <h2
                id="google-placeholder-title"
                className="font-display text-lg font-bold tracking-tight text-[#0A0A0B] dark:text-[#F5F6F8]"
              >
                {mode === 'signin' ? 'Sign in with Google' : 'Sign up with Google'}
              </h2>
              <p className="text-xs text-[#646870] dark:text-[#9499A6]">
                Frontend prototype placeholder
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Google sign-in placeholder"
            className="min-h-[40px] min-w-[40px] -mt-1 -mr-1 flex items-center justify-center rounded-xl text-[#646870] hover:text-[#0A0A0B] dark:text-[#9499A6] dark:hover:text-[#F5F6F8] cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-4 rounded-xl border border-black/[0.07] dark:border-white/[0.08] bg-[#FAFAFA] dark:bg-[#101319] px-3.5 py-3 text-xs leading-relaxed text-[#646870] dark:text-[#9499A6]">
          <span className="font-semibold text-[#0A0A0B] dark:text-[#F5F6F8]">
            Simulated Google login:
          </span>{' '}
          No backend OAuth or external Google authentication is connected. Choosing an account
          creates or opens a local browser prototype session only.
        </div>

        {error && (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2 rounded-xl border border-red-200 dark:border-red-500/30 bg-red-50 dark:bg-red-500/10 px-3 py-2.5 text-xs text-red-700 dark:text-red-300"
          >
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        <div className="mt-5 space-y-3">
          {/* Quick Simulated Google Account */}
          <button
            type="button"
            disabled={isSubmitting}
            onClick={() =>
              void handleSelectSimulatedProfile(
                SIMULATED_GOOGLE_USER.name,
                SIMULATED_GOOGLE_USER.email
              )
            }
            className="w-full min-h-[56px] flex items-center justify-between gap-3 rounded-2xl border border-black/[0.1] dark:border-white/[0.12] bg-white dark:bg-[#101319] hover:border-[#1A56DB] dark:hover:border-[#3B82F6] disabled:opacity-60 px-4 py-3 text-left transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#1A56DB]/10 dark:bg-[#3B82F6]/15 text-xs font-bold text-[#1A56DB] dark:text-[#60A5FA] shrink-0">
                JE
              </div>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[#0A0A0B] dark:text-[#F5F6F8] truncate">
                  {SIMULATED_GOOGLE_USER.name}
                </p>
                <p className="text-xs text-[#646870] dark:text-[#9499A6] truncate">
                  {SIMULATED_GOOGLE_USER.email}
                </p>
              </div>
            </div>
            <ArrowRight
              className="h-4 w-4 text-[#646870] dark:text-[#9499A6] shrink-0"
              aria-hidden="true"
            />
          </button>

          {!showCustomForm ? (
            <button
              type="button"
              disabled={isSubmitting}
              onClick={() => setShowCustomForm(true)}
              className="w-full min-h-[44px] rounded-xl border border-dashed border-black/[0.12] dark:border-white/[0.14] px-4 py-2 text-xs font-medium text-[#646870] dark:text-[#9499A6] hover:text-[#0A0A0B] dark:hover:text-[#F5F6F8] disabled:opacity-60 transition-colors cursor-pointer"
            >
              Use another simulated Google email
            </button>
          ) : (
            <form
              onSubmit={handleCustomSubmit}
              noValidate
              className="rounded-2xl border border-black/[0.08] dark:border-white/[0.1] bg-[#FAFAFA] dark:bg-[#101319] p-4 space-y-3 animate-fade-in"
            >
              <div>
                <label
                  htmlFor="google-sim-name"
                  className="block text-xs font-medium text-[#646870] dark:text-[#9499A6] mb-1"
                >
                  Display name
                </label>
                <input
                  id="google-sim-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Alex Rivera"
                  className="w-full min-h-[44px] rounded-xl border border-black/[0.1] dark:border-white/[0.12] bg-white dark:bg-[#14171E] px-3 py-2 text-sm text-[#0A0A0B] dark:text-[#F5F6F8] focus:border-[#1A56DB] dark:focus:border-[#3B82F6] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="google-sim-email"
                  className="block text-xs font-medium text-[#646870] dark:text-[#9499A6] mb-1"
                >
                  Simulated Gmail address
                </label>
                <input
                  id="google-sim-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="alex.rivera@gmail.com"
                  className="w-full min-h-[44px] rounded-xl border border-black/[0.1] dark:border-white/[0.12] bg-white dark:bg-[#14171E] px-3 py-2 text-sm text-[#0A0A0B] dark:text-[#F5F6F8] focus:border-[#1A56DB] dark:focus:border-[#3B82F6] focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setShowCustomForm(false);
                    setError(null);
                  }}
                  className="min-h-[40px] rounded-xl px-3 py-1.5 text-xs font-medium text-[#646870] dark:text-[#9499A6] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="min-h-[40px] rounded-xl bg-[#1A56DB] hover:bg-[#1E40AF] dark:bg-[#2563EB] dark:hover:bg-[#3B82F6] disabled:opacity-60 px-4 py-1.5 text-xs font-semibold text-white transition-colors cursor-pointer"
                >
                  {isSubmitting ? 'Signing in...' : 'Continue'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
