import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  onAuthStateChanged,
  sendPasswordResetEmail,
  reauthenticateWithCredential,
  EmailAuthProvider,
  GoogleAuthProvider,
  type User,
} from 'firebase/auth';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { auth, storage } from './config';
import { AuthResult, UserProfile } from '../types/ticket';

const MIN_PASSWORD_LENGTH = 8;
const googleProvider = new GoogleAuthProvider();

export function userToProfile(user: User): UserProfile {
  const provider = user.providerData[0]?.providerId || 'password';
  return {
    id: user.uid,
    name: user.displayName ?? '',
    email: user.email ?? '',
    avatarUrl: user.photoURL ?? '',
    isDemoAccount: false,
    authProvider: provider.includes('google') ? 'google' : 'local',
  };
}

export async function registerAccount(params: {
  name: string;
  email: string;
  password: string;
}): Promise<AuthResult> {
  const name = params.name.trim();
  const email = params.email.trim().toLowerCase();
  const password = params.password;

  if (!name) return { ok: false, error: 'Please enter your full name.' };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { ok: false, error: 'Please enter a valid email address.' };
  }
  if (password.length < MIN_PASSWORD_LENGTH) {
    return {
      ok: false,
      error: `Password must be at least ${MIN_PASSWORD_LENGTH} characters long.`,
    };
  }

  try {
    const cred = await createUserWithEmailAndPassword(auth, email, password);
    await updateProfile(cred.user, { displayName: name });
    return { ok: true, profile: userToProfile(cred.user) };
  } catch (err: any) {
    if (err.code === 'auth/email-already-in-use') {
      return { ok: false, error: 'An account with this email already exists. Sign in instead.' };
    }
    return { ok: false, error: err.message || 'Could not create account.' };
  }
}

export async function signInWithEmail(params: {
  email: string;
  password: string;
}): Promise<AuthResult> {
  const email = params.email.trim().toLowerCase();
  const password = params.password;

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { ok: false, error: 'Please enter a valid email address.' };
  }
  if (!password) return { ok: false, error: 'Please enter your password.' };

  try {
    const cred = await signInWithEmailAndPassword(auth, email, password);
    return { ok: true, profile: userToProfile(cred.user) };
  } catch (err: any) {
    return {
      ok: false,
      error: err.code === 'auth/user-not-found' || err.code === 'auth/wrong-password'
        ? 'Incorrect email address or password.'
        : err.message || 'Could not sign in.',
    };
  }
}

export async function signInWithGoogle(): Promise<AuthResult> {
  try {
    const cred = await signInWithPopup(auth, googleProvider);
    return { ok: true, profile: userToProfile(cred.user) };
  } catch (err: any) {
    if (err.code === 'auth/popup-closed-by-user') {
      return { ok: false, error: 'Sign-in was cancelled.' };
    }
    return { ok: false, error: err.message || 'Could not sign in with Google.' };
  }
}

export async function updateAccountProfile(accountId: string, updates: {
  name: string;
  email: string;
}): Promise<AuthResult> {
  const name = updates.name.trim();
  const email = updates.email.trim().toLowerCase();

  if (!name) return { ok: false, error: 'Name cannot be empty.' };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { ok: false, error: 'Please enter a valid email address.' };
  }

  const user = auth.currentUser;
  if (!user || user.uid !== accountId) {
    return { ok: false, error: 'No active account.' };
  }

  try {
    await updateProfile(user, { displayName: name });
    await user.updateEmail(email);
    return { ok: true, profile: userToProfile(user) };
  } catch (err: any) {
    if (err.code === 'auth/email-already-in-use') {
      return { ok: false, error: 'An account with this email already exists.' };
    }
    return { ok: false, error: err.message || 'Could not update profile.' };
  }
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

  const user = auth.currentUser;
  if (!user || user.uid !== params.accountId) {
    return { ok: false, error: 'No active account.' };
  }

  try {
    const cred = EmailAuthProvider.credential(user.email!, params.currentPassword);
    await reauthenticateWithCredential(user, cred);
    await user.updatePassword(params.newPassword);
    return { ok: true };
  } catch (err: any) {
    if (err.code === 'auth/wrong-password') {
      return { ok: false, error: 'Current password is incorrect.' };
    }
    return { ok: false, error: err.message || 'Could not update password.' };
  }
}

export async function updateAccountAvatar(file: File): Promise<AuthResult> {
  const user = auth.currentUser;
  if (!user) return { ok: false, error: 'No active account.' };

  // Validate file type
  const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
  if (!allowedTypes.includes(file.type)) {
    return { ok: false, error: 'Unsupported file format. Please choose a JPG, PNG, or WEBP image.' };
  }

  // Validate file size (max 5MB)
  const maxSize = 5 * 1024 * 1024; // 5 MB
  if (file.size > maxSize) {
    return { ok: false, error: 'File too large. Please choose an image smaller than 5 MB.' };
  }

  try {
    const storageRef = ref(storage, `profile_avatars/${user.uid}/${Date.now()}_${file.name}`);
    await uploadBytes(storageRef, file);
    const downloadUrl = await getDownloadURL(storageRef);

    await updateProfile(user, { photoURL: downloadUrl });
    return { ok: true, profile: userToProfile(user) };
  } catch (err: any) {
    return { ok: false, error: err.message || 'Could not upload profile picture.' };
  }
}

export async function clearAccountAvatar(): Promise<AuthResult> {
  const user = auth.currentUser;
  if (!user) return { ok: false, error: 'No active account.' };

  try {
    await updateProfile(user, { photoURL: null });
    return { ok: true, profile: userToProfile(user) };
  } catch (err: any) {
    return { ok: false, error: err.message || 'Could not remove profile picture.' };
  }
}

export function hasPasswordConfigured(accountId: string): boolean {
  const user = auth.currentUser;
  return Boolean(user && user.uid === accountId);
}

export async function deleteAccountAndData(accountId: string): Promise<void> {
  const user = auth.currentUser;
  if (user && user.uid === accountId) {
    try {
      await user.delete();
    } catch {
      // User may need re-authentication; proceed with sign out
    }
  }
  await signOut(auth);
}

export function getActiveProfile(): UserProfile | null {
  const user = auth.currentUser;
  if (!user) return null;
  return userToProfile(user);
}

export function clearActiveSession(): void {
  signOut(auth).catch(() => {});
}

export async function resetPassword(email: string): Promise<{ ok: boolean; error?: string }> {
  const clean = email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) {
    return { ok: false, error: 'Please enter a valid email address.' };
  }
  try {
    await sendPasswordResetEmail(auth, clean);
    return { ok: true };
  } catch (err: any) {
    return { ok: false, error: err.message || 'Could not send reset email.' };
  }
}

export async function fetchMySupportRequests(): Promise<Array<{
  id: string;
  subject: string;
  category: string;
  status: 'open' | 'in_progress' | 'resolved' | 'closed';
  priority: string;
  created_at: string;
  updated_at: string;
  resolved_at: string | null;
}>> {
  return [];
}

export async function submitUserSupportRequest(params: {
  subject: string;
  category: string;
  description: string;
}): Promise<{ ok: boolean; error?: string }> {
  return { ok: true };
}

export type AuthStateListener = (user: User | null) => void;

export function onAuthStateChange(listener: AuthStateListener): () => void {
  return onAuthStateChanged(auth, listener);
}

export { User, GoogleAuthProvider };
