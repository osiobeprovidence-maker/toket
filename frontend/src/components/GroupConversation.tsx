import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { useConvex, useMutation, useQuery } from 'convex/react';
import { makeFunctionReference } from 'convex/server';
import { ArrowLeft, Battery, Check, Copy, ImagePlus, MapPin, MessageCircle, Navigation, Send, Share2, Smile, UsersRound, X } from 'lucide-react';
import { GroupMap } from './GroupMap';
import { GroupInvitePeople } from './GroupInvitePeople';

const ref=(name:string)=>makeFunctionReference(name) as any;
const btn='rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50';
const line='rounded-xl border border-black/10 px-3 py-2 text-sm dark:border-white/15';
const input='w-full rounded-xl border border-black/15 bg-transparent px-3 py-2.5 text-sm dark:border-white/15';
const commands=[
  ['circle','View group coordination'],['status','Post a short update'],['battery','Share your battery percentage'],
  ['location','Share your location for a limited time'],['midpoint','Suggest a meeting point'],
  ['meetup','Schedule a meetup'],['help','Show available commands']
] as const;
type Group={_id:string;name:string;description:string;owner:string;role:string;memberCount:number;avatarUrl?:string|null;createdAt:number;discoverable:boolean;allowInvites:boolean;coordinationEnabled?:boolean};
type Member={owner:string;name:string;role:string;isMe:boolean;canShareLocation?:boolean;batteryPct?:number;status:string;statusAt?:number|null;location?:{lat:number;lon:number;updatedAt:number;expiresAt:number;live:boolean}|null;resources:{_id:string;name:string;available:boolean}[]};
type Point={_id:string;name:string;description:string;lat:number;lon:number;createdBy:string;meetAt?:number};
type Msg={_id:string;_creationTime:number;owner:string;authorName:string;text:string;createdAt:number;meetingPointId?:string;mediaType?:'image'|'video'|'file';mediaUrl?:string|null;storageId?:string;fileName?:string;replyTo?:string;forwarded?:boolean;reactions?:{owner:string;emoji:string}[]};
type Live={circle:Group;members:Member[];points:Point[];messages:Msg[]};
type Panel='info'|'invite'|'help'|'circle'|'battery'|'location'|'status'|'midpoint'|'meetup'|'map'|'coordination'|'forward'|'emoji'|null;
const date=(n:number)=>new Date(n).toLocaleString();
function Avatar({name,src}:{name:string;src?:string|null}){
  return <span className="grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-full bg-blue-600/10 font-semibold text-blue-600">{src?<img src={src} alt="" className="h-full w-full object-cover"/>:name.slice(0,1).toUpperCase()}</span>;
}
function Sheet({title,close,children}:{title:string;close:()=>void;children:ReactNode}){
  return <div className="absolute inset-0 z-30 flex items-end justify-center bg-black/45 sm:items-center sm:p-4" onClick={close}>
    <section role="dialog" aria-modal="true" aria-label={title} onClick={e=>e.stopPropagation()} className={`max-h-full w-full max-w-lg overflow-y-auto bg-white p-5 shadow-xl dark:bg-[#171b23] sm:rounded-3xl ${title==='Group info'||title==='Invite members'?'h-full rounded-none sm:h-auto':'rounded-t-3xl'}`}>
      <header className="mb-4 flex items-center justify-between gap-3"><h2 className="text-xl font-bold">{title}</h2><button onClick={close} aria-label="Close" className={line}><X size={18}/></button></header>{children}
    </section>
  </div>;
}
export function CircleConversation({circle,onBack}:{circle:Group;onBack:()=>void}){
  const convex=useConvex();
  const data=useQuery(ref('circles:live'),{circleId:circle._id}) as Live|undefined;
  const extra=useQuery(ref('groupConversation:details'),{circleId:circle._id}) as {avatars:Record<string,string|null>;images:Record<string,string|null>;readerTimes:{owner:string;at:number}[]}|undefined;
  const groups=useQuery(ref('circles:myCircles')) as Group[]|undefined;
  const send=useMutation(ref('groupConversation:send')),react=useMutation(ref('groupConversation:react'));
  const update=useMutation(ref('groupConversation:updateInfo')),role=useMutation(ref('groupConversation:setRole'));
  const point=useMutation(ref('groupConversation:addPoint')),editPoint=useMutation(ref('groupConversation:updatePoint')),removePoint=useMutation(ref('circles:deletePoint'));
  const locationUpdate=useMutation(ref('circles:setLocation')),battery=useMutation(ref('circles:setBattery')),status=useMutation(ref('circles:setStatus'));
  const invite=useMutation(ref('circles:createInvitation')),manage=useMutation(ref('circles:manage')),settings=useMutation(ref('circles:updateSettings'));
  const locationPermission=useMutation(ref('circles:setMemberLocationPermission')),activate=useMutation(ref('circles:activateCoordination'));
  const resource=useMutation(ref('circles:saveResource')),deleteResource=useMutation(ref('circles:deleteResource')),uploadUrl=useMutation(ref('chats:uploadUrl'));
  const markRead=useMutation(ref('circles:markRead'));
  const [panel,setPanel]=useState<Panel>(null),[draft,setDraft]=useState(''),[file,setFile]=useState<File|null>(null);
  const [reply,setReply]=useState<Msg|null>(null),[action,setAction]=useState<Msg|null>(null),[forward,setForward]=useState<Msg|null>(null);
  const [error,setError]=useState(''),[busy,setBusy]=useState(false),[inviteCode,setInviteCode]=useState('');
  const [name,setName]=useState(''),[description,setDescription]=useState(''),[picture,setPicture]=useState<File|null>(null);
  const [value,setValue]=useState(''),[coords,setCoords]=useState(''),[when,setWhen]=useState(''),[pointFile,setPointFile]=useState<File|null>(null),[editing,setEditing]=useState<string|null>(null);
  const [duration,setDuration]=useState(60),[mapTarget,setMapTarget]=useState<{lat:number;lon:number;name:string;at?:number}|null>(null);
  const [sharing,setSharing]=useState(false),[expires,setExpires]=useState(0),[pinIndex,setPinIndex]=useState(0),[expanded,setExpanded]=useState(false);
  const [now,setNow]=useState(Date.now);
  useEffect(()=>{const timer=window.setInterval(()=>setNow(Date.now()),30000);return()=>window.clearInterval(timer)},[]);
  const scroll=useRef<HTMLDivElement>(null),nearBottom=useRef(true),composer=useRef<HTMLInputElement>(null);
  const [older,setOlder]=useState<Msg[]>([]),[hasOlder,setHasOlder]=useState(true);
  const restoreHeight=useRef<number|null>(null);
  async function loadOlder(){const first=older[0]||data?.messages[0];if(!first)return;
    await run(async()=>{const rows=await convex.query(ref('groupConversation:olderMessages'),{circleId:circle._id,before:first._creationTime}) as Msg[];
      restoreHeight.current=scroll.current?.scrollHeight??null;nearBottom.current=false;setOlder(old=>[...rows,...old]);setHasOlder(rows.length===50);
    });
  }
  useLayoutEffect(()=>{if(restoreHeight.current!==null&&scroll.current){scroll.current.scrollTop+=scroll.current.scrollHeight-restoreHeight.current;restoreHeight.current=null}},[older]);
  const members=data?.members||[],me=members.find(m=>m.isMe),admin=me?.role==='owner'||me?.role==='admin';
  const group=data?.circle||circle;
  async function run(fn:()=>Promise<void>){setBusy(true);setError('');try{await fn()}catch(e){setError(e instanceof Error?e.message:'Could not complete the action.')}finally{setBusy(false)}}
  function open(p:Panel){setError('');setAction(null);setValue('');setCoords('');setWhen('');setPointFile(null);setEditing(null);setPanel(p);setDraft('');if(p==='midpoint'||p==='meetup'){setName('');setDescription('')}if(p==='info'){setName(group.name);setDescription(group.description);setPicture(null)}}
  function close(){setPanel(null);setAction(null);setError('')}
  async function upload(f:File){if(f.size>20*1024*1024)throw new Error('Choose a file under 20 MB.');const url=await uploadUrl({});const res=await fetch(url,{method:'POST',headers:{'Content-Type':f.type},body:f});if(!res.ok)throw new Error('Upload failed.');return (await res.json()).storageId as string}
  async function submitMessage(){await run(async()=>{
    if(draft.startsWith('/')&&!file){const [cmd,...parts]=draft.trim().split(/\s+/);const arg=parts.join(' ');
      const p=cmd.slice(1) as Panel;if(!commands.some(c=>c[0]===p))throw new Error('Unknown command. Use /help.');
      if(p==='battery'&&arg){const n=Number(arg);if(!Number.isInteger(n)||n<0||n>100)throw new Error('Enter a percentage from 0 to 100.');await battery({circleId:circle._id,batteryPct:n});setDraft('');return;}
      open(p);if(p==='midpoint'||p==='meetup')setName(arg);else setValue(arg);return;
    }
    if(!draft.trim()&&!file)return;
    const storageId=file?await upload(file):undefined;
    await send({circleId:circle._id,text:draft, ...(reply?{replyTo:reply._id}:{}),...(storageId?{storageId,mediaType:file!.type.startsWith('video/')?'video':file!.type.startsWith('image/')?'image':'file',fileName:file!.name.slice(0,150)}:{})});
    setDraft('');setFile(null);setReply(null);nearBottom.current=true;
  })}
  useEffect(()=>{if(nearBottom.current&&scroll.current)scroll.current.scrollTop=scroll.current.scrollHeight},[data?.messages.length]);
  useEffect(()=>{void markRead({circleId:circle._id}).catch(()=>{})},[circle._id,data?.messages.length,markRead]);
  useEffect(()=>{
    if(!sharing||!expires)return;
    const timer=window.setInterval(()=>{
      if(Date.now()>=expires){setSharing(false);return;}
      navigator.geolocation.getCurrentPosition(p=>{void locationUpdate({circleId:circle._id,enabled:true,lat:p.coords.latitude,lon:p.coords.longitude,accuracy:p.coords.accuracy,durationMinutes:duration}).catch(()=>{})},()=>{},{maximumAge:30000,timeout:10000});
    },30000);return()=>window.clearInterval(timer);
  },[sharing,expires,circle._id,duration,locationUpdate]);
  async function shareLocation(){await run(async()=>{
    const pos=await new Promise<GeolocationPosition>((resolve,reject)=>navigator.geolocation.getCurrentPosition(resolve,reject,{timeout:15000,maximumAge:0}));
    await locationUpdate({circleId:circle._id,enabled:true,lat:pos.coords.latitude,lon:pos.coords.longitude,accuracy:pos.coords.accuracy,durationMinutes:duration});
    setSharing(true);setExpires(Date.now()+duration*60000);close();
  })}
  function showMap(lat:number,lon:number,name:string,at?:number){setMapTarget({lat,lon,name,at});setPanel('map')}
  async function saveCommand(){await run(async()=>{
    if(panel==='battery'){const n=Number(value);if(!value.trim()||!Number.isInteger(n)||n<0||n>100)throw new Error('Enter a percentage from 0 to 100.');await battery({circleId:circle._id,batteryPct:n})}
    if(panel==='status'){if(!value.trim())throw new Error('Enter a status.');await status({circleId:circle._id,text:value})}
    if(panel==='midpoint'||panel==='meetup'){
      const pair=coords.split(',').map(s=>Number(s.trim()));if(pair.length!==2||coords.split(',').some(s=>!s.trim())||!pair.every(Number.isFinite)||Math.abs(pair[0])>90||Math.abs(pair[1])>180||!name.trim())throw new Error('Enter a name and valid latitude, longitude.');
      if(panel==='meetup'&&!when)throw new Error('Choose a meetup time.');
      const imageStorageId=pointFile?await upload(pointFile):undefined;
      if(editing)await editPoint({id:editing,name,description,lat:pair[0],lon:pair[1],...(imageStorageId?{imageStorageId}:{}),...(when?{meetAt:new Date(when).getTime()}:{})});
      else await point({circleId:circle._id,name,description,lat:pair[0],lon:pair[1],...(imageStorageId?{imageStorageId}:{}),...(when?{meetAt:new Date(when).getTime()}:{})});
    }
    close();
  })}
  function command(p:Panel,arg=''){open(p);setValue(arg);setName('');setDescription('')}
  async function createInvite(){await run(async()=>{const code=await invite({circleId:circle._id});setInviteCode(code);setPanel('invite')})}
  const inviteLink=inviteCode?`${location.origin}/circles?join=${inviteCode}`:'';
  const pins:{key:string;label:string;detail:string;action:()=>void;kind:string}[]=[];
  for(const m of members){
    if(m.location){const l=m.location;pins.push({key:'loc'+m.owner,label:m.name+' shared a location',detail:(l.live&&l.expiresAt>now?'Updated ':'Last shared ')+date(l.updatedAt),kind:'location',action:()=>showMap(l.lat,l.lon,m.name,l.updatedAt)})}
    if(m.batteryPct!==undefined)pins.push({key:'bat'+m.owner,label:m.name+' · '+m.batteryPct+'% battery',detail:'Reported by member',kind:'battery',action:()=>setPanel('coordination')});
    if(m.status)pins.push({key:'status'+m.owner,label:m.name+' · '+m.status,detail:m.statusAt?date(m.statusAt):'Group update',kind:'status',action:()=>setPanel('coordination')});
  }
  for(const p of data?.points||[])if(!p || !('expiresAt' in p) || !(p as any).expiresAt || (p as any).expiresAt>Date.now())
    pins.push({key:p._id,label:p.name,detail:p.meetAt?'Meetup · '+date(p.meetAt):'Meeting point',kind:'point',action:()=>showMap(p.lat,p.lon,p.name)});
  const filtered=draft.startsWith('/')&&!draft.includes(' ')?commands.filter(c=>c[0].startsWith(draft.slice(1).toLowerCase())):[];
  const pin=pins[pinIndex%Math.max(pins.length,1)];
  const mapPins=[...members.flatMap(m=>m.location?[{id:'loc'+m.owner,name:m.name,lat:m.location.lat,lon:m.location.lon,stale:!m.location.live||m.location.expiresAt<=now}]:[]),...(data?.points||[]).map(p=>({id:p._id,name:p.name,lat:p.lat,lon:p.lon}))];
  return <main className="relative flex h-full min-h-0 w-full flex-col overflow-hidden bg-white dark:bg-[#0d0f13]">
    <header className="flex shrink-0 items-center gap-2 border-b border-black/10 px-3 py-3 dark:border-white/10 sm:px-5">
      <button aria-label="Back to conversations" onClick={onBack} className={line}><ArrowLeft size={19}/></button>
      <button onClick={()=>open('info')} className="flex min-w-0 flex-1 items-center gap-3 text-left"><Avatar name={group.name} src={group.avatarUrl}/><span className="min-w-0"><strong className="block truncate">{group.name}</strong><small className="opacity-60">{data?members.length:circle.memberCount} members</small></span></button>
      <button aria-label="Invite members" onClick={()=>{setInviteCode('');setPanel('invite')}} className={line}><Share2 size={18}/></button>
    </header>
    {!!pins.length&&pin&&<div className="shrink-0 border-b border-blue-500/15 bg-blue-500/[.05] px-3 py-2 dark:bg-blue-500/10">
      <div className="flex items-center gap-2"><button onClick={pin.action} className="flex min-w-0 flex-1 items-center gap-2 text-left"><span className="rounded-lg bg-blue-500/10 p-2 text-blue-600">{pin.kind==='battery'?<Battery size={16}/>:pin.kind==='status'?<MessageCircle size={16}/>:<MapPin size={16}/>}</span><span className="min-w-0"><strong className="block truncate text-sm">{pin.label}</strong><small className="block truncate opacity-65">{pin.detail}</small></span></button>
      {pins.length>1&&<button className={line} onClick={()=>setPinIndex(i=>(i+1)%pins.length)}>Next {pinIndex%pins.length+1}/{pins.length}</button>}
      <button className={line} onClick={()=>setExpanded(v=>!v)}>{expanded?'Collapse':'Pins'}</button></div>
      {pin.kind==='location'&&(()=>{const l=members.find(m=>'loc'+m.owner===pin.key)?.location;return l?<button onClick={pin.action} className="mt-2 block w-full overflow-hidden rounded-lg" aria-label="Expand location map"><iframe title="Shared location preview" tabIndex={-1} className="pointer-events-none h-16 w-full border-0" loading="lazy" src={`https://maps.google.com/maps?q=${l.lat},${l.lon}&z=14&output=embed`}/></button>:null})()}
      {pin.kind==='point'&&extra?.images[pin.key]&&<button onClick={pin.action} className="mt-2"><img src={extra.images[pin.key]!} alt="Meeting point" className="h-12 w-20 rounded-lg object-cover"/></button>}
      {expanded&&<div className="mt-2 max-h-40 space-y-1 overflow-y-auto">{pins.map(p=><button key={p.key} onClick={p.action} className="block w-full rounded-lg px-3 py-2 text-left text-sm hover:bg-blue-500/10">{p.label} · {p.detail}</button>)}</div>}
    </div>}
    <div ref={scroll} onScroll={()=>{const el=scroll.current;if(el)nearBottom.current=el.scrollHeight-el.scrollTop-el.clientHeight<80}} className="min-h-0 flex-1 space-y-3 overflow-y-auto px-3 py-4 sm:px-6">
      {!data&&<p className="text-sm opacity-60">Loading conversation…</p>}
      {hasOlder&&((data?.messages.length||0)>=100||older.length>0)&&<button disabled={busy} className={line+' mx-auto block'} onClick={()=>void loadOlder()}>Load earlier messages</button>}
      {data?.messages.length===0&&<p className="py-12 text-center text-sm opacity-60">Start the group conversation.</p>}
      {[...older.filter(m=>!data?.messages.some(n=>n._id===m._id)),...(data?.messages||[])].map(m=>{const own=m.owner===me?.owner;const parent=[...older,...(data?.messages||[])].find(x=>x._id===m.replyTo);return <div key={m._id} className={'flex items-end gap-2 '+(own?'justify-end':'justify-start')}>
        {!own&&<Avatar name={m.authorName} src={extra?.avatars[m.owner]}/>}
        <article className={'max-w-[85%] rounded-2xl px-3 py-2 text-sm sm:max-w-[72%] '+(own?'bg-blue-600 text-white':'bg-black/[.045] dark:bg-white/[.08]')}>
          {!own&&<strong className="block text-xs text-blue-600 dark:text-blue-300">{m.authorName}</strong>}
          {m.forwarded&&<small className="block italic opacity-70">Forwarded</small>}
          {parent&&<p className="mb-1 rounded-lg border-l-2 border-blue-400 bg-black/10 px-2 py-1 text-xs">{parent.authorName}: {parent.text||'Media'}</p>}
          {m.mediaUrl&&m.mediaType==='image'&&<img src={m.mediaUrl} alt="Shared image" className="mb-1 max-h-64 rounded-xl object-contain"/>}
          {m.mediaUrl&&m.mediaType==='video'&&<video src={m.mediaUrl} controls className="mb-1 max-h-64 rounded-xl"/>}
          {m.mediaUrl&&m.mediaType==='file'&&<a href={m.mediaUrl} download={m.fileName||'attachment'} target="_blank" rel="noreferrer" className="mb-1 block underline">{m.fileName||'Download attachment'}</a>}
          <p className="whitespace-pre-wrap break-words">{m.text}</p>
          {m.meetingPointId&&(()=>{const p=data?.points.find(p=>p._id===m.meetingPointId);return p?<button className="mt-2 flex items-center gap-1 text-xs underline" onClick={()=>showMap(p.lat,p.lon,p.name)}><MapPin size={14}/> View meeting point</button>:null})()}
          <div className="mt-1 flex items-center justify-end gap-2"><small className="text-[10px] opacity-70">{new Date(m.createdAt).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})}</small>{own&&<span aria-label={extra?.readerTimes.some(r=>r.owner!==m.owner&&r.at>=m.createdAt)?'Read by a member':'Sent'} className="text-xs">{extra?.readerTimes.some(r=>r.owner!==m.owner&&r.at>=m.createdAt)?'✓✓':'✓'}</span>}<button aria-label="Message actions" onClick={()=>setAction(m)} className="text-xs opacity-70">•••</button></div>
          {!!m.reactions?.length&&<div className="mt-1 text-xs">{[...new Set(m.reactions.map(r=>r.emoji))].map(e=><span key={e} className="mr-1 rounded-full bg-black/10 px-1">{e} {m.reactions!.filter(r=>r.emoji===e).length}</span>)}</div>}
        </article></div>})}
    </div>
    <div className="relative shrink-0 border-t border-black/10 p-3 dark:border-white/10">
      {filtered.length>0&&<div className="absolute inset-x-3 bottom-full z-10 max-h-60 overflow-y-auto rounded-2xl border bg-white p-1 shadow-lg dark:border-white/10 dark:bg-[#191d25]">{filtered.map(([cmd,desc])=><button key={cmd} onClick={()=>command(cmd as Panel)} className="block w-full rounded-xl px-3 py-2 text-left text-sm hover:bg-blue-500/10"><strong className="text-blue-600">/{cmd}</strong> <span className="opacity-65">{desc}</span></button>)}</div>}
      {reply&&<div className="mb-2 flex items-center justify-between rounded-xl bg-blue-500/10 px-3 py-2 text-xs"><span className="truncate">Replying to {reply.authorName}: {reply.text||'Media'}</span><button onClick={()=>setReply(null)} aria-label="Cancel reply"><X size={16}/></button></div>}
      {file&&<div className="mb-2 flex items-center gap-2 text-xs">{file.name}<button onClick={()=>setFile(null)} aria-label="Remove attachment"><X size={16}/></button></div>}
      <div className="flex items-center gap-2">
        <label title="Attach a file" className={line+' cursor-pointer'}><ImagePlus size={19}/><input type="file" className="sr-only" onChange={e=>{setFile(e.target.files?.[0]||null);e.currentTarget.value=''}}/></label>
        <input ref={composer} value={draft} onChange={e=>setDraft(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'&&!e.nativeEvent.isComposing){e.preventDefault();void submitMessage()}}} placeholder="Message or /command" className={input+' min-w-0 flex-1'}/>
        <button aria-label="Emoji" className={line} onClick={()=>setPanel('emoji')}><Smile size={19}/></button>
        <button aria-label="Send message" className={btn} disabled={busy||(!draft.trim()&&!file)} onClick={()=>void submitMessage()}><Send size={18}/></button>
      </div>
    </div>
    {error&&!panel&&!action&&<p role="alert" className="absolute bottom-20 left-4 right-4 rounded-xl bg-red-100 p-3 text-sm text-red-800">{error}</p>}
    {action&&<Sheet title="Message actions" close={()=>setAction(null)}><div className="flex flex-wrap gap-2">{['👍','❤️','😂','🎉','🙏'].map(e=><button key={e} className={line} onClick={()=>void run(async()=>{await react({circleId:circle._id,messageId:action._id,emoji:e});setAction(null)})}>{e}</button>)}</div>
      <button className={line+' mt-3 w-full'} onClick={()=>{setReply(action);setAction(null);composer.current?.focus()}}>Reply</button>
      <button className={line+' mt-2 w-full'} onClick={()=>{setForward(action);setAction(null);setPanel('forward')}}>Forward</button></Sheet>}
    {panel&&<Sheet title={panel==='info'?'Group info':panel==='map'?mapTarget?.name||'Map':panel==='midpoint'?'Meeting point':panel==='meetup'?'Create meetup':panel==='invite'?'Invite members':panel==='coordination'?'Group coordination':panel==='emoji'?'Emoji':panel==='forward'?'Forward to group':panel==='help'?'Command help':panel[0].toUpperCase()+panel.slice(1)} close={close}>
      {error&&<p role="alert" className="mb-3 rounded-xl bg-red-500/10 p-3 text-sm text-red-600">{error}</p>}
      {panel==='info'&&<div className="space-y-4">
        <div className="flex items-center gap-3"><Avatar name={group.name} src={group.avatarUrl}/><div><strong>{group.name}</strong><p className="text-sm opacity-65">{group.description||'No description yet'}</p><small className="opacity-55">Created {date(group.createdAt)}</small></div></div>
        {admin&&<form className="space-y-2" onSubmit={e=>{e.preventDefault();void run(async()=>{const id=picture?await upload(picture):undefined;await update({circleId:circle._id,name,description,...(id?{avatarStorageId:id}:{})});setPicture(null);close()})}}>
          <input className={input} value={name} onChange={e=>setName(e.target.value)} maxLength={60} aria-label="Group name"/>
          <textarea className={input} value={description} onChange={e=>setDescription(e.target.value)} maxLength={500} aria-label="Group description"/>
          <input type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>setPicture(e.target.files?.[0]||null)} className="text-sm"/>
          <button className={btn} disabled={busy}>Save group info</button>
        </form>}
        {(admin||group.allowInvites)&&<button className={btn} onClick={()=>{setInviteCode('');setPanel('invite')}}>Invite members</button>}
        <h3 className="font-bold">Members · {members.length}</h3>
        {(['owner','admin','member'] as const).map(r=><div key={r}>{members.filter(m=>m.role===r).map(m=><div key={m.owner} className="flex flex-wrap items-center gap-2 border-b border-black/10 py-2 dark:border-white/10">
          <Avatar name={m.name} src={extra?.avatars[m.owner]}/><span className="min-w-0 flex-1"><strong className="block text-sm">{m.name}{m.isMe?' (you)':''}</strong><small className="capitalize opacity-60">{r}</small></span>
          {me?.role==='owner'&&!m.isMe&&<button className={line} onClick={()=>void run(async()=>{await role({circleId:circle._id,owner:m.owner,role:r==='admin'?'member':'admin'})})}>{r==='admin'?'Make member':'Make admin'}</button>}
          {admin&&!m.isMe&&r!=='owner'&&<button className="text-xs text-red-600" onClick={()=>void run(async()=>{await manage({circleId:circle._id,action:'remove',target:m.owner})})}>Remove</button>}
          {me?.role==='owner'&&!m.isMe&&<><label className="text-xs"><input type="checkbox" checked={m.canShareLocation!==false} onChange={e=>void run(async()=>{await locationPermission({circleId:circle._id,owner:m.owner,allowed:e.target.checked})})}/> Location</label><button className="text-xs text-blue-600" onClick={()=>void run(async()=>{await manage({circleId:circle._id,action:'transfer',target:m.owner});close()})}>Transfer ownership</button></>}
        </div>)}</div>)}
        {admin&&<div className="space-y-2"><h3 className="font-semibold">Group settings</h3>
          <label className="block text-sm"><input type="checkbox" checked={group.allowInvites} onChange={e=>void run(async()=>{await settings({circleId:circle._id,allowInvites:e.target.checked,discoverable:group.discoverable})})}/> Members can invite</label>
          <label className="block text-sm"><input type="checkbox" checked={group.discoverable} onChange={e=>void run(async()=>{await settings({circleId:circle._id,allowInvites:group.allowInvites,discoverable:e.target.checked})})}/> Discoverable</label>
          {group.coordinationEnabled===false&&<button className={line} onClick={()=>void run(async()=>{await activate({circleId:circle._id})})}>Enable coordination</button>}
        </div>}
        {me?.role!=='owner'&&<button className="text-sm text-red-600" onClick={()=>void run(async()=>{await manage({circleId:circle._id,action:'leave'});close();onBack()})}>Leave group</button>}
      </div>}
      {panel==='invite'&&<div className="space-y-4">
        {(admin||group.allowInvites)&&<GroupInvitePeople circleId={circle._id} memberOwners={members.map(m=>m.owner)}/>}
        <div className="space-y-2 border-t border-black/10 pt-3 dark:border-white/10"><p className="text-sm font-semibold">Invite with a link</p>{!inviteCode?<button disabled={busy} className={line} onClick={()=>void createInvite()}>Create invitation link</button>:<>
        <input readOnly className={input} value={inviteLink}/><button className={btn} onClick={()=>void navigator.clipboard.writeText(inviteLink).then(()=>setError('Link copied.'))}><Copy className="mr-2 inline" size={16}/>Copy link</button>
        {navigator.share&&<button className={line} onClick={()=>void navigator.share({title:group.name,url:inviteLink}).catch(()=>{})}>Share</button>}</>}</div></div>}
      {panel==='help'&&<div className="space-y-2">{commands.map(([c,d])=><button key={c} className={line+' block w-full text-left'} onClick={()=>command(c as Panel)}><strong>/{c}</strong> · {d}</button>)}</div>}
      {panel==='emoji'&&<div className="flex flex-wrap gap-2">{['😀','😂','❤️','👍','🎉','🙏','🔥','😊'].map(e=><button key={e} className={line+' text-xl'} onClick={()=>{setDraft(d=>d+e);close();composer.current?.focus()}}>{e}</button>)}</div>}
      {panel==='forward'&&<div className="space-y-2">{groups?.map(g=><button disabled={busy} key={g._id} className={line+' block w-full text-left'} onClick={()=>void run(async()=>{if(!forward)return;await send({circleId:g._id,text:forward.text,forwarded:true,...(forward.storageId&&forward.mediaType?{storageId:forward.storageId,mediaType:forward.mediaType,fileName:forward.fileName}:{})});close()})}>{g.name}</button>)}</div>}
      {(panel==='battery'||panel==='status')&&<form className="space-y-3" onSubmit={e=>{e.preventDefault();void saveCommand()}}><input className={input} type={panel==='battery'?'number':'text'} min={0} max={100} value={value} onChange={e=>setValue(e.target.value)} placeholder={panel==='battery'?'Battery percentage':'Your status update'}/><p className="text-xs opacity-65">{panel==='battery'?'Enter your actual device percentage.':''}</p><button className={btn} disabled={busy}>Save update</button>{panel==='battery'&&<button type="button" className={line} onClick={()=>void run(async()=>{await battery({circleId:circle._id,batteryPct:null});close()})}>Clear battery</button>}</form>}
      {panel==='location'&&<div className="space-y-3"><p className="text-sm opacity-70">Share your device location with this group while this conversation is open.</p>
        <select className={input} value={duration} onChange={e=>setDuration(Number(e.target.value))}><option value={15}>15 minutes</option><option value={60}>1 hour</option><option value={240}>4 hours</option></select>
        <button disabled={busy||me?.canShareLocation===false} className={btn} onClick={()=>void shareLocation()}>Share my location</button>
        {me?.location&&<button className={line} onClick={()=>void run(async()=>{setSharing(false);await locationUpdate({circleId:circle._id,enabled:false});close()})}>Stop sharing</button>}</div>}
      {(panel==='midpoint'||panel==='meetup')&&<form className="space-y-3" onSubmit={e=>{e.preventDefault();void saveCommand()}}>
        <input className={input} value={name} onChange={e=>setName(e.target.value)} placeholder="Meeting point name"/>
        <input className={input} value={coords} onChange={e=>setCoords(e.target.value)} placeholder="Latitude, longitude"/>
        <button type="button" className={line} onClick={()=>navigator.geolocation.getCurrentPosition(p=>setCoords(p.coords.latitude+', '+p.coords.longitude),e=>setError(e.message))}>Use my current coordinates</button>
        <textarea className={input} value={description} onChange={e=>setDescription(e.target.value)} placeholder="Description or instructions"/>
        {panel==='meetup'&&<input type="datetime-local" className={input} value={when} onChange={e=>setWhen(e.target.value)}/>}
        <input type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>setPointFile(e.target.files?.[0]||null)} className="text-sm"/>
        <button className={btn} disabled={busy}>Pin {panel==='meetup'?'meetup':'meeting point'}</button>
      </form>}
      {panel==='map'&&mapTarget&&<div className="space-y-3">
        <GroupMap center={mapTarget} pins={mapPins} onSelect={p=>setMapTarget(p)}/>
        <div className="max-h-32 space-y-1 overflow-y-auto">{mapPins.map(p=><button key={p.id} className={line+' block w-full text-left'} onClick={()=>setMapTarget(p)}>{p.name}{'stale' in p&&p.stale?' · Last shared':''}</button>)}</div>
        {mapTarget.at&&<p className="text-xs opacity-65">Last updated {date(mapTarget.at)}</p>}
        {(data?.points||[]).filter(p=>p.name===mapTarget.name).map(p=><div key={p._id}>{extra?.images[p._id]&&<img src={extra.images[p._id]!} alt="Meeting point" className="max-h-40 rounded-xl"/>}<p className="text-sm">{p.description}</p>
          {(p.createdBy===me?.owner||admin)&&<><button className={line} onClick={()=>{open('midpoint');setEditing(p._id);setName(p.name);setDescription(p.description);setCoords(p.lat+', '+p.lon)}}>Edit</button><button className="ml-2 text-xs text-red-600" onClick={()=>void run(async()=>{await removePoint({id:p._id});close()})}>Remove</button></>}</div>)}
        <a className={btn+' inline-flex items-center gap-2'} target="_blank" rel="noreferrer" href={`https://www.google.com/maps/dir/?api=1&destination=${mapTarget.lat},${mapTarget.lon}`}><Navigation size={16}/>Directions</a>
        <button className={line} onClick={()=>setPanel('coordination')}>Other locations</button>
      </div>}
      {(panel==='circle'||panel==='coordination')&&<div className="space-y-3"><p className="text-sm opacity-65">Group coordination</p>
        {group.coordinationEnabled===false&&admin&&<button className={btn} onClick={()=>void run(async()=>{await activate({circleId:circle._id})})}>Enable coordination</button>}
        {pins.length===0&&<p className="text-sm">No active updates yet.</p>}{pins.map(p=><button key={p.key} className={line+' block w-full text-left'} onClick={p.action}><strong>{p.label}</strong><small className="block opacity-60">{p.detail}</small></button>)}
        <div className="flex flex-wrap gap-2">{(['status','battery','location','midpoint','meetup'] as const).map(p=><button key={p} className={line} onClick={()=>command(p)}>{p}</button>)}</div>
        <h3 className="font-semibold">Group resources</h3><form className="flex gap-2" onSubmit={e=>{e.preventDefault();void run(async()=>{await resource({circleId:circle._id,name:value,available:true});setValue('')})}}><input className={input} placeholder="Resource name" value={value} onChange={e=>setValue(e.target.value)}/><button className={btn}>Add</button></form>
        {members.flatMap(m=>m.resources.map(r=><div key={r._id} className="flex justify-between text-sm"><span>{m.name} · {r.name} · {r.available?'Available':'Unavailable'}</span>{m.isMe&&<button onClick={()=>void run(async()=>{await deleteResource({id:r._id})})}>Remove</button>}</div>))}
      </div>}
    </Sheet>}
  </main>;
}
