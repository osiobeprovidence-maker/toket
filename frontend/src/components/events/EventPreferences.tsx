import { useEffect, useState } from 'react';
import { useMutation, useQuery } from 'convex/react';
import { Check, SlidersHorizontal } from 'lucide-react';
import { eventRef } from './EventExperience';

function Toggle({label,description,checked,onChange}:{label:string;description:string;checked:boolean;onChange:(value:boolean)=>void}) {
  return <label className="flex cursor-pointer items-center justify-between gap-4 py-3">
    <span><span className="block text-sm font-semibold">{label}</span><span className="mt-1 block text-xs text-[#646870] dark:text-[#a2a8b4]">{description}</span></span>
    <input type="checkbox" role="switch" checked={checked} onChange={e=>onChange(e.target.checked)} className="peer sr-only"/>
    <span aria-hidden="true" className="relative h-6 w-11 shrink-0 rounded-full bg-slate-400 transition-colors after:absolute after:left-1 after:top-1 after:h-4 after:w-4 after:rounded-full after:bg-white after:transition-transform peer-checked:bg-blue-600 peer-checked:after:translate-x-5 peer-focus-visible:ring-2 peer-focus-visible:ring-blue-500 peer-focus-visible:ring-offset-2"/>
  </label>;
}

export function EventPreferences({mode='all'}:{mode?:'all'|'Privacy'|'Notifications'|'Content'}) {
  const privacy=useQuery(eventRef('eventExperience:privacy')) as {visible:boolean;interests:string[]}|undefined;
  const prefs=useQuery(eventRef('eventReminders:getPreferences')) as {dayBefore:boolean;eventDay:boolean}|undefined;
  const requests=useQuery(eventRef('eventSocial:requests')) as any[]|undefined;
  const setPrivacy=useMutation(eventRef('eventExperience:setPrivacy'));
  const setPrefs=useMutation(eventRef('eventReminders:preferences'));
  const accept=useMutation(eventRef('eventSocial:accept'));
  const [visible,setVisible]=useState(false),[interests,setInterests]=useState('');
  const [before,setBefore]=useState(true),[day,setDay]=useState(true);
  const [status,setStatus]=useState(''),[saving,setSaving]=useState(false),[failed,setFailed]=useState(false);
  useEffect(()=>{if(privacy){setVisible(privacy.visible);setInterests(privacy.interests.join(', '))}},[privacy]);
  useEffect(()=>{if(prefs){setBefore(prefs.dayBefore);setDay(prefs.eventDay)}},[prefs]);
  const reminders=mode==='all'||mode==='Notifications', privacyFields=mode==='all'||mode==='Privacy', content=mode==='all'||mode==='Content';
  const change=()=>{setStatus('');setFailed(false)};
  async function save() {
    setSaving(true);setStatus('');setFailed(false);
    try {
      if(privacyFields||content) await setPrivacy({visible,interests:interests.split(',').map(s=>s.trim()).filter(Boolean)});
      if(reminders) await setPrefs({zone:Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',dayBefore:before,eventDay:day});
      setStatus('Preferences saved successfully.');
    } catch(e){setFailed(true);setStatus(e instanceof Error?e.message:'Could not save preferences.')}
    finally {setSaving(false)}
  }
  return <section className="rounded-2xl border border-black/10 dark:border-white/10 bg-white dark:bg-[#15181e] p-5 sm:p-6">
    <header className="mb-3 flex items-center gap-3"><span className="rounded-xl bg-blue-500/10 p-2.5 text-blue-600 dark:text-blue-400"><SlidersHorizontal className="h-5 w-5"/></span>
      <div><h2 className="text-lg font-semibold">{mode==='all'?'Event preferences':mode}</h2><p className="text-xs text-[#646870] dark:text-[#a2a8b4]">Choose how Tocket updates your event experience.</p></div></header>
    <div className="divide-y divide-black/5 dark:divide-white/10">
      {reminders && <><Toggle label="Day-before reminders" description="Get a reminder the day before your event." checked={before} onChange={v=>{setBefore(v);change()}}/>
        <Toggle label="Event-day reminders" description="Get a reminder on the day of your event." checked={day} onChange={v=>{setDay(v);change()}}/></>}
      {privacyFields && <Toggle label="Public attendance visibility" description="Allow other attendees to see your confirmed attendance." checked={visible} onChange={v=>{setVisible(v);change()}}/>}
      {content && <label className="block py-3 text-sm font-semibold">Interests
        <input className="mt-2 block w-full rounded-xl border border-black/15 dark:border-white/15 bg-transparent px-3 py-2.5 font-normal placeholder:text-slate-500" placeholder="Music, Technology, Entertainment..." value={interests} onChange={e=>{setInterests(e.target.value);change()}}/>
        <span className="mt-1 block text-xs font-normal opacity-70">Separate interests with commas.</span></label>}
    </div>
    <button disabled={saving || !privacy || !prefs} className="mt-4 inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50" onClick={()=>void save()}><Check className="h-4 w-4"/>{saving?'Saving…':'Save preferences'}</button>
    {(mode==='all'||mode==='Privacy') && !!requests?.some(r=>!r.accepted) && <div className="mt-5 border-t border-black/10 dark:border-white/10 pt-4"><h3 className="font-semibold">Connection requests</h3>
      {requests.filter(r=>!r.accepted).map(r=><button key={r._id} className="mt-2 block text-blue-600" onClick={()=>void accept({id:r._id}).then(()=>setStatus('Connection accepted.')).catch(()=>{setFailed(true);setStatus('Could not accept request.')})}>Accept request from {r.owner}</button>)}</div>}
    {status && <p role="status" className={'mt-3 text-sm '+(failed?'text-red-500':'text-emerald-600 dark:text-emerald-400')}>{status}</p>}
  </section>;
}
