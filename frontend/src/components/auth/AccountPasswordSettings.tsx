import { useState, type FormEvent } from 'react';
import { EmailAuthProvider, GoogleAuthProvider, linkWithCredential, reauthenticateWithCredential, reauthenticateWithPopup, updatePassword } from 'firebase/auth';
import { auth } from '../../firebase/config';

export function AccountPasswordSettings() {
  const [current, setCurrent] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [failed, setFailed] = useState(false);
  const user = auth.currentUser;
  const hasPassword = user?.providerData.some(p => p.providerId === 'password') ?? false;
  async function submit(e: FormEvent) {
    e.preventDefault(); setMessage(''); setFailed(true);
    if (!user?.email) { setMessage('Sign in with an email address first.'); return; }
    if (password.length < 8 || password !== confirm) { setMessage('Use at least 8 characters and confirm the same password.'); return; }
    setBusy(true);
    try {
      const save = async () => {
        if (hasPassword) {
          await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email!, current));
          await updatePassword(user, password);
        } else await linkWithCredential(user, EmailAuthProvider.credential(user.email!, password));
      };
      try { await save(); } catch (err: any) {
        if (err.code !== 'auth/requires-recent-login' || hasPassword ||
            !user.providerData.some(p => p.providerId === 'google.com')) throw err;
        await reauthenticateWithPopup(user, new GoogleAuthProvider());
        await save();
      }
      await user.getIdToken(true);
      setCurrent(''); setPassword(''); setConfirm(''); setOpen(false); setFailed(false);
      setMessage('Password saved. You can now sign in on Android with this email and password.');
    } catch (err: any) {
      setMessage(err.code === 'auth/credential-already-in-use' ? 'This email is linked to another account. Contact support.' :
        err.code === 'auth/invalid-credential' || err.code === 'auth/wrong-password' ? 'The current password is incorrect.' :
        err.message || 'Could not save the password.');
    } finally { setBusy(false); }
  }
  const input = 'w-full min-h-[44px] rounded-xl border border-black/15 dark:border-white/15 bg-white dark:bg-[#101319] px-3 py-2';
  return <div className="p-5 sm:p-6 space-y-3">
    <div className="flex items-center justify-between gap-3">
      <div><h3 className="font-display text-base font-semibold">{hasPassword ? 'Change password' : 'Set a password'}</h3>
      <p className="mt-1 text-sm text-[#646870] dark:text-[#9499A6]">Use your Tocket email and password to sign in on Android.</p></div>
      <button type="button" onClick={() => { setOpen(!open); setMessage(''); }} className="rounded-xl border border-black/15 dark:border-white/15 px-4 py-2 text-sm">{open ? 'Close' : hasPassword ? 'Change' : 'Set password'}</button>
    </div>
    {open && <form onSubmit={submit} className="space-y-3">
      {hasPassword && <input className={input} type="password" autoComplete="current-password" required placeholder="Current password" value={current} onChange={e => setCurrent(e.target.value)} />}
      <input className={input} type="password" autoComplete="new-password" required minLength={8} placeholder="New password" value={password} onChange={e => setPassword(e.target.value)} />
      <input className={input} type="password" autoComplete="new-password" required minLength={8} placeholder="Confirm password" value={confirm} onChange={e => setConfirm(e.target.value)} />
      <button disabled={busy} className="rounded-xl bg-blue-600 text-white px-4 py-2">{busy ? 'Saving…' : 'Save password'}</button>
    </form>}
    {message && <p role={failed ? 'alert' : 'status'} className={failed ? 'text-sm text-red-600' : 'text-sm text-emerald-600'}>{message}</p>}
  </div>;
}
