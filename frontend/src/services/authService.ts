import {
  registerAccount as firebaseRegister,
  signInWithEmail as firebaseSignIn,
  signInWithGoogle as firebaseSignInGoogle,
  updateAccountProfile as firebaseUpdateProfile,
  changeAccountPassword as firebaseChangePassword,
  hasPasswordConfigured as firebaseHasPassword,
  deleteAccountAndData as firebaseDeleteAccount,
  resetPassword as firebaseResetPassword,
  updateAccountAvatar as firebaseUpdateAccountAvatar,
  clearAccountAvatar as firebaseClearAccountAvatar,
  fetchMySupportRequests as firebaseFetchSupport,
  submitUserSupportRequest as firebaseSubmitSupport,
  clearActiveSession as firebaseClearSession,
  getActiveProfile as firebaseGetActiveProfile,
  onAuthStateChange,
  AuthStateListener,
} from '../firebase/authService';
import { UserProfile } from '../types/ticket';

export const MIN_PASSWORD_LENGTH = 8;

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

export async function registerAccount(params: {
  name: string;
  email: string;
  password: string;
}): Promise<AuthResult> {
  return firebaseRegister(params);
}

export async function signInWithEmail(params: {
  email: string;
  password: string;
}): Promise<AuthResult> {
  return firebaseSignIn(params);
}

export async function signInDemoAccount(): Promise<AuthResult> {
  return { ok: false, error: 'Demo accounts are not available. Please create an account or sign in with Google.' };
}

export async function continueWithGooglePlaceholder(params: {
  name: string;
  email: string;
}): Promise<AuthResult> {
  return firebaseSignInGoogle();
}

export async function signInWithGoogle(): Promise<AuthResult> {
  return firebaseSignInGoogle();
}

export async function updateAccountProfile(accountId: string, updates: {
  name: string;
  email: string;
}): Promise<AuthResult> {
  return firebaseUpdateProfile(accountId, updates);
}

export async function changeAccountPassword(params: {
  accountId: string;
  currentPassword: string;
  newPassword: string;
}): Promise<{ ok: boolean; error?: string }> {
  return firebaseChangePassword(params);
}

export async function updateAccountAvatar(file: File): Promise<AuthResult> {
  return firebaseUpdateAccountAvatar(file);
}

export async function clearAccountAvatar(): Promise<AuthResult> {
  return firebaseClearAccountAvatar();
}

export function hasPasswordConfigured(accountId: string): boolean {
  return firebaseHasPassword(accountId);
}

export async function deleteAccountAndData(accountId: string): Promise<void> {
  return firebaseDeleteAccount(accountId);
}

export async function simulateLocalPasswordReset(
  email: string,
  newPassword: string
): Promise<{ ok: boolean; error?: string }> {
  return firebaseResetPassword(email);
}

export async function fetchMySupportRequests(): Promise<UserSupportRequestItem[]> {
  return firebaseFetchSupport();
}

export async function submitUserSupportRequest(params: {
  subject: string;
  category: string;
  description: string;
}): Promise<{ ok: boolean; error?: string }> {
  return firebaseSubmitSupport(params);
}

export function clearActiveSession(): void {
  firebaseClearSession();
}

export function getActiveProfile(): UserProfile | null {
  return firebaseGetActiveProfile();
}

export { onAuthStateChange };
export type { AuthStateListener };
