import { useState, type FormEvent } from 'react';
import { CalendarCog, ClipboardList } from 'lucide-react';
import { useConvexAuth, useMutation, useQuery } from 'convex/react';
import { eventRef } from './EventExperience';
import { eventInstant, localParts } from '../../../convex/eventClock';

const input='w-full rounded-xl border border-black/15 dark:border-white/15 bg-transparent px-3 py-2 text-sm';
const btn='rounded-xl bg-blue-600 px-4 py-2 text-white font-semibold text-sm';
export function EventStudio() {
  const {isAuthenticated,isLoading}=useConvexAuth();
  const access=useQuery(eventRef('admin:access'),isAuthenticated?{}:'skip') as any;
  const events=useQuery(eventRef('eventExperience:managed'),isAuthenticated?{}:'skip') as any[]|undefined;
  const create=useMutation(eventRef('eventExperience:create'));
  const link=useMutation(eventRef('eventExperience:link'));
  const scan=useMutation(eventRef('eventExperience:scan'));
  const announce=useMutation(eventRef('eventExperience:announce'));
  const guide=useMutation(eventRef('eventExperience:updateGuide'));
  const lifecycle=useMutation(eventRef('eventExperience:setLifecycle'));
  const regenerate=useMutation(eventRef('eventExperience:regenerateWrapped'));
  const [selected,setSelected]=useState(''),[message,setMessage]=useState(''),[busy,setBusy]=useState(false);
  const [form,setForm]=useState({name:'',date:'',time:'',venue:'',zone:Intl.DateTimeFormat().resolvedOptions().timeZone,
    organizer:'',guide:'',mapUrl:'',description:'',coverUrl:'',owner:'',ticketId:'',scanCode:'',announcement:'',endDate:'',endTime:'',checkInOpenDate:'',checkInOpenTime:'',checkInCloseDate:'',checkInCloseTime:'',status:'scheduled'});
  const change=(key:keyof typeof form,value:string)=>setForm(f=>({...f,[key]:value}));
  async function run(fn:()=>Promise<unknown>) {
    setBusy(true);setMessage('');
    try {await fn();setMessage('Saved successfully.')} catch(e){setMessage(e instanceof Error?e.message:'Request failed.')} finally {setBusy(false)}
  }
  const field=(key:keyof typeof form,label:string,type='text')=><label className="block text-sm space-y-1"><span>{label}</span>
    <input className={input} type={type} value={form[key]} onChange={e=>change(key,e.target.value)}/></label>;
  function selectEvent(id:string) {
    setSelected(id);
    const event=events?.find(e=>e._id===id);
    if(!event)return;
    const end=event.endAt?localParts(event.endAt,event.zone):null;
    const open=event.checkInOpensAt?localParts(event.checkInOpensAt,event.zone):null;
    const close=event.checkInClosesAt?localParts(event.checkInClosesAt,event.zone):null;
    setForm(f=>({...f,date:event.date,time:event.time,zone:event.zone,endDate:end?.date||'',endTime:end?.time||'',checkInOpenDate:open?.date||'',checkInOpenTime:open?.time||'',checkInCloseDate:close?.date||'',checkInCloseTime:close?.time||'',status:event.status||'scheduled'}));
  }
  if(isLoading) return <main className="p-6">Checking access…</main>;
  if(!isAuthenticated) return <main className="p-6"><p>Sign in to manage events.</p><a href="/signin" className={btn}>Sign in</a></main>;
  return <main className="mx-auto max-w-2xl p-5 sm:p-8 space-y-5 text-[#101319] dark:text-white">
    <a href="/profile" className="text-blue-600">← Profile</a>
    <header className="rounded-3xl border border-black/10 dark:border-white/15 p-5 sm:p-7 space-y-3">
      <div className="inline-flex rounded-xl bg-blue-500/10 p-3 text-blue-600"><CalendarCog className="h-6 w-6"/></div>
      <h1 className="text-3xl font-bold">Organizer event studio</h1>
      <p className="text-sm opacity-70">Manage assigned events, ticket admission, guides and announcements from one place.</p>
    </header>
    {message && <p role="status" className="rounded-xl bg-blue-500/10 p-3">{message}</p>}
    {access?.isSuperAdmin && <details className="rounded-2xl border border-black/15 dark:border-white/15 p-4">
      <summary className="font-semibold cursor-pointer">Create event</summary>
      <form className="space-y-3 mt-4" onSubmit={(e:FormEvent)=>{e.preventDefault();void run(async()=>{
        const id=await create({name:form.name,date:form.date,time:form.time,venue:form.venue,zone:form.zone,organizer:form.organizer,guide:form.guide,mapUrl:form.mapUrl,description:form.description,coverUrl:form.coverUrl});
        setSelected(id);
      })}}>
        {field('name','Event name')}{field('date','Date','date')}{field('time','Time','time')}{field('venue','Venue')}
        {field('description','Short description')}{field('coverUrl','Cover image HTTPS URL')}{field('zone','Venue time zone (e.g. Africa/Lagos)')}{field('organizer','Organizer account identifier')}
        <button disabled={busy} className={btn}>Create event</button>
      </form>
    </details>}
    <label className="block text-sm">Managed event
      <select className={input} value={selected} onChange={e=>selectEvent(e.target.value)}>
        <option value="">Select an event</option>{events?.map(e=><option key={e._id} value={e._id}>{e.name}</option>)}
      </select>
    </label>
    {events?.length===0 && <div className="flex gap-3 rounded-2xl border border-black/10 dark:border-white/15 p-4"><ClipboardList className="h-5 w-5 shrink-0 text-blue-600"/><div><p className="font-semibold">No events assigned yet</p><p className="mt-1 text-sm opacity-70">Your events will appear here when you are assigned as an organizer.</p></div></div>}
    {selected && <>
      <form className="space-y-3 rounded-2xl border border-black/15 dark:border-white/15 p-4" onSubmit={e=>{e.preventDefault();void run(async()=>{
        const endAt=eventInstant(form.endDate,form.endTime,form.zone);
        if(endAt===null)throw Error('Enter a valid event end date and time.');
        const startAt=eventInstant(form.date,form.time,form.zone);
        if(startAt===null)throw Error('Enter a valid event start date and time.');
        const checkInOpensAt=form.checkInOpenDate&&form.checkInOpenTime?eventInstant(form.checkInOpenDate,form.checkInOpenTime,form.zone):startAt-2*60*60*1000;
        const checkInClosesAt=form.checkInCloseDate&&form.checkInCloseTime?eventInstant(form.checkInCloseDate,form.checkInCloseTime,form.zone):endAt;
        if(checkInOpensAt===null||checkInClosesAt===null)throw Error('Enter valid check-in dates and times.');
        await lifecycle({eventId:selected,date:form.date,time:form.time,zone:form.zone,endAt,checkInOpensAt,checkInClosesAt,status:form.status});
      })}}>
        <h2 className="text-xl font-bold">Event schedule</h2>
        <p className="text-sm opacity-70">Wrapped becomes available after the scheduled end. Schedule changes invalidate older recaps.</p>
        {field('date','Start date','date')}{field('time','Start time','time')}{field('zone','Venue time zone')}
        {field('endDate','End date','date')}{field('endTime','End time','time')}
        <h3 className="pt-2 font-semibold">Check-in window</h3>
        <p className="text-xs opacity-70">Defaults to opening two hours before the event and closing at the event end.</p>
        {field('checkInOpenDate','Check-in opens (date)','date')}{field('checkInOpenTime','Check-in opens (time)','time')}
        {field('checkInCloseDate','Check-in closes (date)','date')}{field('checkInCloseTime','Check-in closes (time)','time')}
        <label className="block text-sm">Event status<select className={input} value={form.status} onChange={e=>change('status',e.target.value)}><option value="scheduled">Scheduled</option><option value="cancelled">Cancelled</option></select></label>
        <button disabled={busy} className={btn}>Save schedule</button>
        <button type="button" disabled={busy} className="ml-2 rounded-xl border border-black/15 px-4 py-2 text-sm dark:border-white/15" onClick={()=>void run(()=>regenerate({eventId:selected}))}>Regenerate Wrapped</button>
      </form>
      {access?.isSuperAdmin && <form className="space-y-3 rounded-2xl border border-black/15 dark:border-white/15 p-4" onSubmit={e=>{e.preventDefault();void run(async()=>{
        const code=Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>b.toString(16).padStart(2,'0')).join('');
        await link({eventId:selected,owner:form.owner,ticketId:form.ticketId,scanCode:code});
      })}}>
        <h2 className="text-xl font-bold">Link issued ticket</h2>
        <p className="text-sm opacity-70">Verify the purchase with the issuer before linking. The ticket holder can copy their account and ticket identifiers from the ticket.</p>
        {field('owner','Ticket holder account identifier')}{field('ticketId','Wallet ticket ID')}
        <button className={btn} disabled={busy}>Link ticket</button>
      </form>}
      <form className="space-y-3 rounded-2xl border border-black/15 dark:border-white/15 p-4" onSubmit={e=>{e.preventDefault();void run(()=>scan({eventId:selected,scanCode:form.scanCode.trim()}))}}>
        <h2 className="text-xl font-bold">Admission scanner</h2><p className="text-sm opacity-70">Use a scanner that types the ticket code, or enter the code shown on the attendee’s ticket.</p>
        {field('scanCode','Ticket scan code')}<button className={btn} disabled={busy}>Verify scan</button>
      </form>
      <form className="space-y-3 rounded-2xl border border-black/15 dark:border-white/15 p-4" onSubmit={e=>{e.preventDefault();void run(()=>guide({eventId:selected,guide:form.guide,mapUrl:form.mapUrl}))}}>
        <h2 className="text-xl font-bold">Event guide</h2><p className="text-sm opacity-70">Published guide information can be shared publicly.</p>
        <textarea className={input} rows={9} placeholder="Schedule, entrances, exits, parking, restrooms, food, VIP, first aid, FAQs…" value={form.guide} onChange={e=>change('guide',e.target.value)}/>
        {field('mapUrl','HTTPS venue map link','url')}<button className={btn} disabled={busy}>Publish guide</button>
      </form>
      <form className="space-y-3" onSubmit={e=>{e.preventDefault();void run(()=>announce({eventId:selected,text:form.announcement}))}}>
        <h2 className="text-xl font-bold">Announcement</h2>
        <textarea className={input} value={form.announcement} onChange={e=>change('announcement',e.target.value)} placeholder="Message to ticket holders" required/>
        <button className={btn} disabled={busy}>Publish announcement</button>
      </form>
    </>}
  </main>;
}
export function PublicGuide({id}:{id:string}) {
  const guide=useQuery(eventRef('eventSocial:publicGuide'),{eventId:id}) as any;
  if(guide===undefined) return <main className="p-6">Loading guide…</main>;
  if(!guide) return <main className="p-6">Guide not found.</main>;
  return <main className="max-w-2xl mx-auto p-6 space-y-4"><p className="text-blue-600 font-semibold">TOCKET EVENT GUIDE</p>
    <h1 className="text-3xl font-bold">{guide.name}</h1><p>{guide.date} · {guide.time} · {guide.venue}</p>
    <div className="whitespace-pre-wrap">{guide.guide || 'Guide details are coming soon.'}</div>
    {guide.mapUrl && <a className={btn} href={guide.mapUrl} target="_blank" rel="noreferrer">Open venue map</a>}
  </main>;
}

