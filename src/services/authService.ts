import { DEFAULT_USER_PROFILE } from '../data/sampleTickets';
import { AuthSession, DemoAccountRecord, UserProfile } from '../types/ticket';
import { deleteTicketsForAccount, initializeEmptyWallet } from './walletStorage';

/**
 * ENTRY CONSUMER AUTHENTICATION ADAPTER
 * -------------------------------------
 * Connects Entry consumer sign-in, registration, profile updates, and support
 * requests to the Express + SQLite backend (/api/*), keeping Bearer session
 * tokens strictly in JS memory while maintaining local profile/ticket cache
 * for offline/reload continuity.
 */

const ACCOUNTS_KEY = 'entry_accounts_v1';
const SESSION_KEY = 'entry_session_v1';
const LEGACY_PROFILE_KEY = 'entry_profile_v1';

export const MIN_PASSWORD_LENGTH = 8;

// Strictly held in module memory (never written to localStorage or sessionStorage)
let userAuthTokenMemory: string | null = null;

export function setUserAuthToken(token: string | null): void {
  userAuthTokenMemory = token;
}

export function getUserAuthToken(): string | null {
  return userAuthTokenMemory;
}

export function getUserAuthHeaders(): Record<string, string> {
  if (!userAuthTokenMemory) return {};
  return { Authorization: `Bearer ${userAuthTokenMemory}` };
}

export interface AuthResult {
  ok: boolean;
  profile?: UserProfile;
  error?: string;
}

export interface PasswordStrength {
  score: 0 | 1 | 2 | 3 | 4;
  label: 'Too short' | 'Weak' | 'Fair' | 'Good' | 'Strong';
}

export interface UserSupportRequestItem {
  id: string;
  subject: string;
  category: string;
  status: 'open' | 'in_progress' | 'resolved' | 'closed';
  priority: string;
  created_at: string;
  updated_at: string;
  resolved_at: string | null;
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

export function evaluatePasswordStrength(password: string): PasswordStrength {
  if (password.length < MIN_PASSWORD_LENGTH) {
    return { score: 0, label: 'Too short' };
  }
  let points = 1;
  if (password.length >= 12) points += 1;
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) points += 1;
  if (/\d/.test(password) || /[^A-Za-z0-9]/.test(password)) points += 1;

  if (points <= 1) return { score: 1, label: 'Weak' };
  if (points === 2) return { score: 2, label: 'Fair' };
  if (points === 3) return { score: 3, label: 'Good' };
  return { score: 4, label: 'Strong' };
}

function toUserProfile(record: DemoAccountRecord): UserProfile {
  return {
    id: record.id,
    name: record.name,
    email: record.email,
    avatarUrl: record.avatarUrl,
    isDemoAccount: record.isDemoAccount,
    authProvider: record.authProvider,
  };
}

function loadAccountRegistry(): DemoAccountRecord[] {
  try {
    const raw = localStorage.getItem(ACCOUNTS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }

    const nowIso = new Date().toISOString();
    const seededDemo: DemoAccountRecord = {
      id: DEFAULT_USER_PROFILE.id,
      name: DEFAULT_USER_PROFILE.name,
      email: DEFAULT_USER_PROFILE.email,
      avatarUrl: DEFAULT_USER_PROFILE.avatarUrl,
      salt: '',
      passwordVerifier: '',
      isDemoAccount: true,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    const initialList = [seededDemo];
    localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(initialList));
    return initialList;
  } catch {
    return [];
  }
}

function saveAccountRegistry(accounts: DemoAccountRecord[]): void {
  try {
    localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts));
  } catch {
    // Ignore storage errors
  }
}

