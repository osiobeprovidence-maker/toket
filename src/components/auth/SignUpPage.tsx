import { FormEvent, useMemo, useState } from 'react';
import { AlertCircle, Eye, EyeOff } from 'lucide-react';
import { UserProfile } from '../../types/ticket';
import {
  evaluatePasswordStrength,
  isValidEmail,
  MIN_PASSWORD_LENGTH,
  registerAccount,
} from '../../services/authService';
import { AuthLayout } from './AuthLayout';
import { GoogleLogoMark, GooglePlaceholderModal } from './GooglePlaceholderModal';

interface SignUpPageProps {
  onSuccess: (profile: UserProfile) => void;
  onNavigateHome: () => void;
  onNavigateSignIn: () => void;
  onNavigateRoute: (path: '/privacy' | '/terms') => void;
}

interface SignUpFieldErrors {
  name?: string;
  email?: string;
  password?: string;
  confirmPassword?: string;
}

export function SignUpPage({
  onSuccess,
  onNavigateHome,
  onNavigateSignIn,
  onNavigateRoute,
}: SignUpPageProps) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<SignUpFieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isGoogleModalOpen, setIsGoogleModalOpen] = useState(false);

  const strength = useMemo(() => evaluatePasswordStrength(password), [password]);

  const strengthBarColor =
    strength.score >= 4
      ? 'bg-emerald-600 dark:bg-emerald-400'
      : strength.score === 3
        ? 'bg-[#1A56DB] dark:bg-[#3B82F6]'
        : strength.score === 2
          ? 'bg-amber-500'
          : 'bg-red-500';

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const errors: SignUpFieldErrors = {};
    if (!name.trim()) {
      errors.name = 'Enter your full name.';
    }
    if (!email.trim()) {
      errors.email = 'Enter your email address.';
    } else if (!isValidEmail(email)) {
      errors.email = 'Enter a valid email address.';
    }

    if (!password) {
      errors.password = 'Create a password.';
    } else if (password.length < MIN_PASSWORD_LENGTH) {
      errors.password = `Password must be at least ${MIN_PASSWORD_LENGTH} characters long.`;
    }

    if (!confirmPassword) {
      errors.confirmPassword = 'Confirm your password.';
    } else if (confirmPassword !== password) {
      errors.confirmPassword = 'Passwords do not match.';
    }

    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setIsSubmitting(true);
    try {
      const result = await registerAccount({ name, email, password });
      if (!result.ok || !result.profile) {
        setFormError(result.error ?? 'Could not create account.');
        return;
      }
      onSuccess(result.profile);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthLayout onNavigateHome={onNavigateHome}>
      <div className="rounded-3xl border border-black/[0.08] dark:border-white/[0.1] bg-white dark:bg-[#14171E] p-6 sm:p-8 animate-fade-slide-up">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#0A0A0B] dark:text-[#F5F6F8]">
            Make room for every ticket.
          </h1>
          <p className="mt-1.5 text-sm text-[#646870] dark:text-[#9499A6]">
            Create your tocket account and keep every ticket in one pocket.
          </p>
        </div>

        {formError && (
          <div
            role="alert"
            className="mt-5 flex items-start gap-2.5 rounded-xl border border-red-200 dark:border-red-500/30 bg-red-50 dark:bg-red-500/10 px-3.5 py-3 text-xs leading-relaxed text-red-700 dark:text-red-300"
          >
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{formError}</span>
          </div>
        )}

        {/* Frontend-only Google Sign-Up Placeholder */}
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
              htmlFor="signup-name"
              className="block text-xs font-medium text-[#646870] dark:text-[#9499A6] mb-1.5"
            >
              Full name
            </label>
            <input
              id="signup-name"
              type="text"
              autoComplete="name"
              required
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (fieldErrors.name) setFieldErrors((prev) => ({ ...prev, name: undefined }));
              }}
              placeholder="Amara Okafor"
              className="w-full min-h-[44px] rounded-xl border border-black/[0.1] dark:border-white/[0.12] bg-white dark:bg-[#101319] px-3.5 py-2.5 text-sm text-[#0A0A0B] dark:text-[#F5F6F8] placeholder:text-[#646870]/65 dark:placeholder:text-[#9499A6]/60 focus:border-[#1A56DB] dark:focus:border-[#3B82F6] focus:outline-none"
            />
            {fieldErrors.name && (
              <p className="mt-1.5 text-xs text-red-600 dark:text-red-400">{fieldErrors.name}</p>
            )}
          </div>

          <div>
            <label
              htmlFor="signup-email"
              className="block text-xs font-medium text-[#646870] dark:text-[#9499A6] mb-1.5"
            >
              Email address
            </label>
            <input
              id="signup-email"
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
            <label
              htmlFor="signup-password"
              className="block text-xs font-medium text-[#646870] dark:text-[#9499A6] mb-1.5"
            >
              Password
            </label>
            <div className="relative">
              <input
                id="signup-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                required
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (fieldErrors.password) {
                    setFieldErrors((prev) => ({ ...prev, password: undefined }));
                  }
                }}
                placeholder={`At least ${MIN_PASSWORD_LENGTH} characters`}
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

            {/* Password strength indicator */}
            {password.length > 0 && (
              <div className="mt-2 space-y-1.5" aria-live="polite">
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
                <div className="flex items-center justify-between text-[11px] text-[#646870] dark:text-[#9499A6]">
                  <span>Password strength: {strength.label}</span>
                  <span>Min {MIN_PASSWORD_LENGTH} characters</span>
                </div>
              </div>
            )}

            {fieldErrors.password && (
              <p className="mt-1.5 text-xs text-red-600 dark:text-red-400">
                {fieldErrors.password}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="signup-confirm-password"
              className="block text-xs font-medium text-[#646870] dark:text-[#9499A6] mb-1.5"
            >
              Confirm password
            </label>
            <div className="relative">
              <input
                id="signup-confirm-password"
                type={showConfirmPassword ? 'text' : 'password'}
                autoComplete="new-password"
                required
                value={confirmPassword}
                onChange={(e) => {
                  setConfirmPassword(e.target.value);
                  if (fieldErrors.confirmPassword) {
                    setFieldErrors((prev) => ({ ...prev, confirmPassword: undefined }));
                  }
                }}
                placeholder="Re-enter your password"
                className="w-full min-h-[44px] rounded-xl border border-black/[0.1] dark:border-white/[0.12] bg-white dark:bg-[#101319] pl-3.5 pr-12 py-2.5 text-sm text-[#0A0A0B] dark:text-[#F5F6F8] placeholder:text-[#646870]/65 dark:placeholder:text-[#9499A6]/60 focus:border-[#1A56DB] dark:focus:border-[#3B82F6] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword((prev) => !prev)}
                aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                className="absolute right-1 top-1/2 -translate-y-1/2 min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[#646870] hover:text-[#0A0A0B] dark:text-[#9499A6] dark:hover:text-[#F5F6F8] cursor-pointer"
              >
                {showConfirmPassword ? (
                  <EyeOff className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Eye className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>
            {confirmPassword.length > 0 &&
              confirmPassword !== password &&
              !fieldErrors.confirmPassword && (
                <p className="mt-1.5 text-xs text-red-600 dark:text-red-400">
                  Passwords do not match yet.
                </p>
              )}
            {fieldErrors.confirmPassword && (
              <p className="mt-1.5 text-xs text-red-600 dark:text-red-400">
                {fieldErrors.confirmPassword}
              </p>
            )}
          </div>

          <p className="text-xs leading-relaxed text-[#646870] dark:text-[#9499A6]">
            By creating an account, you acknowledge the{' '}
            <a
              href="/terms"
              onClick={(e) => {
                e.preventDefault();
                onNavigateRoute('/terms');
              }}
              className="font-medium text-[#0A0A0B] dark:text-[#F5F6F8] underline hover:text-[#1A56DB] dark:hover:text-[#60A5FA]"
            >
              Terms of Service
            </a>{' '}
            and{' '}
            <a
              href="/privacy"
              onClick={(e) => {
                e.preventDefault();
                onNavigateRoute('/privacy');
              }}
              className="font-medium text-[#0A0A0B] dark:text-[#F5F6F8] underline hover:text-[#1A56DB] dark:hover:text-[#60A5FA]"
            >
              Privacy Policy
            </a>
            .
          </p>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full min-h-[48px] inline-flex items-center justify-center rounded-xl bg-[#1A56DB] hover:bg-[#1E40AF] dark:bg-[#2563EB] dark:hover:bg-[#3B82F6] disabled:opacity-60 px-5 py-2.5 text-sm font-semibold text-white transition-colors cursor-pointer"
          >
            {isSubmitting ? 'Creating account...' : 'Create account'}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-[#646870] dark:text-[#9499A6]">
          Already have an account?{' '}
          <a
            href="/signin"
            onClick={(e) => {
              e.preventDefault();
              onNavigateSignIn();
            }}
            className="font-semibold text-[#1A56DB] dark:text-[#60A5FA] hover:underline"
          >
            Sign in
          </a>
        </p>
      </div>

      {isGoogleModalOpen && (
        <GooglePlaceholderModal
          mode="signup"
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
