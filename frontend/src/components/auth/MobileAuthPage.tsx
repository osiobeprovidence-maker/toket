import { useState } from 'react';
import { GoogleAuthProvider, signInWithPopup } from 'firebase/auth';
import { auth } from '../../firebase/config';

export function MobileAuthPage() {
  const challenge = new URLSearchParams(window.location.search).get('challenge') ?? '';
  const valid = /^[A-Za-z0-9_-]{43}$/.test(challenge);
  const [callback, setCallback] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function signIn() {
    setBusy(true); setError('');
    try {
      const result = await signInWithPopup(auth, new GoogleAuthProvider());
      const token = GoogleAuthProvider.credentialFromResult(result)?.idToken;
      if (!token) throw new Error('Google did not return a sign-in credential. Please try again.');
      const code = Array.from(crypto.getRandomValues(new Uint8Array(32)), b => b.toString(16).padStart(2,'0')).join('');
      const response = await fetch('https://fantastic-labrador-205.eu-west-1.convex.cloud/api/mutation', {
        method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + await result.user.getIdToken() },
        body: JSON.stringify({ path: 'mobileAuth:complete', args: { code, challenge, googleToken: token }, format: 'json' }),
      });
      const body = await response.json();
      if (!response.ok || body.status !== 'success') throw new Error(body.errorMessage || 'Could not complete sign-in.');
      setCallback('tocket://auth?code=' + code);
    } catch (e) { setError(e instanceof Error ? e.message : 'Sign-in failed.'); }
    finally { setBusy(false); }
  }
  return <main className="min-h-screen bg-[#101319] text-white flex items-center justify-center p-6">
    <section className="w-full max-w-md rounded-2xl border border-white/15 p-6 space-y-4">
      <h1 className="text-2xl font-bold">Sign in to Tocket Android</h1>
      {!valid ? <p>Open this page from the Tocket Android app to sign in.</p> : callback ?
        <><p>Sign-in is ready. Return to the Tocket app to finish.</p><a href={callback} className="inline-block rounded-xl bg-blue-600 px-5 py-3 font-semibold">Return to Tocket</a></> :
        <><p>Continue with Google to connect your existing Tocket account.</p>
          <button disabled={busy} onClick={() => void signIn()} className="rounded-xl bg-blue-600 px-5 py-3 font-semibold">{busy ? 'Signing in…' : 'Continue with Google'}</button></>}
      {error && <p role="alert" className="text-red-300">{error}</p>}
    </section>
  </main>;
}
