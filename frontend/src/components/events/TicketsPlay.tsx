import { useState } from 'react';
import { useMutation, useQuery } from 'convex/react';
import { Gamepad2, Play, Users, Check } from 'lucide-react';
import { eventEnabled, eventRef } from './EventExperience';
import { SharedSpaces } from './SharedExperience';
import { WrappedEntry } from './TocketWrapped';

type PlayEvent={ticketId:string;eventId:string;name:string;date:string;time:string;venue:string;coverUrl?:string;endAt?:number;attendanceStatus?:string;attendanceMethod?:string;verificationStatus?:string;confirmedAt?:number;playStartedAt?:number;playMode?:string;completed:string[]};
const button='rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50';
const outline='rounded-xl border border-black/15 dark:border-white/15 px-4 py-2.5 text-sm font-semibold disabled:opacity-50';

export function TicketsPlay() {
  const data=useQuery(eventRef('activityCentre:centre'),eventEnabled?{}:'skip') as {events:PlayEvent[]}|undefined;
  const groups=useQuery(eventRef('sharedExperience:mine'),eventEnabled?{}:'skip') as {id:string;eventId:string;name:string;date:string;venue:string}[]|undefined;
  const startPlay=useMutation(eventRef('eventExperience:startPlay'));
  const createExperience=useMutation(eventRef('sharedExperience:create'));
  const [choice,setChoice]=useState<PlayEvent|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState('');
  const now=Date.now();
  const events=[...(data?.events||[])].filter((e,i,a)=>a.findIndex(x=>x.ticketId===e.ticketId)===i);
  const upcoming=events.filter(e=>!e.confirmedAt);
  const active=events.filter(e=>!!e.confirmedAt&&(!e.endAt||now<e.endAt)&&!e.playStartedAt);
  const inProgress=events.filter(e=>!!e.confirmedAt&&(!e.endAt||now<e.endAt)&&!!e.playStartedAt);
  const completed=events.filter(e=>!!e.confirmedAt&&!!e.endAt&&now>=e.endAt);
  async function begin(event:PlayEvent,mode:'solo'|'friends'){
    setBusy(true);setError('');
    try{await startPlay({ticketId:event.ticketId,mode});const id=await createExperience({eventId:event.eventId});window.location.assign('/experience/'+id)}
    catch(e){setError(e instanceof Error?e.message:'Could not open this experience.')}finally{setBusy(false)}
  }
  function eventCard(event:PlayEvent,kind:'upcoming'|'active'|'progress'|'completed'){
    const group=groups?.find(g=>g.eventId===event.eventId);
    return <article key={event.ticketId} className="overflow-hidden rounded-2xl border border-black/10 bg-white dark:border-white/10 dark:bg-[#14171e]">
      {event.coverUrl&&<img src={event.coverUrl} alt="" className="h-32 w-full object-cover"/>}
      <div className="space-y-3 p-4"><div className="flex items-start justify-between gap-3"><div><h3 className="font-bold">{event.name}</h3><p className="mt-1 text-sm opacity-70">{event.date} · {event.time}</p><p className="text-sm opacity-70">{event.venue}</p></div>
        <span className={'shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold '+(kind==='upcoming'?'bg-black/5 text-slate-600 dark:bg-white/10 dark:text-slate-300':kind==='completed'?'bg-emerald-500/10 text-emerald-600':'bg-blue-500/10 text-blue-600')}>{kind==='upcoming'?'Upcoming':kind==='active'?'Ready to play':kind==='progress'?'In progress':'Completed'}</span></div>
        {kind==='upcoming'&&(event.attendanceStatus==='confirmed'?<div><p className="text-sm opacity-70">Your ticket was venue verified. Confirm the admission in Event Experience to unlock Play.</p><a href="/wallet" className="mt-2 inline-block text-sm font-semibold text-blue-600">Open ticket wallet →</a></div>:<p className="text-sm opacity-70">Your event is coming up. Check in when you arrive to unlock Play.</p>)}
        {kind==='active'&&<><p className="text-sm text-emerald-600">You’re checked in. Your experience is ready.</p><button className={button} onClick={()=>setChoice(event)}><Play className="mr-2 inline h-4 w-4"/>Start Playing</button></>}
        {kind==='progress'&&<><p className="text-sm opacity-70">Your checklist and event moments are saved.</p>{group?<a className={button+' inline-block'} href={'/experience/'+group.id}>Continue Playing →</a>:<button disabled={busy} className={button} onClick={()=>void begin(event,event.playMode==='friends'?'friends':'solo')}>Continue Playing →</button>}</>}
        {kind==='completed'&&<><p className="text-sm opacity-70">This event has ended. Your saved experience and Tocket Wrapped are available here when ready.</p>{group&&<a className={outline+' inline-block'} href={'/experience/'+group.id}>Open completed experience →</a>}<WrappedEntry ticket={{id:event.ticketId} as any}/></>}
        {event.attendanceStatus==='confirmed'&&<p className="text-xs opacity-60"><Check className="mr-1 inline h-3.5 w-3.5"/>{event.verificationStatus==='venue_verified'?'Venue verified':'You confirmed attendance'}</p>}
      </div>
    </article>;
  }
  return <div className="mx-auto max-w-3xl space-y-6">
    <header className="flex items-start gap-4 border-b border-black/10 pb-6 dark:border-white/10">
      <span className="rounded-2xl bg-blue-500/10 p-3 text-blue-600 dark:text-blue-400"><Gamepad2 className="h-6 w-6"/></span>
      <div><p className="text-xs font-semibold uppercase tracking-widest text-blue-600 dark:text-blue-400">Your experiences</p>
        <h1 className="mt-1 text-3xl font-bold tracking-tight sm:text-4xl">Play</h1>
        <p className="mt-2 text-sm opacity-70">A ticket gets you ready. Check in at the event to unlock your experience.</p>
      </div>
    </header>
    {!eventEnabled?<p className="rounded-2xl border border-black/10 p-5 dark:border-white/10">Tickets Play is currently unavailable.</p>:
      data===undefined?<p role="status" className="text-sm opacity-70">Loading your events…</p>:!events.length?<p className="rounded-2xl border border-black/10 p-5 text-sm opacity-70 dark:border-white/10">Your linked event tickets will appear here. Attendance check-in unlocks Play when the event window opens.</p>:<div className="space-y-7">
        {!!upcoming.length&&<section className="space-y-3"><h2 className="text-xl font-bold">Upcoming events</h2><div className="grid gap-3 sm:grid-cols-2">{upcoming.map(e=>eventCard(e,'upcoming'))}</div></section>}
        {!!active.length&&<section className="space-y-3"><h2 className="text-xl font-bold">Ready to play</h2><div className="grid gap-3 sm:grid-cols-2">{active.map(e=>eventCard(e,'active'))}</div></section>}
        {!!inProgress.length&&<section className="space-y-3"><h2 className="text-xl font-bold">In progress</h2><div className="grid gap-3 sm:grid-cols-2">{inProgress.map(e=>eventCard(e,'progress'))}</div></section>}
        {!!completed.length&&<section className="space-y-3"><h2 className="text-xl font-bold">Completed</h2><div className="grid gap-3 sm:grid-cols-2">{completed.map(e=>eventCard(e,'completed'))}</div></section>}
      </div>}
    {eventEnabled&&<SharedSpaces events={[]} playMode/>}
    {error&&<p role="alert" className="text-sm text-red-500">{error}</p>}
    {choice&&<div role="dialog" aria-modal="true" aria-label="Choose how to play" className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 sm:items-center sm:p-4"><section className="w-full max-w-lg space-y-3 rounded-t-3xl bg-white p-5 dark:bg-[#14171e] sm:rounded-3xl"><h2 className="text-xl font-bold">HOW DO YOU WANT TO EXPERIENCE THIS EVENT?</h2><p className="text-sm opacity-70">{choice.name}</p><button disabled={busy} className={button+' w-full text-left'} onClick={()=>void begin(choice,'solo')}><Play className="mr-2 inline h-4 w-4"/>PLAY SOLO<p className="ml-6 text-xs font-normal text-white/80">Make your own experience.</p></button><button disabled={busy} className={outline+' w-full text-left'} onClick={()=>void begin(choice,'friends')}><Users className="mr-2 inline h-4 w-4"/>PLAY WITH FRIENDS<p className="ml-6 text-xs font-normal opacity-70">Bring your people into the experience.</p></button><button disabled={busy} className="text-sm opacity-70" onClick={()=>setChoice(null)}>Cancel</button></section></div>}
  </div>;
}
