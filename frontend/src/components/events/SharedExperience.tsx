import { Component, useEffect, useRef, useState, type ReactNode, type FormEvent } from 'react';
import { useConvexAuth, useMutation, useQuery } from 'convex/react';
import { makeFunctionReference } from 'convex/server';
import { ConvexError } from 'convex/values';
import { Camera, Check, ChevronLeft, Image, Lock, QrCode, ScanLine, Users, UserPlus, X } from 'lucide-react';
import { auth } from '../../firebase/config';
import { loadTheme } from '../../services/walletStorage';
import { invitationQr } from '../../services/invitationQr';
import { CameraCapture } from './PlayBeta';
import cover from '../../assets/images/event_culture_party_1797503800217.jpg';

const ref=(name:string)=>makeFunctionReference(name) as any;
const btn='rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50';
const outline='rounded-xl border border-black/15 dark:border-white/15 px-4 py-2.5 text-sm font-medium';
const input='w-full rounded-xl border border-black/15 dark:border-white/15 bg-transparent p-3 text-sm';
const card='rounded-2xl border border-black/10 dark:border-white/10 bg-white dark:bg-[#14171e] p-4';
const token=()=>crypto.randomUUID().replace(/-/g,'');
const link=(t:string)=>window.location.origin+'/i/'+t;
function parseInvite(value:string){
  try {const url=new URL(value);if(url.origin!==window.location.origin && url.hostname!=='tocket.vercel.app')return null;
    return /^\/i\/([a-f0-9]{32})\/?$/.exec(url.pathname)?.[1]||null;
  }catch{return /^[a-f0-9]{32}$/.test(value.trim())?value.trim():null;}
}
function Qr({value}:{value:string}){
  let grid:boolean[][];try{grid=invitationQr(value)}catch{return <p>Link too long for QR. Copy it instead.</p>}
  const d=grid.flatMap((row,y)=>row.flatMap((on,x)=>on?['M'+(x+4)+' '+(y+4)+'h1v1h-1z']:[])).join('');
  return <svg role="img" aria-label="Invitation QR code" viewBox="0 0 49 49" className="w-48 max-w-full bg-white" shapeRendering="crispEdges"><path d={d} fill="#000"/></svg>;
}
function SignIn({path}:{path:string}){
  return <a href="/signin" className={btn} onClick={()=>sessionStorage.setItem('tocket_return_path',path)}>Sign in to continue</a>;
}
export function InvitationPage({code}:{code:string}){
  const {isAuthenticated,isLoading}=useConvexAuth();
  const data=useQuery(ref('sharedExperience:preview'),isAuthenticated?{token:code}:'skip') as any;
  const accept=useMutation(ref('sharedExperience:accept'));
  const [error,setError]=useState(''),[busy,setBusy]=useState(false),[done,setDone]=useState(false);
  async function confirm(){setBusy(true);try{const id=await accept({token:code});if(id)window.location.assign('/experience/'+id);else setDone(true)}catch(e){setError(e instanceof Error?e.message:'Invitation unavailable.')}finally{setBusy(false)}}
  return <main className="min-h-screen bg-[#f7f8fb] dark:bg-[#0f1116] p-5 text-[#101319] dark:text-white"><div className="mx-auto max-w-lg space-y-5">
    <a href="/activity" className="text-sm text-blue-600">← Activity</a>
    <section className={card}><h1 className="text-2xl font-bold">Invitation</h1>
      {isLoading?<p>Checking your account…</p>:!isAuthenticated?<SignIn path={'/i/'+code}/>:done?<p>Friend invitation accepted.</p>:data===undefined?<p>Loading invitation…</p>:!data?<p>This invitation is unavailable or belongs to another account.</p>:
        <div className="space-y-3 mt-3"><p>{data.from} invited you to {data.isGroup?data.title:'connect on Tocket'}.</p><button className={btn} disabled={busy} onClick={()=>void confirm()}>Accept invitation</button></div>}
      {error&&<p role="alert">{error}</p>}
    </section>
  </div></main>;
}
export function SharedSpaces({events,playMode=false}:{events:{eventId:string;name:string;date:string;venue:string}[];playMode?:boolean}){
  const {isAuthenticated}=useConvexAuth();
  const groups=useQuery(ref('sharedExperience:mine'),isAuthenticated?{}:'skip') as any[]|undefined;
  const invites=useQuery(ref('sharedExperience:invitations'),isAuthenticated?{}:'skip') as any[]|undefined;
  const demo=useQuery(ref('sharedExperience:demo'),isAuthenticated?{}:'skip') as any;
  const create=useMutation(ref('sharedExperience:create'));
  const [error,setError]=useState(''),[busy,setBusy]=useState('');
  async function open(eventId:string){setBusy(eventId);try{const id=await create({eventId});window.location.assign('/experience/'+id)}catch(e){setError(e instanceof Error?e.message:'Could not open experience.')}finally{setBusy('')}}
  const available=[...events,...(demo?[{eventId:demo.id,name:demo.name,date:demo.date,venue:demo.venue}]:[])].filter((e,i,a)=>a.findIndex(x=>x.eventId===e.eventId)===i);
  return <section className="space-y-3"><h2 className="text-xl font-bold">{playMode?'Your events':'Shared event spaces'}</h2>
    {invites?.map(i=><a key={i.token} href={'/i/'+i.token} className={card+' block text-blue-600'}>Invitation · {i.title}</a>)}
    {groups===undefined&&isAuthenticated&&<p>Loading shared spaces…</p>}
    {groups?.map(g=><a key={g.id} href={'/experience/'+g.id} className={card+' block'}><strong>{g.name}</strong><p className="text-sm opacity-70">{g.date} · {g.venue}</p><span className="text-sm text-blue-600">{playMode?'Open activities':'Open shared experience'} →</span></a>)}
    {available.filter(e=>!playMode||!groups?.some(g=>g.eventId===e.eventId)).map(e=><button key={e.eventId} disabled={!!busy} onClick={()=>void open(e.eventId)} className={card+' w-full text-left'}><strong>{e.name}</strong><p className="text-sm opacity-70">{e.date} · {e.venue}</p><span className="text-sm text-blue-600">{busy===e.eventId?'Opening…':playMode?'Play activities →':'Create or open your group'}</span></button>)}
    {!available.length&&!groups?.length&&<p className="text-sm opacity-70">Linked event tickets and shared invitations appear here.</p>}
    {error&&<p role="alert">{error}</p>}
  </section>;
}
function InvitePanel({id,close}:{id?:string;close:()=>void}){
  const create=useMutation(ref('sharedExperience:invite'));
  const match=useMutation(ref('contacts:match'));
  const preference=useMutation(ref('contacts:preference'));
  const status=useQuery(ref('contacts:status')) as any;
  const friends=useQuery(ref('contacts:friends')) as {owner:string;name:string}[]|undefined;
  const [matches,setMatches]=useState<{owner:string;name:string}[]>([]),[url,setUrl]=useState(''),[message,setMessage]=useState(''),[scan,setScan]=useState(false),[scanText,setScanText]=useState(''),[busy,setBusy]=useState(false);
  async function invite(target?:string){setBusy(true);setMessage('');try{const t=token();await create({...(id?{id}:{}),...(target?{target}:{}),token:t});if(target)setMessage('Invitation sent.');else setUrl(link(t));}catch(e){setMessage(e instanceof Error?e.message:'Invitation failed.')}finally{setBusy(false)}}
  async function contacts(){
    const picker=(navigator as any).contacts;
    if(!picker?.select){setMessage('Contact import is unavailable on this device. Share an invitation link instead.');return;}
    try{const selected=await picker.select(['tel'],{multiple:true});if(!selected.length)return;
      const found=await match({phones:selected.flatMap((c:any)=>c.tel||[]).slice(0,100)});setMatches(found);
      setMessage(found.length?'Select a matching friend to invite.':'No opted-in accounts matched. You can share a link.');}
    catch{setMessage('Contact access was cancelled or unavailable.');}
  }
  async function share(){try{if(navigator.share)await navigator.share({title:'Tocket invitation',url});else await navigator.clipboard.writeText(url);setMessage('Invitation ready to share.');}catch{setMessage('Copy the link below to share.');}}
  function scanned(value:string){const t=parseInvite(value);if(!t){setMessage('This is not a Tocket invitation.');return;}setScan(false);window.location.assign('/i/'+t);}
  return <div role="dialog" aria-modal="true" aria-label="Invite friends" className="fixed inset-0 z-50 bg-black/60 flex items-end sm:items-center justify-center sm:p-4" onClick={close}>
    <section className="w-full max-w-lg max-h-[90dvh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-white dark:bg-[#14171e] p-5 space-y-4" onClick={e=>e.stopPropagation()}>
      <header className="flex justify-between items-center"><h2 className="text-xl font-bold">Invite friends</h2><button onClick={close} aria-label="Close invitations"><X/></button></header>
      <p className="text-sm opacity-70">Select friends before inviting. Group-shared memories are visible to new members.</p>
      <div className="flex flex-wrap gap-2"><button className={outline} onClick={()=>void contacts()}>Import contacts</button><button className={outline} onClick={()=>setScan(!scan)}><ScanLine className="inline w-4 h-4 mr-1"/>Scan QR code</button></div>
      {status?.available && <label className="flex gap-2 text-sm"><input type="checkbox" checked={status.enabled} onChange={e=>void preference({enabled:e.target.checked}).catch(()=>setMessage('Could not update contact discovery.'))}/>Allow discovery by my verified phone number</label>}
      {scan&&<Scanner onScan={scanned} onError={setMessage}/>}
      <form onSubmit={e=>{e.preventDefault();scanned(scanText)}} className="flex gap-2"><input className={input} value={scanText} onChange={e=>setScanText(e.target.value)} placeholder="Paste a Tocket invitation link"/><button className={outline}>Open</button></form>
      {[...(friends||[]),...matches].filter((f,i,a)=>a.findIndex(x=>x.owner===f.owner)===i).map(f=><div key={f.owner} className="flex justify-between items-center"><span>{f.name}</span><button disabled={busy} className={outline} onClick={()=>void invite(f.owner)}>Invite</button></div>)}
      {!url?<button disabled={busy} className={btn} onClick={()=>void invite()}>Create invitation link and QR</button>:<div className="space-y-2"><Qr value={url}/><input readOnly value={url} className={input}/><button className={btn} onClick={()=>void share()}>Share invitation</button></div>}
      {message&&<p role="status" className="text-sm">{message}</p>}
    </section></div>;
}
function Scanner({onScan,onError}:{onScan:(value:string)=>void;onError:(message:string)=>void}){
  const video=useRef<HTMLVideoElement>(null);
  const callbacks=useRef({onScan,onError});callbacks.current={onScan,onError};
  useEffect(()=>{
    let stopped=false,stream:MediaStream|undefined,timer:number|undefined;
    void (async()=>{try{
      const Detector=(window as any).BarcodeDetector;if(!Detector)throw Error('QR scanning is unavailable in this browser. Paste the invitation link instead.');
      const detector=new Detector({formats:['qr_code']});
      stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:'environment'}});if(stopped){stream.getTracks().forEach(t=>t.stop());return;}
      if(!video.current)return;video.current.srcObject=stream;await video.current.play();
      const tick=async()=>{if(stopped||!video.current)return;try{const codes=await detector.detect(video.current);if(codes[0]){stopped=true;stream?.getTracks().forEach(t=>t.stop());callbacks.current.onScan(codes[0].rawValue);return;}}catch{}timer=window.setTimeout(tick,350);};void tick();
    }catch(e){callbacks.current.onError(e instanceof Error?e.message:'Camera permission unavailable.');}})();
    return()=>{stopped=true;if(timer)clearTimeout(timer);stream?.getTracks().forEach(t=>t.stop());};
  },[]);
  return <video ref={video} muted playsInline className="w-full max-h-64 rounded-xl bg-black"/>;
}
export function ProfileInvitation(){
  const [open,setOpen]=useState(false);
  const {isAuthenticated}=useConvexAuth();
  const friends=useQuery(ref('contacts:friends'),isAuthenticated?{}:'skip') as {owner:string;name:string}[]|undefined;
  return <section className="rounded-2xl border border-black/10 dark:border-white/15 p-4 sm:p-5 space-y-4">
    <header className="flex flex-wrap items-center justify-between gap-3"><div className="flex items-center gap-3"><Users className="text-blue-600"/><div><h2 className="font-bold">Friends</h2><p className="text-xs opacity-70">{friends ? `${friends.length} connected` : 'Loading connections…'}</p></div></div>
      <button className={outline} onClick={()=>setOpen(true)}><QrCode className="inline w-4 h-4 mr-2"/>Add friends</button></header>
    {friends?.length===0 && <p className="text-sm opacity-70">Friends appear here after they accept your invitation.</p>}
    {!!friends?.length && <ul className="divide-y divide-black/10 dark:divide-white/10">{friends.map(friend=><li key={friend.owner} className="flex items-center gap-3 py-3"><span className="flex h-9 w-9 items-center justify-center rounded-full bg-blue-500/10 font-semibold text-blue-600">{friend.name.charAt(0).toUpperCase()}</span><span className="text-sm font-medium">{friend.name}</span></li>)}</ul>}
    {open&&<InvitePanel close={()=>setOpen(false)}/>}
  </section>;
}
class ExperienceBoundary extends Component<{children:ReactNode},{failed:boolean}> {
  state={failed:false};
  static getDerivedStateFromError(){return {failed:true}}
  render(){return this.state.failed?<main className="p-6"><h1 className="text-xl font-bold">Experience unavailable</h1><p>This space may be private or the link may be invalid.</p><a href="/activity" className="text-blue-600">Return to Activity</a></main>:this.props.children}
}
export function SharedExperiencePage({id}:{id:string}){
  useEffect(()=>{
    const media=window.matchMedia('(prefers-color-scheme: dark)'),theme=loadTheme();
    const apply=()=>document.documentElement.classList.toggle('dark',theme==='dark'||(theme==='system'&&media.matches));
    apply();if(theme==='system')media.addEventListener('change',apply);
    return()=>media.removeEventListener('change',apply);
  },[]);
  return <ExperienceBoundary><SharedExperienceContent id={id}/></ExperienceBoundary>;
}
function SharedExperienceContent({id}:{id:string}){
  const {isAuthenticated,isLoading}=useConvexAuth();
  const data=useQuery(ref('sharedExperience:view'),isAuthenticated?{id}:'skip') as any;
  const betaSummary=useQuery(ref('playBeta:summary'),data?.event?.beta?{experienceId:id}:'skip') as any;
  const reveal=useMutation(ref('sharedExperience:reveal')),progress=useMutation(ref('sharedExperience:progress'));
  const confirm=useMutation(ref('eventExperience:confirm'));
  const setBetaMode=useMutation(ref('playBeta:setMode'));
  const caption=useMutation(ref('sharedMediaEdits:caption'));
  const [inviteOpen,setInviteOpen]=useState(()=>new URLSearchParams(window.location.search).get('invite')==='1'),[selected,setSelected]=useState<string|null>(null);
  const [busy,setBusy]=useState(false),[error,setError]=useState(''),[response,setResponse]=useState(''),[file,setFile]=useState<File|null>(null);
  const [camera,setCamera]=useState(false);
  const [visibility,setVisibility]=useState<'private'|'group'>('private'),[label,setLabel]=useState(''),[mediaId,setMediaId]=useState('');
  const [collection,setCollection]=useState<'Board'|'Memories'|'Recap'>('Board');
  async function run(fn:()=>Promise<void>){setBusy(true);setError('');try{await fn()}catch(e){setError(e instanceof ConvexError&&typeof e.data==='string'?e.data:e instanceof Error?e.message:'Something went wrong.')}finally{setBusy(false)}}
  function selectChallenge(challengeId:string){setSelected(challengeId);setResponse('');setMediaId('');setFile(null);setError('');}
  async function pick(number?:number){await run(async()=>{const challengeId=await reveal({id,...(number?{number}:{})});selectChallenge(challengeId);})}
  async function upload(challengeId?:string){
    if(!file)throw Error('Choose a photo or video.');
    if(file.size>20*1024*1024||!['image/jpeg','image/png','image/webp','video/mp4','video/webm'].includes(file.type))throw Error('Use a supported photo or video under 20 MB.');
    const authToken=await auth.currentUser?.getIdToken();if(!authToken)throw Error('Sign in again.');
    const site=import.meta.env.VITE_CONVEX_SITE_URL||'https://fantastic-labrador-205.eu-west-1.convex.site';
    const params=new URLSearchParams({id,visibility,...(challengeId?{challengeId}:{})});
    const res=await fetch(site.replace(/\/$/,'')+'/shared-media?'+params,{method:'POST',headers:{Authorization:'Bearer '+authToken,'Content-Type':file.type},body:file});
    if(!res.ok)throw Error('Media upload failed.');
    const result=await res.json();if(label)await caption({id:result.mediaId,caption:label});
    setMediaId(result.mediaId);setFile(null);setLabel('');return result.mediaId as string;
  }
  const challenge=data?.board.find((c:any)=>c.id===selected);
  const needsMedia=challenge?.method==='photo'||challenge?.method==='video';
  const savedMedia=needsMedia?data?.media.filter((m:any)=>m.mine&&m.challengeId===challenge.id&&m.mime.startsWith(challenge.method==='photo'?'image/':'video/')).sort((a:any,b:any)=>b.createdAt-a.createdAt)[0]:undefined;
  const completionMediaId=mediaId||savedMedia?.id;
  const readyToComplete=!!challenge&&(!needsMedia||!!completionMediaId)&&(challenge.method!=='text'||!!response.trim());
  const records=challenge?data.progress.filter((p:any)=>p.challengeId===challenge.id):[];
  const completed=data?.progress.filter((p:any)=>p.completedAt)||[];
  const memberName=(owner:string)=>data?.members.find((m:any)=>m.owner===owner)?.name||'Member';
  return <main className="min-h-screen bg-[#f7f8fb] dark:bg-[#0f1116] text-[#101319] dark:text-white p-4 sm:p-8">
    <div className="mx-auto max-w-4xl space-y-5">
      <a href="/activity" className="text-sm text-blue-600"><ChevronLeft className="inline h-4 w-4"/> Activity</a>
      {isLoading?<p>Checking your account…</p>:!isAuthenticated?<SignIn path={'/experience/'+id}/>:data===undefined?<p>Loading shared experience…</p>:!data?<p role="alert">This private experience is unavailable to your account.</p>:<>
        <header className="relative overflow-hidden rounded-3xl bg-[#162238] text-white">
          <img src={data.event.coverUrl||cover} alt="" className="h-44 sm:h-64 w-full object-cover opacity-65"/>
          <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-transparent"/>
          <button aria-label="Add friends" onClick={()=>setInviteOpen(true)} className="fixed right-4 top-4 z-40 rounded-full bg-black/75 p-3 text-white shadow-lg"><UserPlus/></button>
          <div className="absolute bottom-4 left-5 right-5"><p className="text-xs font-semibold uppercase tracking-widest text-blue-200">Shared event experience · {data.stage||"Shared space"}</p>
            <h1 className="text-3xl sm:text-4xl font-bold">{data.event.name}</h1>
            <p className="text-sm">{data.event.date} · {data.event.time} · {data.event.venue}</p>
          </div>
        </header>
        <p className="text-sm opacity-75">{data.event.description||data.event.guide||'Explore challenges and memories with your group.'}</p>
        {data.event.beta&&<p className="rounded-xl bg-blue-500/10 p-3 text-sm">Play Beta · Participation is unverified and does not count as checked-in attendance.</p>}
        {data.event.beta&&<div className="flex flex-wrap items-center gap-2 text-sm">
          <span>{data.betaMode==='friends'?'Playing with friends':'Playing solo'}</span>
          {data.owner&&<button disabled={busy} className={outline} onClick={()=>void run(async()=>{await setBetaMode({experienceId:id,mode:data.betaMode==='friends'?'solo':'friends'});if(data.betaMode!=='friends')setInviteOpen(true);})}>
            {data.betaMode==='friends'?'Switch to Solo':'Switch to Friends'}</button>}
        </div>}
        {!data.event.beta&&!data.event.demo&&!data.confirmed&&<section className={card+' space-y-2'}>
          <h2 className="font-bold">Event attendance</h2>
          {data.admitted?<><p className="text-sm opacity-70">Confirm attendance to unlock event-day activities.</p>
            <button disabled={busy} className={btn} onClick={()=>void run(()=>confirm({eventId:data.event.id,publish:false,visible:false}))}>Confirm attendance</button></>:
            <p className="text-sm opacity-70">An organizer must scan your linked ticket to unlock event-day activities.</p>}
        </section>}
        {(!data.event.beta||data.betaMode==='friends')&&<section className={card+' space-y-3'}><div className="flex items-center justify-between"><h2 className="font-bold"><Users className="inline h-5 w-5 mr-2"/>Your group</h2><button className={outline} onClick={()=>setInviteOpen(true)}>Invite</button></div>
          <div className="flex flex-wrap gap-3">{data.members.map((m:any)=><div key={m.owner} className="flex items-center gap-2">
            {m.avatar?<img src={m.avatar} alt="" className="h-9 w-9 rounded-full object-cover"/>:<span className="h-9 w-9 rounded-full bg-blue-500/15 flex items-center justify-center font-semibold">{m.name.slice(0,1)}</span>}
            <span className="text-sm">{m.name}</span></div>)}</div>
          {data.invites.filter((i:any)=>i.status==='pending').length>0 && <p className="text-xs opacity-70">{data.invites.filter((i:any)=>i.status==='pending').length} invitation(s) pending</p>}
        </section>}
        <div role="tablist" className="flex gap-2 rounded-xl bg-black/5 dark:bg-white/10 p-1">{(['Board','Memories','Recap'] as const).map(t=><button key={t} role="tab" aria-selected={collection===t} onClick={()=>setCollection(t)} className={'flex-1 rounded-lg px-3 py-2 text-sm font-semibold '+(collection===t?'bg-white dark:bg-[#242a36] shadow-sm':'opacity-70')}>{data.event.beta&&t==='Recap'?'Wrapped':t}</button>)}</div>
        {collection==='Board'&&<section className="space-y-4">
          <div className="flex flex-wrap justify-between items-center gap-2"><div><h2 className="text-xl font-bold">Challenge board</h2><p className="text-sm opacity-70">{data.board.filter((c:any)=>c.revealed).length}/50 revealed · {completed.length} completions</p></div>
            <button disabled={busy} className={btn} onClick={()=>void pick()}>Surprise me</button></div>
          <div className="grid grid-cols-5 sm:grid-cols-10 gap-2">{data.board.map((c:any)=><button key={c.id} disabled={busy||(!c.revealed&&c.locked)} onClick={()=>c.revealed?selectChallenge(c.id):void pick(c.number)}
            aria-label={'Challenge '+c.number+(c.revealed?' revealed':c.locked?' locked':' hidden')}
            className={'aspect-square rounded-xl font-bold text-sm sm:text-base transition-transform hover:scale-105 disabled:opacity-40 '+(c.revealed?'bg-blue-600 text-white':'border border-blue-500/30 bg-blue-500/10 text-blue-700 dark:text-blue-300')}>
            {c.number}{data.progress.some((p:any)=>p.challengeId===c.id&&p.completedAt)&&<Check className="inline h-3 w-3"/>}</button>)}</div>
          {challenge&&<div className={card+' space-y-3'}><div className="flex justify-between"><p className="text-xs font-semibold text-blue-600">{challenge.category} · #{challenge.number} · {challenge.phase}</p><button aria-label="Close challenge" onClick={()=>setSelected(null)}><X size={18}/></button></div>
            <h3 className="text-lg font-bold">{challenge.prompt}</h3>
            <div className="text-sm opacity-70">{records.filter((r:any)=>r.completedAt).length}/{data.members.length} completed</div>
            <p className="text-xs">{records.map((r:any)=>memberName(r.owner)+(r.completedAt?' ✓':' · in progress')).join(' · ')}</p>
            <button disabled={busy} className={outline} onClick={()=>void run(async()=>{await progress({id,challengeId:challenge.id,complete:false})})}>Start challenge</button>
            {challenge.method==='text'&&<textarea className={input} placeholder="Your response" value={response} onChange={e=>setResponse(e.target.value)} maxLength={2000}/>}
            {(challenge.method==='photo'||challenge.method==='video')&&<div className="space-y-2">
              <input type="file" accept={challenge.method==='photo'?'image/jpeg,image/png,image/webp':'video/mp4,video/webm'} onChange={e=>setFile(e.target.files?.[0]||null)} className={input}/>
              {challenge.method==='photo'&&<button className={outline} onClick={()=>setCamera(true)}><Camera className="mr-2 inline h-4 w-4"/>Capture photo</button>}
              <label className="text-sm">Sharing <select value={visibility} onChange={e=>setVisibility(e.target.value as any)} className="ml-2 bg-transparent border rounded-lg p-2"><option value="private">Only me</option><option value="group">Group members</option></select></label>
              <button disabled={busy||!file} className={outline} onClick={()=>void run(async()=>{await upload(challenge.id)})}>{mediaId?'Uploaded':'Upload challenge media'}</button>
              <p className="text-sm opacity-70" role="status">{completionMediaId?'Your uploaded media is ready.':'Upload a '+challenge.method+' before marking this challenge complete.'}</p>
            </div>}
            {challenge.method==='text'&&!response.trim()&&<p className="text-sm opacity-70">Add a response before marking this challenge complete.</p>}
            <button disabled={busy||!readyToComplete} className={btn} onClick={()=>void run(async()=>{await progress({id,challengeId:challenge.id,complete:true,...(response?{response}:{}),...(completionMediaId?{mediaId:completionMediaId}:{})});setSelected(null);setMediaId('');setResponse('')})}>Mark complete</button>
          </div>}
        </section>}
        {collection==='Memories'&&<section className="space-y-4">
          <h2 className="text-xl font-bold">Event memories</h2>
          <form className={card+' space-y-3'} onSubmit={(e:FormEvent)=>{e.preventDefault();void run(async()=>{await upload();setMediaId('')})}}>
            <input type="file" accept="image/jpeg,image/png,image/webp,video/mp4,video/webm" onChange={e=>setFile(e.target.files?.[0]||null)} className={input}/>
            <button type="button" className={outline} onClick={()=>setCamera(true)}><Camera className="mr-2 inline h-4 w-4"/>Capture photo</button>
            <input value={label} onChange={e=>setLabel(e.target.value)} placeholder="Caption (optional)" className={input}/>
            <label className="text-sm">Visibility <select value={visibility} onChange={e=>setVisibility(e.target.value as any)} className="ml-2 bg-transparent border rounded-lg p-2"><option value="private">Only me</option><option value="group">Group members</option></select></label>
            <button disabled={busy||!file} className={btn}>Upload memory</button>
          </form>
          {!data.media.length&&<p className="text-sm opacity-70">No memories uploaded yet.</p>}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">{[...data.media].sort((a:any,b:any)=>b.createdAt-a.createdAt).map((m:any)=><article key={m.id} className={card+' space-y-2'}>
            <SharedMedia id={m.storageId} mime={m.mime}/><p className="text-xs font-semibold">{m.visibility==='private'?<Lock className="inline h-3 w-3"/>:<Users className="inline h-3 w-3"/>} {m.visibility==='private'?'Personal':'Group'} · {memberName(m.owner)}</p>
            <p className="text-sm">{m.caption}</p><small className="opacity-60">{new Date(m.createdAt).toLocaleString()}</small>
          </article>)}</div>
        </section>}
        {collection==='Recap'&&<section className={card+' space-y-3'}><h2 className="text-2xl font-bold">Your Day at {data.event.name}</h2>
          {data.event.beta&&<div className="space-y-2"><p className="text-sm font-semibold text-blue-600">Tocket Wrapped · Play Beta · Unverified participation</p>
            {betaSummary&&<><p>{betaSummary.personality} · {betaSummary.activities.length} completed activities · {betaSummary.memories} personal moments</p>
              <p className="text-sm opacity-70">{betaSummary.achievements.join(' · ')}</p></>}</div>}
          <p>{data.members.length} group members · {completed.length} challenge completions · {data.media.length} visible memories</p>
          <h3 className="font-semibold">Completed challenges</h3>
          {completed.map((p:any)=><p key={p.challengeId+p.owner} className="text-sm">{memberName(p.owner)} · {data.board.find((c:any)=>c.id===p.challengeId)?.prompt}</p>)}
          <h3 className="font-semibold">Memory timeline</h3>
          {data.media.map((m:any)=><p key={m.id} className="text-sm">{new Date(m.createdAt).toLocaleString()} · {memberName(m.owner)} · {m.visibility==='private'?'Personal':'Group'}</p>)}
          <div className="flex flex-wrap gap-2"><button className={outline} onClick={()=>setCollection('Memories')}>View memories</button><button className={outline} onClick={()=>void run(async()=>{if(navigator.share)await navigator.share({title:'Shared event recap',url:window.location.href});else await navigator.clipboard.writeText(window.location.href)})}>Share group link</button></div><p className="text-xs opacity-70">Only invited members can open this link.</p>
        </section>}
      </>}
      {error&&<p role="alert" className="rounded-xl bg-red-500/10 p-3 text-sm">{error}</p>}
    </div>
    {inviteOpen&&<InvitePanel id={id} close={()=>setInviteOpen(false)}/>}
    {camera&&<CameraCapture close={()=>setCamera(false)} onFile={setFile}/>}
  </main>;
}
function SharedMedia({id,mime}:{id:string;mime:string}){
  const [url,setUrl]=useState(''),[failed,setFailed]=useState(false);
  useEffect(()=>{let active=true,object='';void(async()=>{try{
    const t=await auth.currentUser?.getIdToken();if(!t)throw Error();
    const site=import.meta.env.VITE_CONVEX_SITE_URL||'https://fantastic-labrador-205.eu-west-1.convex.site';
    const r=await fetch(site.replace(/\/$/,'')+'/shared-media?storageId='+encodeURIComponent(id),{headers:{Authorization:'Bearer '+t}});
    if(!r.ok)throw Error();object=URL.createObjectURL(await r.blob());if(active)setUrl(object);else URL.revokeObjectURL(object);
  }catch{if(active)setFailed(true)}})();return()=>{active=false;if(object)URL.revokeObjectURL(object)}},[id]);
  return failed?<p>Media unavailable.</p>:!url?<p>Loading media…</p>:mime.startsWith('video/')?<video src={url} controls className="w-full rounded-xl"/>:<img src={url} alt="Event memory" className="w-full rounded-xl"/>;
}
