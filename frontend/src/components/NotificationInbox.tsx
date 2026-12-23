import { useEffect, useState } from 'react';
import { useConvexAuth, useMutation, useQuery } from 'convex/react';
import { makeFunctionReference } from 'convex/server';
import { Bell, BellOff, CalendarDays, Check, CheckCheck, Clock, MapPin, Megaphone, Settings, Ticket, Trash2 } from 'lucide-react';
import { EventPreferences } from './events/EventPreferences';

const ref=(name:string)=>makeFunctionReference(name) as any;
const zone=()=>Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
type Notice={_id:string;title:string;body:string;read:boolean;eventDate:string;eventTime:string;eventName:string;venue:string;type:string;eventAt:number|null;ticketId?:string;inviteToken?:string};
type Filter='All'|'Unread'|'Read';

function dateLabel(date:string) {
  const value=new Date(date+'T12:00:00');
  return Number.isNaN(value.getTime()) ? date : value.toLocaleDateString(undefined,{weekday:'short',month:'short',day:'numeric',year:'numeric'});
}

export function NotificationInbox({onOpenTicket,onOpenActivity}:{onOpenTicket:(id:string)=>boolean;onOpenActivity:()=>void}) {
  const {isAuthenticated}=useConvexAuth();
  const records=useQuery(ref('notifications:list'),isAuthenticated?{}:'skip') as Notice[]|undefined;
  const [now,setNow]=useState(Date.now);
  useEffect(()=>{const timer=window.setInterval(()=>setNow(Date.now()),30000);return()=>window.clearInterval(timer)},[]);
  const localDate=(time:number)=>new Date(time).toLocaleDateString('en-CA');
  const notices=records?.filter(n=>n.eventAt===null || n.eventAt>now).map(n=>{
    if(n.eventAt===null)return n;
    const tomorrow=new Date(now);tomorrow.setDate(tomorrow.getDate()+1);
    const day=localDate(n.eventAt);
    return {...n,title:day===localDate(now)?'Your event is today':day===localDate(tomorrow.getTime())?'Your event is tomorrow':'Event reminder'};
  });
  const key=useQuery(ref('notifications:publicKey')) as string|undefined;
  const configure=useMutation(ref('notifications:configure'));
  const read=useMutation(ref('notifications:read'));
  const readAll=useMutation(ref('notifications:readAll'));
  const remove=useMutation(ref('notifications:remove'));
  const [filter,setFilter]=useState<Filter>('All');
  const [settingsOpen,setSettingsOpen]=useState(false);
  const [device,setDevice]=useState<'checking'|'enabled'|'blocked'|'available'|'unsupported'>('checking');
  const [busy,setBusy]=useState(false),[message,setMessage]=useState('');
  useEffect(()=>{
    if(!isAuthenticated) return;
    let cancelled=false;
    void configure({zone:zone()}).catch(()=>{});
    async function inspect() {
      if(!window.isSecureContext || !('Notification' in window) || !('serviceWorker' in navigator) || !('PushManager' in window)) {
        if(!cancelled)setDevice('unsupported');return;
      }
      if(Notification.permission==='denied'){if(!cancelled)setDevice('blocked');return;}
      try {
        const reg=await navigator.serviceWorker.getRegistration('/notification-worker.js');
        const sub=await reg?.pushManager.getSubscription();
        const json=sub?.toJSON();
        if(Notification.permission==='granted' && json?.endpoint && json.keys?.p256dh && json.keys.auth) {
          await configure({zone:zone(),subscription:{endpoint:json.endpoint,p256dh:json.keys.p256dh,auth:json.keys.auth}});
          if(!cancelled)setDevice('enabled');return;
        }
      } catch { /* A new registration can be attempted by the user. */ }
      if(!cancelled)setDevice('available');
    }
    void inspect();return()=>{cancelled=true};
  },[isAuthenticated,configure]);

  async function toggleDevice() {
    if(busy || device==='blocked' || device==='unsupported') return;
    setBusy(true);setMessage('');
    try {
      if(device==='enabled') {
        const reg=await navigator.serviceWorker.getRegistration('/notification-worker.js');
        const sub=await reg?.pushManager.getSubscription();
        if(sub){await configure({zone:zone(),remove:sub.endpoint});await sub.unsubscribe();}
        setDevice('available');setMessage('Device notifications turned off.');return;
      }
      if(!key) throw Error('Device notifications are not configured yet. Please try again later.');
      const permission=Notification.permission==='default' ? await Notification.requestPermission() : Notification.permission;
      if(permission==='denied'){setDevice('blocked');throw Error('Notifications are blocked. Change permission in your browser’s site settings.');}
      if(permission!=='granted') throw Error('Notification permission was not granted.');
      const raw=atob(key.replace(/-/g,'+').replace(/_/g,'/'));
      const applicationServerKey=Uint8Array.from(raw,c=>c.charCodeAt(0));
      if(applicationServerKey.length!==65 || applicationServerKey[0]!==4) throw Error('The notification key is invalid.');
      await navigator.serviceWorker.register('/notification-worker.js');
      const reg=await navigator.serviceWorker.ready;
      let sub=await reg.pushManager.getSubscription();
      const oldKey=sub?.options.applicationServerKey;
      if(sub && oldKey && (new Uint8Array(oldKey).length!==applicationServerKey.length || new Uint8Array(oldKey).some((v,i)=>v!==applicationServerKey[i]))) {
        await configure({zone:zone(),remove:sub.endpoint});await sub.unsubscribe();sub=null;
      }
      if(!sub) sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey});
      const json=sub.toJSON();
      if(!json.endpoint || !json.keys?.p256dh || !json.keys.auth) throw Error('Could not register this device.');
      await configure({zone:zone(),subscription:{endpoint:json.endpoint,p256dh:json.keys.p256dh,auth:json.keys.auth}});
      setDevice('enabled');setMessage('Device notifications enabled.');
    } catch(e) {
      const detail=e instanceof Error?e.message:'';
      setMessage(/push service|registration failed|subscription failed|abort/i.test(detail)
        ? 'Your browser could not register for push notifications. Check its notification settings and connection, then try again.'
        : detail || 'Could not update device notifications.');
    }
    finally {setBusy(false);}
  }
  async function action(work:()=>Promise<unknown>) {
    try {setMessage('');await work();} catch(e){setMessage(e instanceof Error?e.message:'Could not update notification.');}
  }
  async function open(n:Notice) {
    await action(async()=>{
      if(!n.read) await read({id:n._id});
      if(n.inviteToken){window.location.assign('/i/'+n.inviteToken);return;}
      if(n.ticketId && onOpenTicket(n.ticketId)) return;
      onOpenActivity();
    });
  }
  const unread=notices?.filter(n=>!n.read).length || 0;
  const shown=notices?.filter(n=>filter==='All' || (filter==='Unread' ? !n.read : n.read));
  const deviceText={checking:'Checking this browser…',enabled:'Enabled on this device',blocked:'Blocked in browser settings',available:'Not enabled on this device',unsupported:'This browser does not support device notifications.'}[device];
  return <section className="mx-auto w-full max-w-4xl space-y-6 py-2 sm:py-4">
    <header className="flex items-start gap-4 border-b border-black/10 dark:border-white/10 pb-6">
      <span className="rounded-2xl bg-blue-500/10 p-3 text-blue-600 dark:text-blue-400"><Bell className="h-6 w-6"/></span>
      <div className="min-w-0 flex-1"><p className="text-xs font-semibold uppercase tracking-widest text-blue-600 dark:text-blue-400">Your updates</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">Notification inbox</h1>
        <p className="mt-1 text-sm text-[#646870] dark:text-[#a2a8b4]">Manage reminders and keep up with your events.</p></div>
      <button type="button" aria-label="Notification settings" title="Notification settings" aria-expanded={settingsOpen} aria-controls="notification-settings-panel" onClick={()=>setSettingsOpen(v=>!v)}
        className={'flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border transition-colors focus-visible:outline-2 focus-visible:outline-blue-500 '+(settingsOpen?'border-blue-500/40 bg-blue-500/10 text-blue-600 dark:text-blue-400':'border-black/10 dark:border-white/15 hover:bg-black/5 dark:hover:bg-white/10')}><Settings className="h-5 w-5"/></button>
    </header>
    <button type="button" onClick={onOpenActivity} className="flex w-full items-center justify-between rounded-2xl border border-black/10 px-4 py-3 text-left text-sm font-semibold hover:bg-black/5 dark:border-white/10 dark:hover:bg-white/5">
      <span>Activity Centre <span className="ml-1 font-normal opacity-65">· History and moments</span></span><span className="text-blue-600 dark:text-blue-400">Open →</span>
    </button>
    {message && <p role="status" className="rounded-xl border border-blue-500/20 bg-blue-500/10 p-3 text-sm">{message}</p>}
    {settingsOpen && <div id="notification-settings-panel" className="grid gap-5 lg:grid-cols-2 lg:items-start">
      <EventPreferences/>
      <section className="self-start rounded-2xl border border-black/10 dark:border-white/10 bg-white dark:bg-[#15181e] p-5 sm:p-6">
        <span className="inline-flex rounded-xl bg-blue-500/10 p-2.5 text-blue-600 dark:text-blue-400"><Bell className="h-5 w-5"/></span>
        <h2 className="mt-3 text-lg font-semibold">Device notifications</h2>
        <p className="mt-1 text-sm text-[#646870] dark:text-[#a2a8b4]">{deviceText}</p>
        {device==='blocked' && <p className="mt-2 text-sm">Change notification permission in your browser’s site settings.</p>}
        {(device==='available'||device==='enabled') && <button disabled={busy} onClick={()=>void toggleDevice()} className="mt-4 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50">{busy?'Updating…':device==='enabled'?'Turn off device notifications':'Enable device notifications'}</button>}
      </section>
    </div>}
    <section className="space-y-4">
      <header className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-xl font-bold">Notifications</h2><p className="text-xs opacity-70">{unread} unread</p></div>
        <button disabled={!unread || busy} onClick={()=>void action(async()=>{while(await readAll({})===100) { /* Process the next batch. */ }})} className="inline-flex items-center gap-2 rounded-xl border border-black/10 dark:border-white/15 px-3 py-2 text-sm font-semibold text-blue-600 dark:text-blue-400 disabled:opacity-45"><CheckCheck className="h-4 w-4"/>Mark all as read</button></header>
      <div role="group" aria-label="Filter notifications" className="inline-flex gap-1 rounded-xl bg-black/5 dark:bg-white/10 p-1">
        {(['All','Unread','Read'] as const).map(f=><button key={f} aria-pressed={filter===f} onClick={()=>setFilter(f)} className={'rounded-lg px-4 py-2 text-sm font-medium '+(filter===f?'bg-white dark:bg-[#262c37] shadow-sm':'opacity-70')}>{f}</button>)}
      </div>
      {!shown ? <p className="text-sm opacity-70">Loading notifications…</p> : shown.length===0 ?
        <div className="rounded-2xl border border-dashed border-black/15 dark:border-white/15 p-8 text-center"><BellOff className="mx-auto h-6 w-6 text-blue-600"/><p className="mt-3 font-semibold">No {filter==='All'?'notifications':filter.toLowerCase()+' notifications'} yet</p><p className="mt-1 text-sm opacity-70">Your event updates will appear here.</p></div> :
        <div className="space-y-3">{shown.map(n=>{
          const Icon=n.type==='experience'?Megaphone:n.type==='eventDay'?Ticket:CalendarDays;
          return <article key={n._id} className={'overflow-hidden rounded-2xl border bg-white dark:bg-[#15181e] transition-colors hover:border-blue-500/50 '+(!n.read?'border-blue-500/35':'border-black/10 dark:border-white/10')}>
            <button onClick={()=>void open(n)} className="flex w-full items-start gap-3 p-4 text-left sm:p-5">
              <span className="rounded-xl bg-blue-500/10 p-2.5 text-blue-600 dark:text-blue-400"><Icon className="h-5 w-5"/></span>
              <span className="min-w-0 flex-1"><span className="flex flex-wrap items-center gap-2"><strong className="text-base">{n.title}</strong><span className="rounded-full bg-blue-500/10 px-2 py-0.5 text-xs text-blue-600 dark:text-blue-400">{n.type==='dayBefore'?'Day before':n.type==='eventDay'?'Event day':'Event update'}</span></span>
                <span className="mt-1 block font-medium">{n.eventName}</span>
                <span className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-[#646870] dark:text-[#a2a8b4]">
                  {n.venue && <span className="inline-flex items-center gap-1"><MapPin className="h-3.5 w-3.5"/>{n.venue}</span>}
                  <span className="inline-flex items-center gap-1"><CalendarDays className="h-3.5 w-3.5"/>{dateLabel(n.eventDate)}</span>
                  {n.eventTime && <span className="inline-flex items-center gap-1"><Clock className="h-3.5 w-3.5"/>{n.eventTime}</span>}
                </span></span>
              {!n.read && <span aria-label="Unread" className="mt-2 h-2.5 w-2.5 shrink-0 rounded-full bg-blue-500"/>}
            </button>
            <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-black/5 dark:border-white/10 px-4 py-2 text-xs sm:px-5"><span className="opacity-70">{n.read?'Read':'Unread'}</span>
              <div className="flex gap-3">{!n.read && <button onClick={()=>void action(()=>read({id:n._id}))} className="inline-flex items-center gap-1 py-1 text-blue-600 dark:text-blue-400"><Check className="h-3.5 w-3.5"/>Mark as read</button>}
                <button onClick={()=>void action(()=>remove({id:n._id}))} className="inline-flex items-center gap-1 py-1 text-[#646870] hover:text-red-500 dark:text-[#a2a8b4]"><Trash2 className="h-3.5 w-3.5"/>Delete</button></div>
            </footer>
          </article>;
        })}</div>}
    </section>
  </section>;
}
