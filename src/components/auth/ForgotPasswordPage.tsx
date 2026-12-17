import { FormEvent, useMemo, useState } from 'react';
import { AlertCircle, ArrowLeft, CheckCircle2, Eye, EyeOff } from 'lucide-react';
import {
  evaluatePasswordStrength,
  isValidEmail,
  MIN_PASSWORD_LENGTH,
  simulateLocalPasswordReset,
} from '../../services/authService';
import { AuthLayout } from './AuthLayout';

interface ForgotPasswordPageProps {
  onNavigateHome: () => void;
  onNavigateSignIn: (prefillEmail?: string) => void;
  onNavigateSignUp: () => void;
}

export function ForgotPasswordPage({
  onNavigateHome,
  onNavigateSignIn,
  onNavigateSignUp,
}: ForgotPasswordPageProps) {
  const [step, setStep] = useState<'email' | 'reset' | 'done'>('email');
  const [email, setEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const strength = useMemo(() => evaluatePasswordStrength(newPassword), [newPassword]);

  const strengthBarColor =
    strength.score >= 4
      ? 'bg-emerald-600 dark:bg-emerald-400'
      : strength.score === 3
        ? 'bg-[#1A56DB] dark:bg-[#3B82F6]'
        : strength.score === 2
          ? 'bg-amber-500'
          : 'bg-red-500';

  const handleLookupEmail = (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!email.trim()) {
      setError('Enter your email address.');
      return;
    }
    if (!isValidEmail(email)) {
      setError('Enter a valid email address.');
      return;
    }

    setStep('reset');
  };

  const handleResetSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (newPassword.length < MIN_PASSWORD_LENGTH) {
      setError(`New password must be at least ${MIN_PASSWORD_LENGTH} characters long.`);
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await simulateLocalPasswordReset(email, newPassword);
      if (!result.ok) {
        setError(result.error ?? 'Could not update local password.');
        return;
      }
      setStep('done');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthLayout onNavigateHome={onNavigateHome}>
      <div className="rounded-3xl border border-black/[0.08] dark:border-white/[0.1] bg-white dark:bg-[#14171E] p-6 sm:p-8 animate-fade-slide-up">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#0A0A0B] dark:text-[#F5F6F8]">
            Forgot your password?
          </h1>
          <p className="mt-1.5 text-sm text-[#646870] dark:text-[#9499A6]">
            Enter your email address to continue.
          </p>
        </div>

        {/* Honest local simulation banner */}
        <div className="mt-5 rounded-xl border border-black/[0.07] dark:border-white/[0.09] bg-[#FAFAFA] dark:bg-[#101319] px-3.5 py-3 text-xs leading-relaxed text-[#646870] dark:text-[#9499A6]">
          <span className="font-semibold text-[#0A0A0B] dark:text-[#F5F6F8]">
            Simulated local reset:
          </span>{' '}
          No reset email is sent. In this frontend-only prototype, you can verify a matching local
          account email and set a new password directly in this browser.
        </div>

        {error && (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2.5 rounded-xl border border-red-200 dark:border-red-500/30 bg-red-50 dark:bg-red-500/10 px-3.5 py-3 text-xs leading-relaxed text-red-700 dark:text-red-300"
          >
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        {step === 'email' && (
          <form onSubmit={handleLookupEmail} noValidate className="mt-5 space-y-4">
            <div>
              <label
                htmlFor="forgot-email"
                className="block text-xs font-medium text-[#646870] dark:text-[#9499A6] mb-1.5"
              >
                Email address
              </label>
              <input
                id="forgot-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full min-h-[44px] rounded-xl border border-black/[0.1] dark:border-white/[0.12] bg-white dark:bg-[#101319] px-3.5 py-2.5 text-sm text-[#0A0A0B] dark:text-[#F5F6F8] placeholder:text-[#646870]/65 dark:placeholder:text-[#9499A6]/60 focus:border-[#1A56DB] dark:focus:border-[#3B82F6] focus:outline-none"
              />
            </div>

            <button
              type="submit"
              className="w-full min-h-[48px] inline-flex items-center justify-center rounded-xl bg-[#1A56DB] hover:bg-[#1E40AF] dark:bg-[#2563EB] dark:hover:bg-[#3B82F6] px-5 py-2.5 text-sm font-semibold text-white transition-colors cursor-pointer"
            >
              Continue
            </button>

            <div className="pt-1 flex items-center justify-between text-xs text-[#646870] dark:text-[#9499A6]">
              <a
                href="/signin"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigateSignIn();
                }}
                className="inline-flex min-h-[40px] items-center gap-1.5 font-medium hover:text-[#0A0A0B] dark:hover:text-[#F5F6F8]"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Back to sign in</span>
              </a>

              <a
                href="/signup"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigateSignUp();
                }}
                className="inline-flex min-h-[40px] items-center font-medium text-[#1A56DB] dark:text-[#60A5FA] hover:underline"
              >
                Create account
              </a>
            </div>
          </form>
        )}

        {step === 'reset' && (
          <form onSubmit={handleResetSubmit} noValidate className="mt-5 space-y-4">
            <div className="rounded-xl border border-black/[0.06] dark:border-white/[0.07] bg-[#FAFAFA] dark:bg-[#101319] px-3.5 py-2.5 text-xs text-[#646870] dark:text-[#9499A6]">
              Local account matched:{' '}
              <span className="font-semibold text-[#0A0A0B] dark:text-[#F5F6F8]">
                {email.trim().toLowerCase()}
              </span>
            </div>

            <div>
              <label
                htmlFor="reset-new-password"
                className="block text-xs font-medium text-[#646870] dark:text-[#9499A6] mb-1.5"
              >
                New password
              </label>
              <div className="relative">
                <input
                  id="reset-new-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  required
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder={`At least ${MIN_PASSWORD_LENGTH} characters`}
                  className="w-full min-h-[44px] rounded-xl border border-black/[0.1] dark:border-white/[0.12] bg-white dark:bg-[#101319] pl-3.5 pr-12 py-2.5 text-sm text-[#0A0A0B] dark:text-[#F5F6F8] focus:border-[#1A56DB] dark:focus:border-[#3B82F6] focus:outline-none"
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

              {newPassword.length > 0 && (
                <div className="mt-2 space-y-1.5">
                  <div className="grid grid-cols-4 gap-1.5">
                    {[1, 2, 3, 4].map((segment) => (
                      <div
                        key={segment}
                        className={`h-1 rounded-full transition-colors ${
                          strength.score >= segment
                            ? strengthBarColor
                            : 'bg-black/[0.08] dark:bg-white/[0.1]'
                        }`}
                      />
                    ))}
                  </div>
                  <p className="text-[11px] text-[#646870] dark:text-[#9499A6]">
                    Password strength: {strength.label}
                  </p>
                </div>
              )}
            </div>

            <div>
              <label
                htmlFor="reset-confirm-password"
                className="block text-xs font-medium text-[#646870] dark:text-[#9499A6] mb-1.5"
              >
                Confirm new password
              </label>
              <input
                id="reset-confirm-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter new password"
                className="w-full min-h-[44px] rounded-xl border border-black/[0.1] dark:border-white/[0.12] bg-white dark:bg-[#101319] px-3.5 py-2.5 text-sm text-[#0A0A0B] dark:text-[#F5F6F8] focus:border-[#1A56DB] dark:focus:border-[#3B82F6] focus:outline-none"
              />
            </div>

            <div className="flex items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => {
                  setStep('email');
                  setError(null);
                  setNewPassword('');
                  setConfirmPassword('');
                }}
                className="min-h-[48px] rounded-xl border border-black/[0.1] dark:border-white/[0.12] px-4 py-2.5 text-sm font-medium text-[#646870] dark:text-[#9499A6] hover:text-[#0A0A0B] dark:hover:text-[#F5F6F8] cursor-pointer"
              >
                Back
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="flex-1 min-h-[48px] inline-flex items-center justify-center rounded-xl bg-[#1A56DB] hover:bg-[#1E40AF] dark:bg-[#2563EB] dark:hover:bg-[#3B82F6] disabled:opacity-60 px-5 py-2.5 text-sm font-semibold text-white transition-colors cursor-pointer"
              >
                {isSubmitting ? 'Updating password...' : 'Update local password'}
              </button>
            </div>
          </form>
        )}

        {step === 'done' && (
          <div className="mt-6 space-y-5 animate-fade-in">
            <div className="flex items-start gap-3 rounded-2xl border border-emerald-200 dark:border-emerald-500/30 bg-emerald-50 dark:bg-emerald-500/10 p-4 text-sm text-emerald-800 dark:text-emerald-200">
              <CheckCircle2 className="h-5 w-5 shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <p className="font-semibold">Local password updated</p>
                <p className="mt-1 text-xs opacity-90">
                  Your simulated prototype password for {email.trim().toLowerCase()} has been updated
                  in this browser.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onNavigateSignIn(email.trim().toLowerCase())}
              className="w-full min-h-[48px] inline-flex items-center justify-center rounded-xl bg-[#1A56DB] hover:bg-[#1E40AF] dark:bg-[#2563EB] dark:hover:bg-[#3B82F6] px-5 py-2.5 text-sm font-semibold text-white transition-colors cursor-pointer"
            >
              Sign in with new password
            </button>
          </div>
        )}
      </div>
    </AuthLayout>
  );
}
