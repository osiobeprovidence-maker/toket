import { FormEvent, useEffect, useState } from 'react';
import { AlertCircle, ArrowLeft, Eye, EyeOff, Lock, ShieldCheck } from 'lucide-react';
import {
  AdminUser,
  bootstrapAdminAccount,
  getAdminAuthStatus,
  loginAdminAccount,
} from '../../services/adminApi';

interface AdminAuthScreenProps {
  onAuthenticated: (payload: { admin: AdminUser; permissions: string[] }) => void;
  onReturnHome: () => void;
}

export function AdminAuthScreen({ onAuthenticated, onReturnHome }: AdminAuthScreenProps) {
  const [loadingStatus, setLoadingStatus] = useState(true);
  const [bootstrapRequired, setBootstrapRequired] = useState(false);
  const [envConfigured, setEnvConfigured] = useState(false);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    void getAdminAuthStatus()
      .then((status) => {
        if (!active) return;
        setBootstrapRequired(status.bootstrapRequired);
        setEnvConfigured(status.envPasscodeConfigured);
      })
      .catch((err: Error) => {
        if (!active) return;
        setError(err.message || 'Unable to check administrator portal status.');
      })
      .finally(() => {
        if (active) setLoadingStatus(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (bootstrapRequired) {
      if (!name.trim() || !email.trim() || password.length < 8) {
        setError('Enter your name, valid admin email, and a password of at least 8 characters.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Passwords do not match.');
        return;
      }
    } else if (!email.trim() || !password) {
      setError('Enter your administrator email and password.');
      return;
    }

    setIsSubmitting(true);
    try {
      const result = bootstrapRequired
        ? await bootstrapAdminAccount({ name: name.trim(), email: email.trim(), password })
        : await loginAdminAccount({ email: email.trim(), password });

      onAuthenticated({
        admin: result.admin,
        permissions: result.permissions,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A] flex flex-col justify-between px-4 py-8 sm:px-6">
      <div className="mx-auto w-full max-w-md flex items-center justify-between">
        <button
          type="button"
          onClick={onReturnHome}
          className="min-h-[44px] inline-flex items-center gap-2 text-xs font-medium text-[#475569] hover:text-[#0F172A] transition-colors cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>tocket homepage</span>
        </button>

        <span className="font-display text-sm font-bold tracking-tight text-[#0F172A]">
          tocket Admin
        </span>
      </div>

      <main className="mx-auto w-full max-w-md my-auto py-8">
        <div className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8 shadow-xs">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#0F172A] text-white shrink-0">
              {bootstrapRequired ? (
                <ShieldCheck className="h-5 w-5" aria-hidden="true" />
              ) : (
                <Lock className="h-5 w-5" aria-hidden="true" />
              )}
            </div>
            <div>
              <h1 className="font-display text-xl font-bold tracking-tight text-[#0F172A]">
                {loadingStatus
                  ? 'Connecting to Admin Console'
                  : bootstrapRequired
                    ? 'Claim Super Admin access'
                    : 'Admin Portal Sign In'}
              </h1>
              <p className="text-xs text-[#64748B]">
                {bootstrapRequired
                  ? 'First-run setup · One-time platform administrator creation'
                  : 'Authorized tocket platform personnel only'}
              </p>
            </div>
          </div>

          {!loadingStatus && envConfigured && !bootstrapRequired && (
            <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-[#475569]">
              Environment administrator credentials are active on this server.
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="mt-4 flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-3 text-xs leading-relaxed text-red-700"
            >
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          {loadingStatus ? (
            <div className="mt-6 space-y-3">
              <div className="h-10 rounded-lg bg-slate-100 animate-pulse" />
              <div className="h-10 rounded-lg bg-slate-100 animate-pulse" />
              <div className="h-11 rounded-lg bg-slate-200 animate-pulse" />
            </div>
          ) : (
            <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
              {bootstrapRequired && (
                <div>
                  <label
                    htmlFor="admin-setup-name"
                    className="block text-xs font-medium text-[#475569] mb-1.5"
                  >
                    Administrator full name
                  </label>
                  <input
                    id="admin-setup-name"
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Operations Lead"
                    className="w-full min-h-[44px] rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
                  />
                </div>
              )}

              <div>
                <label
                  htmlFor="admin-email"
                  className="block text-xs font-medium text-[#475569] mb-1.5"
                >
                  Administrator email
                </label>
                <input
                  id="admin-email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@tocket.example"
                  className="w-full min-h-[44px] rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="admin-password"
                  className="block text-xs font-medium text-[#475569] mb-1.5"
                >
                  Password
                </label>
                <div className="relative">
                  <input
                    id="admin-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete={bootstrapRequired ? 'new-password' : 'current-password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter administrator password"
                    className="w-full min-h-[44px] rounded-lg border border-slate-300 bg-white pl-3.5 pr-11 py-2 text-sm text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((p) => !p)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-1 top-1/2 -translate-y-1/2 min-h-[38px] min-w-[38px] flex items-center justify-center rounded-md text-[#64748B] hover:text-[#0F172A] cursor-pointer"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Eye className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              {bootstrapRequired && (
                <div>
                  <label
                    htmlFor="admin-confirm-password"
                    className="block text-xs font-medium text-[#475569] mb-1.5"
                  >
                    Confirm password
                  </label>
                  <input
                    id="admin-confirm-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter password"
                    className="w-full min-h-[44px] rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full min-h-[46px] rounded-lg bg-[#0F172A] hover:bg-slate-800 disabled:opacity-60 px-4 py-2.5 text-sm font-semibold text-white transition-colors cursor-pointer"
              >
                {isSubmitting
                  ? 'Verifying...'
                  : bootstrapRequired
                    ? 'Create Super Admin & Enter'
                    : 'Sign in to Admin Console'}
              </button>
            </form>
          )}
        </div>
      </main>

      <footer className="mx-auto w-full max-w-md text-center text-[11px] text-[#64748B]">
        Protected server-side RBAC session · Memory-only bearer token · Private ticket contents redacted
      </footer>
    </div>
  );
}
