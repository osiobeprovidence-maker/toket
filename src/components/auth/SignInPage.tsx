import { FormEvent, useState } from 'react';
import { AlertCircle, ArrowRight, Eye, EyeOff, Ticket } from 'lucide-react';
import { UserProfile } from '../../types/ticket';
import {
  getDemoAccountSummary,
  isValidEmail,
  signInDemoAccount,
  signInWithEmail,
} from '../../services/authService';
import { AuthLayout } from './AuthLayout';
import { GoogleLogoMark, GooglePlaceholderModal } from './GooglePlaceholderModal';

interface SignInPageProps {
  activeProfile: UserProfile | null;
  initialEmail?: string;
  onSuccess: (profile: UserProfile) => void;
  onNavigateHome: () => void;
  onNavigateSignUp: () => void;
  onNavigateForgotPassword: () => void;
  onOpenWallet: () => void;
}

export function SignInPage({
  activeProfile,
  initialEmail = '',
  onSuccess,
  onNavigateHome,
  onNavigateSignUp,
  onNavigateForgotPassword,
  onOpenWallet,
}: SignInPageProps) {
  const [email, setEmail] = useState(initialEmail);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isGoogleModalOpen, setIsGoogleModalOpen] = useState(false);

  const demoSummary = getDemoAccountSummary();

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    const nextFieldErrors: { email?: string; password?: string } = {};
    if (!email.trim()) {
      nextFieldErrors.email = 'Enter your email address.';
    } else if (!isValidEmail(email)) {
      nextFieldErrors.email = 'Enter a valid email address.';
    }

    if (!password) {
      nextFieldErrors.password = 'Enter your password.';
    }

    setFieldErrors(nextFieldErrors);
    if (Object.keys(nextFieldErrors).length > 0) return;

    setIsSubmitting(true);
    try {
      const result = await signInWithEmail({ email, password });
      if (!result.ok || !result.profile) {
        setError(result.error ?? 'Could not sign in with those credentials.');
        return;
      }
      onSuccess(result.profile);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDemoSignIn = async () => {
    setError(null);
    setIsSubmitting(true);
    try {
      const result = await signInDemoAccount();
      if (result.ok && result.profile) {
        onSuccess(result.profile);
      } else if (result.error) {
        setError(result.error);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthLayout onNavigateHome={onNavigateHome}>
      <div className="rounded-3xl border border-black/[0.08] dark:border-white/[0.1] bg-white dark:bg-[#14171E] p-6 sm:p-8 animate-fade-slide-up">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#0A0A0B] dark:text-[#F5F6F8]">
            Welcome back.
          </h1>
          <p className="mt-1.5 text-sm text-[#646870] dark:text-[#9499A6]">
            Your tickets are right where you left them.
          </p>
        </div>

        {activeProfile && (
          <div className="mt-5 flex items-center justify-between gap-3 rounded-2xl border border-[#1A56DB]/20 dark:border-[#3B82F6]/25 bg-[#1A56DB]/[0.05] dark:bg-[#3B82F6]/10 px-4 py-3">
            <div className="min-w-0">
              <p className="text-xs font-medium text-[#0A0A0B] dark:text-[#F5F6F8] truncate">
                Currently signed in as {activeProfile.name}
              </p>
              <p className="text-[11px] text-[#646870] dark:text-[#9499A6] truncate">
                {activeProfile.email}
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenWallet}
              className="min-h-[36px] inline-flex items-center gap-1 rounded-lg bg-[#1A56DB] dark:bg-[#2563EB] px-3 py-1.5 text-xs font-semibold text-white whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>Open wallet</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="mt-5 flex items-start gap-2.5 rounded-xl border border-red-200 dark:border-red-500/30 bg-red-50 dark:bg-red-500/10 px-3.5 py-3 text-xs leading-relaxed text-red-700 dark:text-red-300"
          >
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        {/* Frontend-only Google Sign-In Placeholder */}
        <div className="mt-6">
          <button
            type="button"
            onClick={() => setIsGoogleModalOpen(true)}
            className="w-full min-h-[48px] inline-flex items-center justify-center gap-2.5 rounded-xl border border-black/[0.12] dark:border-white/[0.14] bg-white dark:bg-[#101319] hover:bg-black/[0.03] dark:hover:bg-white/[0.05] px-4 py-2.5 text-sm font-medium text-[#0A0A0B] dark:text-[#F5F6F8] transition-colors cursor-pointer"
          >
            <GoogleLogoMark className="h-4 w-4 shrink-0" />
            <span>Continue with Google</span>
            <span className="text-[11px] font-normal text-[#646870] dark:text-[#9499A6]">
              (Placeholder)
            </span>
          </button>

          <div className="relative my-5 flex items-center">
            <div className="flex-1 border-t border-black/[0.07] dark:border-white/[0.08]" />
            <span className="px-3 text-xs text-[#646870] dark:text-[#9499A6]">or</span>
            <div className="flex-1 border-t border-black/[0.07] dark:border-white/[0.08]" />
          </div>
        </div>

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div>
            <label
              htmlFor="signin-email"
              className="block text-xs font-medium text-[#646870] dark:text-[#9499A6] mb-1.5"
            >
              Email address
            </label>
            <input
              id="signin-email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (fieldErrors.email) setFieldErrors((prev) => ({ ...prev, email: undefined }));
              }}
              placeholder="you@example.com"
              className="w-full min-h-[44px] rounded-xl border border-black/[0.1] dark:border-white/[0.12] bg-white dark:bg-[#101319] px-3.5 py-2.5 text-sm text-[#0A0A0B] dark:text-[#F5F6F8] placeholder:text-[#646870]/65 dark:placeholder:text-[#9499A6]/60 focus:border-[#1A56DB] dark:focus:border-[#3B82F6] focus:outline-none"
            />
            {fieldErrors.email && (
              <p className="mt-1.5 text-xs text-red-600 dark:text-red-400">{fieldErrors.email}</p>
            )}
          </div>

          <div>
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <label
                htmlFor="signin-password"
                className="block text-xs font-medium text-[#646870] dark:text-[#9499A6]"
              >
                Password
              </label>
              <a
                href="/forgot-password"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigateForgotPassword();
                }}
                className="text-xs font-medium text-[#1A56DB] dark:text-[#60A5FA] hover:underline"
              >
                Forgot password?
              </a>
            </div>

            <div className="relative">
              <input
                id="signin-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (fieldErrors.password) {
                    setFieldErrors((prev) => ({ ...prev, password: undefined }));
                  }
                }}
                placeholder="Enter your password"
                className="w-full min-h-[44px] rounded-xl border border-black/[0.1] dark:border-white/[0.12] bg-white dark:bg-[#101319] pl-3.5 pr-12 py-2.5 text-sm text-[#0A0A0B] dark:text-[#F5F6F8] placeholder:text-[#646870]/65 dark:placeholder:text-[#9499A6]/60 focus:border-[#1A56DB] dark:focus:border-[#3B82F6] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-1 top-1/2 -translate-y-1/2 min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[#646870] hover:text-[#0A0A0B] dark:text-[#9499A6] dark:hover:text-[#F5F6F8] cursor-pointer"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Eye className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>
            {fieldErrors.password && (
              <p className="mt-1.5 text-xs text-red-600 dark:text-red-400">
                {fieldErrors.password}
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="mt-2 w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#1A56DB] hover:bg-[#1E40AF] dark:bg-[#2563EB] dark:hover:bg-[#3B82F6] disabled:opacity-60 px-5 py-2.5 text-sm font-semibold text-white transition-colors cursor-pointer"
          >
            <span>{isSubmitting ? 'Signing in...' : 'Sign in'}</span>
          </button>
        </form>

        {demoSummary.exists && (
          <div className="mt-6 pt-5 border-t border-black/[0.06] dark:border-white/[0.07]">
            <button
              type="button"
              onClick={handleDemoSignIn}
              className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl border border-black/[0.1] dark:border-white/[0.12] bg-[#FAFAFA] dark:bg-[#101319] hover:bg-black/[0.03] dark:hover:bg-white/[0.05] px-4 py-2 text-xs font-medium text-[#0A0A0B] dark:text-[#F5F6F8] transition-colors cursor-pointer"
            >
              <Ticket className="h-3.5 w-3.5 text-[#1A56DB] dark:text-[#60A5FA]" aria-hidden="true" />
              <span>Continue with sample wallet ({demoSummary.name})</span>
            </button>
          </div>
        )}

        <p className="mt-6 text-center text-sm text-[#646870] dark:text-[#9499A6]">
          Don&apos;t have an account?{' '}
          <a
            href="/signup"
            onClick={(e) => {
              e.preventDefault();
              onNavigateSignUp();
            }}
            className="font-semibold text-[#1A56DB] dark:text-[#60A5FA] hover:underline"
          >
            Create account
          </a>
        </p>
      </div>

      {isGoogleModalOpen && (
        <GooglePlaceholderModal
          mode="signin"
          onClose={() => setIsGoogleModalOpen(false)}
          onSuccess={(profile) => {
            setIsGoogleModalOpen(false);
            onSuccess(profile);
          }}
        />
      )}
    </AuthLayout>
  );
}
