import { useEffect, useRef } from 'react';
import { CalendarCog, History, Megaphone, Settings, Users, X } from 'lucide-react';

const release = '2026-12-profile-activity';

export function WhatsNew({ accountId }: { accountId: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const key = `tocket_updates_${accountId}`;
  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    const open = () => { if (!element.open) element.showModal(); };
    try { if (localStorage.getItem(key) !== release) open(); } catch { open(); }
    window.addEventListener('tocket:whats-new', open);
    return () => { window.removeEventListener('tocket:whats-new', open); if (element.open) element.close(); };
  }, [key]);
  const dismiss = () => {
    try { localStorage.setItem(key, release); } catch { /* Storage may be disabled. */ }
    dialog.current?.close();
  };
  const updates = [
    { icon: Settings, text: 'Find account settings using the gear at the top of Profile.' },
    { icon: History, text: 'Explore your ticket history and memories in Activity Centre.' },
    { icon: Users, text: 'Open Moments to find shared spaces for linked events and invite friends.' },
    { icon: CalendarCog, text: 'Find Organizer Event Studio on your Profile.' },
  ];
  return <dialog ref={dialog} aria-labelledby="whats-new-title" onCancel={dismiss}
    className="m-auto w-[calc(100%-2rem)] max-w-md rounded-3xl border border-black/10 dark:border-white/15 bg-white dark:bg-[#171a20] p-6 text-[#101319] dark:text-[#F5F6F8] shadow-2xl backdrop:bg-black/65">
    <button onClick={dismiss} aria-label="Close updates" className="absolute right-4 top-4 rounded-lg p-2 hover:bg-black/5 dark:hover:bg-white/10"><X className="h-5 w-5"/></button>
    <div className="mb-4 inline-flex rounded-2xl bg-blue-500/10 p-3 text-blue-600 dark:text-blue-400"><Megaphone className="h-7 w-7"/></div>
    <h2 id="whats-new-title" className="text-2xl font-bold">What’s new on Tocket</h2>
    <ul className="my-5 space-y-4">{updates.map(({ icon: Icon, text }) => <li key={text} className="flex items-start gap-3 text-sm leading-relaxed"><Icon className="mt-0.5 h-5 w-5 shrink-0 text-blue-600 dark:text-blue-400"/><span>{text}</span></li>)}</ul>
    <button onClick={dismiss} className="w-full rounded-xl bg-blue-600 px-4 py-3 font-semibold text-white hover:bg-blue-700">Continue</button>
  </dialog>;
}
