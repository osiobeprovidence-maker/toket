import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useMutation, useQuery } from 'convex/react';
import { makeFunctionReference } from 'convex/server';
import { CalendarDays, Check, Compass, Image, MapPin, Music, Share2, Sparkles, Users, X } from 'lucide-react';
import { auth } from '../../firebase/config';
import type { Ticket } from '../../types/ticket';
import { WrappedEntry } from './TocketWrapped';

export const eventEnabled = import.meta.env.VITE_EVENT_EXPERIENCE === 'true';
export const eventRef = (name:string) => makeFunctionReference(name) as any;
const button = 'rounded-xl bg-[#2563eb] px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50';
const secondary = 'rounded-xl border border-black/15 dark:border-white/15 px-4 py-2.5 text-sm font-medium';
const field = 'w-full rounded-xl border border-black/15 dark:border-white/15 bg-transparent px-3 py-2.5 text-sm';
export async function shareLink(url:string, title:string) {
  if (navigator.share) { try { await navigator.share({title,url}); return; } catch(e) { if (e instanceof Error && e.name==='AbortError') return; } }
  await navigator.clipboard.writeText(url);
}
export function Countdown({date,time,zone}:{date:string;time:string;zone?:string}) {
  const [now,setNow]=useState(Date.now());
  useEffect(()=>{const t=setInterval(()=>setNow(Date.now()),30000);return()=>clearInterval(t)},[]);
  let target=Date.parse(date+'T'+(time || '00:00')+':00');
  if (zone && Number.isFinite(target)) {
    const wall=target;
    try {
      for(let i=0;i<3;i++) {
        const parts=new Intl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(target);
        const g=(k:string)=>parts.find(p=>p.type===k)?.value || '00';
        const projected=Date.parse(g('year')+'-'+g('month')+'-'+g('day')+'T'+g('hour')+':'+g('minute')+':00Z');
        target+=wall-projected;
      }
    } catch {}
  }
  const mins=Math.ceil((target-now)/60000);
  const text=!Number.isFinite(mins)?'Date to be confirmed':mins<=0?'Event has started':
    Math.floor(mins/1440)+'d '+Math.floor(mins%1440/60)+'h '+mins%60+'m to go';
  return <div className="rounded-xl bg-blue-500/10 px-4 py-3 text-sm font-semibold text-blue-600 dark:text-blue-400"><CalendarDays className="inline mr-2 h-4 w-4"/>{text}</div>;
}
type Linked = {pass:any;event:any};
export function EventExperienceEntry({ticket}:{ticket:Ticket}) {
  const linked=useQuery(eventRef('eventExperience:forTicket'),{ticketId:ticket.id}) as Linked|null|undefined;
  const [open,setOpen]=useState(false);
  return <div className="space-y-3">
    <Countdown date={linked?.event.date || ticket.eventDate} time={linked?.event.time || ticket.eventTime} zone={linked?.event.zone}/>
    {linked ? <button className={button} onClick={()=>setOpen(true)}><Sparkles className="inline h-4 w-4 mr-2"/>Event experience</button> :
      linked===null && <p className="text-xs opacity-70">An organizer can link this ticket to an event experience.</p>}
    {linked && <WrappedEntry ticket={ticket}/>}
    {open && linked && createPortal(<Experience linked={linked} ticket={ticket} close={()=>setOpen(false)}/>,document.body)}
  </div>;
}
const tabs=['Overview','Timeline','Moments','People','Event Guide'] as const;
const activities=[
  ['arrived',"You've arrived",'Start your event experience.',Sparkles],
  ['entrance','Take a picture at the entrance','Capture your arrival.',Image],
  ['venue','Explore the venue','Find the spaces and facilities.',Compass],
  ['stage','Capture the stage','Save a view of the performance.',Music],
  ['atmosphere','Capture the atmosphere','Record the energy of the crowd.',Sparkles],
  ['friends','Take pictures with friends','Invite your friends into a moment.',Users],
  ['discover','Discover other attendees','Meet people who opted in.',Users],
  ['share','Share your favourite moments','Add a memory to this event.',Share2],
] as const;
function Experience({linked,ticket,close}:{linked:Linked;ticket:Ticket;close:()=>void}) {
  const {event,pass}=linked; const eventId=event._id;
  const [tab,setTab]=useState<number>(0),[publish,setPublish]=useState(false),[visible,setVisible]=useState(false);
  const [notice,setNotice]=useState(''),[busy,setBusy]=useState(false),[file,setFile]=useState<File|null>(null),[caption,setCaption]=useState(''),[tags,setTags]=useState<string[]>([]);
  const [commentId,setCommentId]=useState(''),[comment,setComment]=useState(''),[chat,setChat]=useState(''),[message,setMessage]=useState('');
  const [profile,setProfile]=useState<any>(null);
  const mutate=useMutation(eventRef('eventExperience:confirm'));
  const activity=useMutation(eventRef('eventExperience:activity'));
  const post=useMutation(eventRef('eventExperience:post'));
  const react=useMutation(eventRef('eventExperience:react'));
  const addComment=useMutation(eventRef('eventExperience:comment'));
  const follow=useMutation(eventRef('eventExperience:follow'));
  const connect=useMutation(eventRef('eventSocial:requestConnection'));
  const send=useMutation(eventRef('eventExperience:message'));
  const feed=useQuery(eventRef('eventExperience:feed'),pass.confirmedAt ? {eventId} : 'skip') as any[]|undefined;
  const people=useQuery(eventRef('eventExperience:people'),pass.confirmedAt ? {eventId} : 'skip') as any[]|undefined;
  const announcements=useQuery(eventRef('eventExperience:announcements'),{eventId}) as any[]|undefined;
  const messages=useQuery(eventRef('eventExperience:messages'),chat ? {eventId,target:chat} : 'skip') as any[]|undefined;
  useEffect(()=>{
    const key=(e:KeyboardEvent)=>{if(e.key==='Escape'){e.stopImmediatePropagation();close()}};
    document.addEventListener('keydown',key,true);return()=>document.removeEventListener('keydown',key,true);
  },[close]);
  async function run(fn:()=>Promise<unknown>) {
    setBusy(true);setNotice('');
    try {await fn()} catch(e) {setNotice(e instanceof Error ? e.message : 'Something went wrong.')} finally {setBusy(false)}
  }
  async function upload(e:FormEvent) {
    e.preventDefault();if (!file) return;
    await run(async()=>{
      if (file.size>20*1024*1024 || !['image/jpeg','image/png','image/webp','video/mp4','video/webm'].includes(file.type)) throw Error('Choose a supported image or video under 20 MB.');
      const token=await auth.currentUser?.getIdToken();if(!token) throw Error('Sign in again.');
      const site=(eventEnabled && import.meta.env.VITE_CONVEX_SITE_URL) || 'https://fantastic-labrador-205.eu-west-1.convex.site';
      const res=await fetch(site.replace(/\/$/,'')+'/event-media?eventId='+encodeURIComponent(eventId),{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':file.type},body:file});
      if(!res.ok) throw Error('Media upload failed.');
      const {storageId}=await res.json();
      await post({eventId,storageId,caption,tags});setFile(null);setCaption('');setTags([]);setNotice('Moment shared.');
    });
  }
  const guide=window.location.origin+'/event-guide/'+eventId;
  const share=()=>run(()=>shareLink(guide,event.name+' guide'));
  return <div role="dialog" aria-modal="true" aria-label="Event experience" className="fixed inset-0 z-[70] bg-black/60 flex items-end sm:items-center justify-center sm:p-4">
    <div className="w-full sm:max-w-3xl max-h-[94dvh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-white dark:bg-[#14171e] text-[#101319] dark:text-[#f5f6f8]">
      <header className="sticky top-0 z-10 bg-white dark:bg-[#14171e] border-b border-black/10 dark:border-white/10 p-4 flex items-center justify-between">
        <div><p className="text-xs text-blue-600 font-semibold">EVENT EXPERIENCE</p><h2 className="text-xl font-bold">{event.name}</h2></div>
        <button aria-label="Close event experience" className={secondary} onClick={close}><X size={18}/></button>
      </header>
      <nav className="flex gap-1 overflow-x-auto p-3" aria-label="Event sections">{tabs.map((t,i)=><button key={t} onClick={()=>setTab(i)} aria-current={tab===i?'page':undefined} className={tab===i?button:secondary}>{t}</button>)}</nav>
      <div className="p-4 sm:p-6 space-y-4">
        {notice && <p role="status" className="text-sm rounded-xl bg-blue-500/10 p-3">{notice}</p>}
        {tab===0 && <>
          {ticket.coverImageUrl && <img src={ticket.coverImageUrl} alt="" className="w-full h-40 object-cover rounded-2xl"/>}
          <Countdown date={event.date} time={event.time} zone={event.zone}/>
          <p className="flex gap-2 items-center"><CalendarDays size={18}/>{event.date} · {event.time} ({event.zone})</p>
          <p className="flex gap-2 items-center"><MapPin size={18}/>{event.venue}</p>
          {pass.admitted && !pass.confirmedAt && <div className="rounded-2xl bg-emerald-500/10 p-5 space-y-3">
            <p className="text-2xl font-bold text-emerald-600 animate-fade-in"><Check className="inline mr-2"/>You're officially in!</p>
            <p>Your ticket was verified by the organizer. Choose whether to share your arrival.</p>
            <label className="flex gap-2"><input type="checkbox" checked={publish} onChange={e=>setPublish(e.target.checked)}/> Post my arrival to followers</label>
            <label className="flex gap-2"><input type="checkbox" checked={visible} onChange={e=>setVisible(e.target.checked)}/> Show me in People at This Event</label>
            <button disabled={busy} className={button} onClick={()=>run(()=>mutate({eventId,publish,visible}))}>I'm in!</button>
          </div>}
          {pass.confirmedAt ? <p className="text-emerald-600 font-semibold"><Check className="inline mr-2"/>Admission confirmed</p> :
            !pass.admitted && <div className="rounded-xl border border-black/10 dark:border-white/10 p-4">
              <p>Present this code to the event organizer for admission.</p><code className="block break-all mt-2 text-xs">{pass.scanCode}</code>
            </div>}
          {!!announcements?.length && <section><h3 className="font-bold">Announcements</h3>{announcements.map(a=><p key={a._id} className="mt-2 rounded-xl bg-blue-500/10 p-3">{a.text}</p>)}</section>}
        </>}
        {tab>=1 && tab<=3 && !pass.confirmedAt && <p className="rounded-xl border border-black/10 dark:border-white/10 p-5">These sections open after your ticket is scanned and you confirm admission.</p>}
        {tab===1 && pass.confirmedAt && <><h3 className="text-xl font-bold">Your event timeline</h3>
          {activities.filter(([key])=>!pass.dismissed.includes(key)).map(([key,title,desc,Icon])=><article key={key} className="rounded-2xl border border-black/10 dark:border-white/10 p-4 space-y-3">
            <h4 className="font-semibold"><Icon className="inline h-5 w-5 mr-2 text-blue-500"/>{title}</h4><p className="text-sm opacity-75">{desc}</p>
            {pass.completed.includes(key) ? <p className="text-sm text-emerald-600">Completed</p> : <div className="flex flex-wrap gap-2">
              <button className={secondary} disabled={busy} onClick={()=>run(()=>activity({eventId,activity:key,dismiss:false}))}>Mark complete</button>
              {['entrance','stage','atmosphere','friends','share'].includes(key) && <button className={secondary} onClick={()=>setTab(2)}>Add moment</button>}
              {key==='discover' && <button className={secondary} onClick={()=>setTab(3)}>People</button>}
              {key==='venue' && <button className={secondary} onClick={()=>setTab(4)}>Guide</button>}
              <button className={secondary} disabled={busy} onClick={()=>run(()=>activity({eventId,activity:key,dismiss:true}))}>Dismiss</button>
            </div>}
          </article>)}
        </>}
        {tab===2 && pass.confirmedAt && <>
          <h3 className="text-xl font-bold">Event moments</h3>
          <form onSubmit={upload} className="space-y-3 rounded-2xl border border-black/10 dark:border-white/10 p-4">
            <input type="file" accept="image/jpeg,image/png,image/webp,video/mp4,video/webm" onChange={e=>setFile(e.target.files?.[0] || null)} className={field}/>
            <input placeholder="Add a caption" value={caption} onChange={e=>setCaption(e.target.value)} maxLength={2000} className={field}/>
            <div className="flex flex-wrap gap-2">{people?.map(p=><label key={p.owner} className="text-sm"><input type="checkbox" checked={tags.includes(p.owner)} onChange={e=>setTags(e.target.checked?[...tags,p.owner]:tags.filter(t=>t!==p.owner))}/> {p.name}</label>)}</div>
            <button disabled={!file||busy} className={button}>Share moment</button>
          </form>
          {!feed?.length && <p className="opacity-70">No moments shared yet.</p>}
          {feed?.map(p=><article key={p._id} className="rounded-2xl border border-black/10 dark:border-white/10 p-4 space-y-3">
            <p className="font-semibold">{p.author} {p.kind==='admission' && 'is now at '+event.name+'!'}</p>
            {p.hasMedia && <PrivateMedia id={p.storageId}/>}
            <p className="text-sm">{p.caption}</p>
            <div className="flex flex-wrap gap-2">
              <button className={secondary} onClick={()=>run(()=>react({postId:p._id}))}>♥ {p.reactions}</button>
              <button className={secondary} onClick={()=>setCommentId(commentId===p._id?'':p._id)}>Comments ({p.comments.length})</button>
              <button className={secondary} onClick={()=>run(()=>shareLink(guide,event.name))}>Share guide</button>
            </div>
            {commentId===p._id && <form className="space-y-2" onSubmit={e=>{e.preventDefault();void run(async()=>{await addComment({postId:p._id,text:comment});setComment('')})}}>
              {p.comments.map((c:any)=><p key={c._id} className="text-sm">{c.author}: {c.text}</p>)}
              <input className={field} value={comment} onChange={e=>setComment(e.target.value)} placeholder="Write a comment" required/>
              <button className={button} disabled={busy}>Comment</button>
            </form>}
          </article>)}
        </>}
        {tab===3 && pass.confirmedAt && <>
          <h3 className="text-xl font-bold">People at This Event</h3><p className="text-sm opacity-70">Only attendees who chose to be visible appear here.</p>
          {!people?.length && <p>No visible attendees yet.</p>}
          {people?.map(p=><article key={p.owner} className="rounded-2xl border border-black/10 dark:border-white/10 p-4 space-y-2">
            <h4 className="font-semibold">{p.name}</h4><p className="text-sm opacity-70">{p.interests.join(' · ') || 'Event attendee'}</p>
            <div className="flex flex-wrap gap-2">
              <button className={secondary} onClick={()=>setProfile(profile===p.owner?null:p.owner)}>View profile</button>
              <button className={secondary} onClick={()=>run(()=>follow({target:p.owner,enabled:!p.following}))}>{p.following?'Unfollow':'Follow'}</button>
              <button className={secondary} onClick={()=>run(async()=>{await connect({target:p.owner});setNotice('Connection request sent.')})}>Connect</button>
              <button className={secondary} onClick={()=>setChat(chat===p.owner?'':p.owner)}>Chat</button>
            </div>
            {profile===p.owner && <p>{p.name} · {p.interests.join(', ') || 'No shared interests'}</p>}
            {chat===p.owner && <form className="space-y-2" onSubmit={e=>{e.preventDefault();void run(async()=>{await send({eventId,target:chat,text:message});setMessage('')})}}>
              {messages?.map(m=><p key={m._id} className="text-sm">{m.text}</p>)}
              <input className={field} placeholder="Message after connecting" value={message} onChange={e=>setMessage(e.target.value)} required/>
              <button className={button}>Send</button>
            </form>}
          </article>)}
        </>}
        {tab===4 && <>
          <h3 className="text-xl font-bold">Event guide</h3><p>{event.name} · {event.venue} · {event.date} {event.time}</p>
          <div className="whitespace-pre-wrap text-sm">{event.guide || 'The organizer has not added guide details yet.'}</div>
          {event.mapUrl && <a className={secondary} href={event.mapUrl} target="_blank" rel="noreferrer">Open venue map</a>}
          <div className="flex flex-wrap gap-2"><button className={button} onClick={share}>Share Event Guide</button><button className={secondary} onClick={()=>run(()=>shareLink(guide,'Help with '+event.name))}>Help · Share event information</button></div>
          <p className="text-xs opacity-70">The guide link is public. Share it in chat or with friends.</p>
        </>}
      </div>
    </div>
  </div>;
}
export function PrivateMedia({id}:{id:string}) {
  const [url,setUrl]=useState(''),[type,setType]=useState(''),[error,setError]=useState(false);
  useEffect(()=>{
    let active=true,objectUrl='';
    void (async()=>{try{
      const token=await auth.currentUser?.getIdToken();
      const site=(eventEnabled && import.meta.env.VITE_CONVEX_SITE_URL) || 'https://fantastic-labrador-205.eu-west-1.convex.site';
      const r=await fetch(site.replace(/\/$/,'')+'/event-media?id='+encodeURIComponent(id),{headers:{Authorization:'Bearer '+token}});
      if(!r.ok) throw Error(); const blob=await r.blob(); objectUrl=URL.createObjectURL(blob);
      if(active){setUrl(objectUrl);setType(blob.type)} else URL.revokeObjectURL(objectUrl);
    }catch{if(active)setError(true)}})();
    return()=>{active=false;if(objectUrl)URL.revokeObjectURL(objectUrl)};
  },[id]);
  return error?<p>Media unavailable.</p>:!url?<p>Loading media…</p>:type.startsWith('video/')?<video controls src={url} className="w-full rounded-xl"/>:<img src={url} alt="Event moment" className="w-full rounded-xl"/>;
}

