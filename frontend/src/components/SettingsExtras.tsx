import { useState } from 'react';
import { sendEmailVerification } from 'firebase/auth';
import { auth } from '../firebase/config';

const box='rounded-2xl border border-black/10 dark:border-white/10 bg-white dark:bg-[#14171E] p-5 space-y-3';
export function SettingsExtras({category}:{category:'Security'|'Accessibility'|'Help'}) {
  const [message,setMessage]=useState('');
  const [size,setSize]=useState(()=>localStorage.getItem('tocket_text_size') || 'normal');
  const [motion,setMotion]=useState(()=>localStorage.getItem('tocket_reduced_motion')==='true');
  if(category==='Security') return <section className={box}>
    <h2 className="text-lg font-semibold">Security</h2>
    <p className="text-sm">Email {auth.currentUser?.emailVerified ? 'verified' : 'unverified'}</p>
    {!auth.currentUser?.emailVerified && <button className="text-blue-600 text-sm font-semibold" onClick={()=>{const user=auth.currentUser;if(!user){setMessage('Sign in first.');return;}void sendEmailVerification(user).then(()=>setMessage('Verification email sent.')).catch(()=>setMessage('Could not send verification email.'));}}>Send verification email</button>}
    <p className="text-sm opacity-70">Current session · {auth.currentUser?.email || 'Signed in'}</p>
    {message && <p role="status" className="text-sm">{message}</p>}
  </section>;
  if(category==='Help') return <div className="flex gap-4 text-sm text-blue-600"><a href="/privacy">Privacy policy</a><a href="/terms">Terms</a></div>;
  return <section className={box}>
    <h2 className="text-lg font-semibold">Accessibility</h2>
    <label className="block text-sm">Text size
      <select value={size} className="ml-3 rounded-lg border border-black/20 dark:border-white/20 bg-transparent p-2" onChange={e=>{const v=e.target.value;setSize(v);localStorage.setItem('tocket_text_size',v);document.documentElement.dataset.textSize=v;}}>
        <option value="normal">Standard</option><option value="large">Large</option><option value="larger">Extra large</option>
      </select>
    </label>
    <label className="flex gap-2 text-sm"><input type="checkbox" checked={motion} onChange={e=>{setMotion(e.target.checked);localStorage.setItem('tocket_reduced_motion',String(e.target.checked));document.documentElement.dataset.reducedMotion=String(e.target.checked);}}/> Reduce motion</label>
  </section>;
}
