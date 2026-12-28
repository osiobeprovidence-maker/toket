import { useState } from 'react';
import { useMutation, useQuery } from 'convex/react';
import { Gamepad2, Play, Users, Check } from 'lucide-react';
import { eventEnabled, eventRef } from './EventExperience';
import { WrappedEntry } from './TocketWrapped';
import { EventArtwork } from '../EventArtwork';

type PlayEvent={ticketId:string;eventId:string;name:string;date:string;time:string;venue:string;coverUrl?:string;endAt?:number;attendanceStatus?:string;attendanceMethod?:string;verificationStatus?:string;confirmedAt?:number;attendanceConfirmedAt?:number;playStartedAt?:number;playMode?:string;completed:string[]};
const button='rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50';
const outline='rounded-xl border border-black/15 dark:border-white/15 px-4 py-2.5 text-sm font-semibold disabled:opacity-50';

const activities=[['arrived',"You've arrived"],['entrance','Take a picture at the entrance'],['venue','Explore the venue'],['stage','Capture the stage'],['atmosphere','Capture the atmosphere'],['friends','Take pictures with friends'],['discover','Discover other attendees'],['share','Share your favourite moments']];
export function TicketsPlay({onOpenTicket}:{onOpenTicket:(id:string)=>void}) {
  const data=useQuery(eventRef('activityCentre:centre'),eventEnabled?{}:'skip') as {events:PlayEvent[]}|undefined;
  const groups=useQuery(eventRef('sharedExperience:mine'),eventEnabled?{}:'skip') as {id:string;eventId:string;name:string;date:string;venue:string}[]|undefined;
  const startPlay=useMutation(eventRef('eventExperience:startPlay'));
  const createExperience=useMutation(eventRef('sharedExperience:create'));
  const updateActivity=useMutation(eventRef('eventExperience:activity'));
  const [choice,setChoice]=useState<PlayEvent|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState('');
  const [playing,setPlaying]=useState<string|null>(()=>new URLSearchParams(window.location.search).get('ticket'));
  const now=Date.now();
  const events=[...(data?.events||[])].filter((e,i,a)=>a.findIndex(x=>x.ticketId===e.ticketId)===i);
  const upcoming=events.filter(e=>!e.confirmedAt);
  const active=events.filter(e=>!!e.confirmedAt&&(!e.endAt||now<e.endAt)&&!e.playStartedAt);
  const inProgress=events.filter(e=>!!e.confirmedAt&&(!e.endAt||now<e.endAt)&&!!e.playStartedAt);
  const completed=events.filter(e=>!!e.confirmedAt&&!!e.endAt&&now>=e.endAt);
  async function begin(event:PlayEvent,mode:'solo'|'friends'){
    setBusy(true);setError('');
    try{await startPlay({ticketId:event.ticketId,mode});setChoice(null);setPlaying(event.ticketId)}
    catch(e){setError(e instanceof Error?e.message:'Could not open this experience.')}finally{setBusy(false)}
  }
  function eventCard(event:PlayEvent,kind:'upcoming'|'active'|'progress'|'completed'){
    const group=groups?.find(g=>g.eventId===event.eventId);
    return <article key={event.ticketId} className="flex flex-col overflow-hidden rounded-2xl border border-black/[0.07] bg-white transition-colors hover:border-black/15 dark:border-white/[0.08] dark:bg-[#14171E] dark:hover:border-white/20">
      <div className="aspect-[4/3] w-full overflow-hidden bg-black/5 dark:bg-white/5">
        <EventArtwork src={event.coverUrl} alt={event.name} title={event.name} className="h-full w-full"/>
      </div>
      <div className="flex flex-1 flex-col gap-3 p-4 sm:p-5">
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#646870] dark:text-[#9499A6]">
            <span>{event.date} · {event.time}</span>
            <span className={'font-medium '+(kind==='upcoming'?'':'text-[#1A56DB] dark:text-[#60A5FA]')}>{kind==='upcoming'?'Upcoming':kind==='active'?'Ready to play':kind==='progress'?'In progress':'Completed'}</span>
          </div>
          <h3 className="font-display mt-1.5 text-lg font-semibold tracking-tight text-[#0A0A0B] dark:text-[#F5F6F8]">{event.name}</h3>
          <p className="mt-1 text-sm text-[#646870] dark:text-[#9499A6]">{event.venue}</p>
        </div>
        <div className="mt-auto space-y-2 border-t border-black/[0.06] pt-3 dark:border-white/[0.06]">
        {kind==='upcoming'&&<><p className="text-sm opacity-70">Check in at the event to unlock Play.</p><button className={outline} onClick={()=>onOpenTicket(event.ticketId)}>Open ticket →</button></>}
        {kind==='active'&&<><p className="text-sm text-emerald-600">You’re checked in. Your experience is ready.</p><button className={button} onClick={()=>setChoice(event)}><Play className="mr-2 inline h-4 w-4"/>Start Playing</button></>}
        {kind==='progress'&&<><p className="text-sm opacity-70">Your checklist and event moments are saved.</p><button className={button} onClick={()=>setPlaying(event.ticketId)}>Continue Playing →</button></>}
        {kind==='completed'&&<><p className="text-sm opacity-70">This event has ended. Your saved experience and Tocket Wrapped are available here when ready.</p>{group&&<a className={outline+' inline-block'} href={'/experience/'+group.id}>Open completed experience →</a>}<WrappedEntry ticket={{id:event.ticketId} as any}/></>}
        {event.attendanceStatus==='confirmed'&&<p className="text-xs opacity-60"><Check className="mr-1 inline h-3.5 w-3.5"/>{event.verificationStatus==='venue_verified'?'Venue verified':'You confirmed attendance'}</p>}
        {event.attendanceConfirmedAt&&<p className="text-xs opacity-60">Checked in {new Date(event.attendanceConfirmedAt).toLocaleString()}</p>}
        </div>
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
    {playing&&(()=>{const event=events.find(e=>e.ticketId===playing&&e.confirmedAt&&e.playStartedAt);return event?<div role="dialog" aria-modal="true" aria-label="Activity checklist" className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 sm:items-center sm:p-4"><section className="max-h-[90vh] w-full max-w-lg space-y-3 overflow-y-auto rounded-t-3xl bg-white p-5 dark:bg-[#14171e] sm:rounded-3xl">
      <h2 className="text-2xl font-bold">{event.name}</h2><p className="text-sm opacity-70">{event.playMode==='friends'?'Playing with friends':'Playing solo'}</p>
      <h3 className="font-bold">Activity checklist</h3>
      {activities.map(([key,label])=><div key={key} className="flex items-center justify-between gap-2 rounded-xl border border-black/10 p-3 dark:border-white/10"><span>{label}</span>{event.completed.includes(key)?<Check className="text-emerald-600"/>:<button disabled={busy} className={outline} onClick={async()=>{setBusy(true);try{await updateActivity({eventId:event.eventId,activity:key,dismiss:false})}catch(e){setError(String(e))}finally{setBusy(false)}}}>Complete</button>}</div>)}
      {event.playMode==='friends'&&<button disabled={busy} className={button} onClick={async()=>{setBusy(true);try{const id=await createExperience({eventId:event.eventId});window.location.assign('/experience/'+id)}catch(e){setError(String(e))}finally{setBusy(false)}}}>Open shared experience</button>}
      <button className={outline} onClick={()=>setPlaying(null)}>Close</button>
    </section></div>:null})()}
    {error&&<p role="alert" className="text-sm text-red-500">{error}</p>}
    {choice&&<div role="dialog" aria-modal="true" aria-label="Choose how to play" className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 sm:items-center sm:p-4"><section className="w-full max-w-lg space-y-3 rounded-t-3xl bg-white p-5 dark:bg-[#14171e] sm:rounded-3xl"><h2 className="text-xl font-bold">HOW DO YOU WANT TO EXPERIENCE THIS EVENT?</h2><p className="text-sm opacity-70">{choice.name}</p><button disabled={busy} className={button+' w-full text-left'} onClick={()=>void begin(choice,'solo')}><Play className="mr-2 inline h-4 w-4"/>PLAY SOLO<p className="ml-6 text-xs font-normal text-white/80">Make your own experience.</p></button><button disabled={busy} className={outline+' w-full text-left'} onClick={()=>void begin(choice,'friends')}><Users className="mr-2 inline h-4 w-4"/>PLAY WITH FRIENDS<p className="ml-6 text-xs font-normal opacity-70">Bring your people into the experience.</p></button><button disabled={busy} className="text-sm opacity-70" onClick={()=>setChoice(null)}>Cancel</button></section></div>}
  </div>;
}
