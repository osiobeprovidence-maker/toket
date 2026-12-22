import { useEffect, useState } from 'react';
import { useMutation, useQuery } from 'convex/react';
import { eventRef } from './EventExperience';

export function EventPreferences({mode='all'}:{mode?:'all'|'Privacy'|'Notifications'|'Content'}) {
  const privacy=useQuery(eventRef('eventExperience:privacy')) as any;
  const prefs=useQuery(eventRef('eventReminders:getPreferences')) as any;
  const requests=useQuery(eventRef('eventSocial:requests')) as any[]|undefined;
  const setPrivacy=useMutation(eventRef('eventExperience:setPrivacy'));
  const setPrefs=useMutation(eventRef('eventReminders:preferences'));
  const accept=useMutation(eventRef('eventSocial:accept'));
  const [visible,setVisible]=useState(false),[interests,setInterests]=useState(''),[before,setBefore]=useState(true),[day,setDay]=useState(true),[status,setStatus]=useState('');
  useEffect(()=>{if(privacy){setVisible(privacy.visible);setInterests(privacy.interests.join(', '))}},[privacy]);
  useEffect(()=>{if(prefs){setBefore(prefs.dayBefore);setDay(prefs.eventDay)}},[prefs]);
  async function save() {
    try {
      if(mode==='all'||mode==='Privacy'||mode==='Content') await setPrivacy({visible,interests:interests.split(',').map(s=>s.trim()).filter(Boolean)});
      if(mode==='all'||mode==='Notifications') await setPrefs({zone:Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',dayBefore:before,eventDay:day});
      setStatus('Event preferences saved.');
    } catch(e){setStatus(e instanceof Error?e.message:'Could not save.')}
  }
  return <section className="rounded-2xl border border-black/10 dark:border-white/10 p-5 space-y-3">
    <h2 className="font-semibold text-lg">{mode==='all'?'Event preferences':mode}</h2>
    {(mode==='all'||mode==='Notifications') && <><label className="flex gap-2"><input type="checkbox" checked={before} onChange={e=>setBefore(e.target.checked)}/> Day-before reminders</label>
    <label className="flex gap-2"><input type="checkbox" checked={day} onChange={e=>setDay(e.target.checked)}/> Event-day reminders</label></>}
    {(mode==='all'||mode==='Privacy') && <label className="flex gap-2"><input type="checkbox" checked={visible} onChange={e=>setVisible(e.target.checked)}/> Allow my confirmed attendance to appear to other attendees</label>}
    {(mode==='all'||mode==='Content') && <label className="block text-sm">Interests (comma separated)<input className="block w-full mt-1 rounded-xl border border-black/15 dark:border-white/15 bg-transparent p-2" value={interests} onChange={e=>setInterests(e.target.value)}/></label>}
    <button className="rounded-xl bg-blue-600 px-4 py-2 text-white" onClick={()=>void save()}>Save preferences</button>
    {(mode==='all'||mode==='Privacy') && !!requests?.some(r=>!r.accepted) && <div><h3 className="font-semibold">Connection requests</h3>
      {requests.filter(r=>!r.accepted).map(r=><button key={r._id} className="block mt-2 text-blue-600" onClick={()=>void accept({id:r._id}).then(()=>setStatus('Connection accepted.')).catch(()=>setStatus('Could not accept request.'))}>Accept request from {r.owner}</button>)}</div>}
    {status && <p role="status" className="text-sm">{status}</p>}
  </section>;
}