function upsertCachedProfile(profile: UserProfile, hasPassword?: boolean): void {
  const accounts = loadAccountRegistry();
  const nowIso = new Date().toISOString();
  const existing = accounts.find((a) => a.id === profile.id);
  if (existing) {
    const next = accounts.map((a) =>
      a.id === profile.id
        ? {
            ...a,
            name: profile.name,
            email: profile.email,
            avatarUrl: profile.avatarUrl,
            isDemoAccount: Boolean(profile.isDemoAccount),
            authProvider: profile.authProvider,
            passwordVerifier:
              hasPassword === true
                ? 'server-managed'
                : hasPassword === false
                  ? ''
                  : a.passwordVerifier,
            updatedAt: nowIso,
          }
        : a
    );
    saveAccountRegistry(next);
  } else {
    const record: DemoAccountRecord = {
      id: profile.id,
      name: profile.name,
      email: profile.email,
      avatarUrl: profile.avatarUrl,
      salt: '',
      passwordVerifier: hasPassword ? 'server-managed' : '',
      isDemoAccount: Boolean(profile.isDemoAccount),
      authProvider: profile.authProvider,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    saveAccountRegistry([...accounts, record]);
  }
}

function setActiveSession(accountId: string): void {
  const session: AuthSession = {
    accountId,
    signedInAt: new Date().toISOString(),
  };
  try {
    localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  } catch {
    // Ignore
  }
}

export function clearActiveSession(): void {
  const token = userAuthTokenMemory;
  userAuthTokenMemory = null;
  if (token) {
    void fetch('/api/auth/logout', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    }).catch(() => {});
  }
  try {
    localStorage.removeItem(SESSION_KEY);
  } catch {
    // Ignore
  }
}

export function getActiveProfile(): UserProfile | null {
  try {
    const rawSession = localStorage.getItem(SESSION_KEY);
    if (!rawSession) return null;
    const session = JSON.parse(rawSession) as AuthSession;
    if (!session?.accountId) return null;

    const accounts = loadAccountRegistry();
    const found = accounts.find((a) => a.id === session.accountId);
    if (!found) {
      localStorage.removeItem(SESSION_KEY);
      return null;
    }
    return toUserProfile(found);
  } catch {
    return null;
  }
}

export async function refreshDemoSessionIfNeeded(
  profile: UserProfile
): Promise<{ ok: boolean; profile?: UserProfile; suspendedError?: string }> {
  if (!profile.isDemoAccount || userAuthTokenMemory) {
    return { ok: true, profile };
  }
  try {
    const res = await fetch('/api/auth/demo', { method: 'POST' });
    const data = await res.json().catch(() => ({}));
    if (res.status === 403 && data?.code === 'ACCOUNT_SUSPENDED') {
      clearActiveSession();
      return {
        ok: false,
        suspendedError: data.error || 'This account has been suspended.',
      };
    }
    if (res.ok && data?.token && data?.profile) {
      userAuthTokenMemory = data.token;
      upsertCachedProfile(data.profile, false);
      return { ok: true, profile: data.profile };
    }
  } catch {
    // Offline/network unavailable
  }
  return { ok: true, profile };
}

export async function registerAccount(params: {
  name: string;
  email: string;
  password: string;
}): Promise<AuthResult> {
  const name = params.name.trim();
  const email = params.email.trim().toLowerCase();
  const password = params.password;

  if (!name) {
    return { ok: false, error: 'Please enter your full name.' };
  }
  if (!isValidEmail(email)) {
    return { ok: false, error: 'Please enter a valid email address.' };
  }
  if (password.length < MIN_PASSWORD_LENGTH) {
    return {
      ok: false,
      error: `Password must be at least ${MIN_PASSWORD_LENGTH} characters long.`,
    };
  }

  try {
    const res = await fetch('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, email, password }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data?.profile) {
      return {
        ok: false,
        error: data?.error || 'Could not create account.',
      };
    }

    userAuthTokenMemory = data.token ?? null;
    upsertCachedProfile(data.profile, true);
    initializeEmptyWallet(data.profile.id);
    setActiveSession(data.profile.id);
    return { ok: true, profile: data.profile };
  } catch {
    return {
      ok: false,
      error: 'Unable to reach the tocket server right now. Please try again.',
    };
  }
}

export async function signInWithEmail(params: {
  email: string;
  password: string;
}): Promise<AuthResult> {
  const email = params.email.trim().toLowerCase();
  const password = params.password;

  if (!isValidEmail(email)) {
    return { ok: false, error: 'Please enter a valid email address.' };
  }
  if (!password) {
    return { ok: false, error: 'Please enter your password.' };
  }

  try {
    const res = await fetch('/api/auth/signin', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data?.profile) {
      return {
        ok: false,
        error: data?.error || 'Incorrect email address or password.',
      };
    }

    userAuthTokenMemory = data.token ?? null;
    upsertCachedProfile(data.profile, true);
    setActiveSession(data.profile.id);
    return { ok: true, profile: data.profile };
  } catch {
    return {
      ok: false,
      error: 'Unable to reach the tocket server right now. Please try again.',
    };
  }
}

export async function signInDemoAccount(): Promise<AuthResult> {
  try {
    const res = await fetch('/api/auth/demo', { method: 'POST' });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data?.profile) {
      return {
        ok: false,
        error: data?.error || 'Could not open sample wallet.',
      };
    }
    userAuthTokenMemory = data.token ?? null;
    upsertCachedProfile(data.profile, false);
    setActiveSession(data.profile.id);
    return { ok: true, profile: data.profile };
  } catch {
    const accounts = loadAccountRegistry();
    const demo = accounts.find((a) => a.id === DEFAULT_USER_PROFILE.id);
    if (!demo) {
      return { ok: false, error: 'Sample wallet unavailable.' };
    }
    setActiveSession(demo.id);
    return { ok: true, profile: toUserProfile(demo) };
  }
}

export async function continueWithGooglePlaceholder(params: {
  name: string;
  email: string;
}): Promise<AuthResult> {
  const name = params.name.trim();
  const email = params.email.trim().toLowerCase();

  if (!name) {
    return { ok: false, error: 'Please enter a display name for the simulated profile.' };
  }
  if (!isValidEmail(email)) {
    return { ok: false, error: 'Please enter a valid email address.' };
  }

  try {
    const res = await fetch('/api/auth/google-placeholder', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, email }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data?.profile) {
      return {
        ok: false,
        error: data?.error || 'Could not continue with simulated Google profile.',
      };
    }

    userAuthTokenMemory = data.token ?? null;
    upsertCachedProfile(data.profile, false);
    setActiveSession(data.profile.id);
    return { ok: true, profile: data.profile };
  } catch {
    return {
      ok: false,
      error: 'Unable to reach the tocket server right now. Please try again.',
    };
  }
}

export function getDemoAccountSummary(): { exists: boolean; name: string; email: string } {
  const accounts = loadAccountRegistry();
  const demo = accounts.find((a) => a.id === DEFAULT_USER_PROFILE.id);
  return {
    exists: true,
    name: demo?.name ?? DEFAULT_USER_PROFILE.name,
    email: demo?.email ?? DEFAULT_USER_PROFILE.email,
  };
}

export async function updateAccountProfile(
  accountId: string,
  updates: { name: string; email: string }
): Promise<AuthResult> {
  const name = updates.name.trim();
  const email = updates.email.trim().toLowerCase();

  if (!name) {
    return { ok: false, error: 'Name cannot be empty.' };
  }
  if (!isValidEmail(email)) {
    return { ok: false, error: 'Please enter a valid email address.' };
  }

  if (userAuthTokenMemory) {
    try {
      const res = await fetch('/api/auth/profile', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          ...getUserAuthHeaders(),
        },
        body: JSON.stringify({ name, email }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.profile) {
        return { ok: false, error: data?.error || 'Could not update profile.' };
      }
      upsertCachedProfile(data.profile);
      return { ok: true, profile: data.profile };
    } catch {
      return { ok: false, error: 'Could not reach server to update profile.' };
    }
  }

  const accounts = loadAccountRegistry();
  const conflict = accounts.some(
    (a) => a.id !== accountId && a.email.toLowerCase() === email
  );
  if (conflict) {
    return { ok: false, error: 'Another account already uses that email address.' };
  }

  let updatedRecord: DemoAccountRecord | undefined;
  const nextAccounts = accounts.map((a) => {
    if (a.id !== accountId) return a;
    updatedRecord = { ...a, name, email, updatedAt: new Date().toISOString() };
    return updatedRecord;
  });

  if (!updatedRecord) {
    return { ok: false, error: 'Account record could not be found.' };
  }

  saveAccountRegistry(nextAccounts);
  return { ok: true, profile: toUserProfile(updatedRecord) };
}

export async function changeAccountPassword(params: {
  accountId: string;
  currentPassword: string;
  newPassword: string;
}): Promise<{ ok: boolean; error?: string }> {
  if (params.newPassword.length < MIN_PASSWORD_LENGTH) {
    return {
      ok: false,
      error: `New password must be at least ${MIN_PASSWORD_LENGTH} characters long.`,
    };
  }

  if (!userAuthTokenMemory) {
    return {
      ok: false,
      error: 'Please sign in again before changing your password.',
    };
  }

  try {
    const res = await fetch('/api/auth/change-password', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...getUserAuthHeaders(),
      },
      body: JSON.stringify({
        currentPassword: params.currentPassword,
        newPassword: params.newPassword,
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return { ok: false, error: data?.error || 'Could not update password.' };
    }

    const accounts = loadAccountRegistry();
    saveAccountRegistry(
      accounts.map((a) =>
        a.id === params.accountId
          ? { ...a, passwordVerifier: 'server-managed', updatedAt: new Date().toISOString() }
          : a
      )
    );
    return { ok: true };
  } catch {
    return { ok: false, error: 'Unable to reach server right now.' };
  }
}

export function hasPasswordConfigured(accountId: string): boolean {
  const accounts = loadAccountRegistry();
  const account = accounts.find((a) => a.id === accountId);
  return Boolean(account?.passwordVerifier);
}

export function hasLocalAccountForEmail(email: string): boolean {
  const clean = email.trim().toLowerCase();
  const accounts = loadAccountRegistry();
  return accounts.some((a) => a.email.toLowerCase() === clean);
}

export async function simulateLocalPasswordReset(
  email: string,
  newPassword: string
): Promise<{ ok: boolean; error?: string }> {
  const clean = email.trim().toLowerCase();
  if (!isValidEmail(clean)) {
    return { ok: false, error: 'Please enter a valid email address.' };
  }
  if (newPassword.length < MIN_PASSWORD_LENGTH) {
    return {
      ok: false,
      error: `Password must be at least ${MIN_PASSWORD_LENGTH} characters long.`,
    };
  }

  try {
    const res = await fetch('/api/auth/reset-password-local', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: clean, newPassword }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return {
        ok: false,
        error: data?.error || 'Could not update password.',
      };
    }
    return { ok: true };
  } catch {
    return { ok: false, error: 'Unable to reach server right now.' };
  }
}

export async function deleteAccountAndData(accountId: string): Promise<void> {
  if (userAuthTokenMemory) {
    try {
      await fetch('/api/auth/account', {
        method: 'DELETE',
        headers: getUserAuthHeaders(),
      });
    } catch {
      // Proceed with local cleanup
    }
  }

  const accounts = loadAccountRegistry();
  const remaining = accounts.filter((a) => a.id !== accountId);
  saveAccountRegistry(remaining);
  deleteTicketsForAccount(accountId);
  if (accountId === 'demo-amara') {
    try {
      localStorage.removeItem(LEGACY_PROFILE_KEY);
    } catch {
      // Ignore
    }
  }
  clearActiveSession();
}

export async function fetchMySupportRequests(): Promise<UserSupportRequestItem[]> {
  if (!userAuthTokenMemory) return [];
  try {
    const res = await fetch('/api/support/my-requests', {
      headers: getUserAuthHeaders(),
    });
    if (!res.ok) return [];
    const data = await res.json().catch(() => ({}));
    return Array.isArray(data?.requests) ? data.requests : [];
  } catch {
    return [];
  }
}

export async function submitUserSupportRequest(params: {
  subject: string;
  category: string;
  description: string;
}): Promise<{ ok: boolean; error?: string }> {
  if (!userAuthTokenMemory) {
    return {
      ok: false,
      error: 'Please sign in again with an active session to submit a support request.',
    };
  }
  try {
    const res = await fetch('/api/support/requests', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...getUserAuthHeaders(),
      },
      body: JSON.stringify(params),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return { ok: false, error: data?.error || 'Could not submit support request.' };
    }
    return { ok: true };
  } catch {
    return { ok: false, error: 'Unable to reach server right now.' };
  }
}
