import { Component, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useMutation, useQuery } from 'convex/react';
import { makeFunctionReference } from 'convex/server';
import { ChevronLeft, ChevronRight, RotateCcw, X } from 'lucide-react';
import { auth } from '../../firebase/config';
import type { Ticket } from '../../types/ticket';
import { useConvexAuth } from 'convex/react';
import { WrappedExports } from './WrappedExports';

const ref=(name:string)=>makeFunctionReference(name) as any;
export type Memory={key:string;storageId:string;source:'shared'|'event';mime:string;caption:string;at:number};
type Activity={key:string;label:string;category:string;at:number};
type Ranking={participants:number;average:number;top:number;ahead:number;tied:number};
export type Story={state:string;name:string;date:string;venue?:string;beta?:boolean;attendance?:string;revision?:number;coverUrl:string;activities:Activity[];memories:Memory[];highlight:string|null;selectedHighlight:boolean;
  achievements:string[];personality:string;comparison:{personal:Ranking|null;memory:Ranking|null;crew:{activities:number;shared:number;members:number;ownActivities:number;ownShared:number;ranking:Ranking|null}|null}};
export type Slide={title:string;headline:string;lines:string[];memory?:Memory;accent:string};
const colors=['#f45448','#9d36dc','#ef477b','#e76c32','#7429d6','#ce3879','#ef4f43','#9039c3','#e65769','#8a2fbd'];

function slidesFor(s:Story, memoryIndex:number):Slide[] {
  const memory=s.memories[memoryIndex], favourite=s.memories.find(m=>m.key===s.highlight);
  const crew=s.comparison.crew, rank=s.comparison.personal;
  const slides:Slide[]=[
    {title:'Your story',headline:'YOUR NIGHT. YOUR STORY.',lines:[s.name,s.date],accent:colors[0]},
    {title:'In numbers',headline:'YOUR EVENT IN NUMBERS',lines:[s.activities.length+' activities completed',s.memories.filter(m=>m.mime.startsWith('image/')).length+' photos · '+s.memories.filter(m=>m.mime.startsWith('video/')).length+' videos',s.memories.length+' memories captured',...(crew?[(crew.members-1)+' fellow crew contributors']:[]),s.achievements.length+' achievements'],accent:colors[1]},
    {title:'Tocket Play',headline:'YOUR TOCKET PLAY',lines:s.activities.length?[...s.activities.map(a=>a.label),'Latest activity: '+s.activities[s.activities.length-1].label]:['No completed activities were recorded for this event.'],accent:colors[2]},
    {title:'Your Moments',headline:'YOUR MOMENTS',lines:memory?[memory.caption||'An event memory',new Date(memory.at).toLocaleString()]:['No accessible memories were recorded.'],memory,accent:colors[3]},
    {title:'Crowd comparison',headline:'YOU VS THE CROWD',lines:rank?['TOP '+rank.top+'%', 'You completed more activities than '+rank.ahead+'% of other eligible attendees.',rank.average+' average activities · '+rank.participants+' participants',...(s.comparison.memory?['Memory collection: top '+s.comparison.memory.top+'%']:[]),new Set(s.activities.map(a=>a.category)).size+' activity categories explored']:['You’re building your event story. More crowd stats will appear as more attendees participate.'],accent:colors[4]},
  ];
  if(crew)slides.push({title:'Crew comparison',headline:'YOUR CREW VS THE CROWD',lines:[crew.activities+' activities together',crew.shared+' shared memories · '+crew.members+' contributors', 'Your contribution: '+crew.ownActivities+' activities · '+crew.ownShared+' shared memories',crew.ranking?'TOP '+crew.ranking.top+'% of eligible crews':'More participating crews are needed for a fair comparison.'],accent:colors[5]});
  slides.push(
    {title:'Highlight',headline:'YOUR MOMENT',lines:favourite?[favourite.caption||'A memory from your event',s.selectedHighlight?'Your selected highlight':'Suggested highlight']:['No accessible highlight is available yet.'],memory:favourite,accent:colors[6]},
    {title:'Achievements',headline:'YOUR ACHIEVEMENTS',lines:s.achievements.length?s.achievements:['No achievements earned under the current rules.'],accent:colors[7]},
    {title:'Personality',headline:s.personality.toUpperCase(),lines:['Based on your recorded activities and memories.'],accent:colors[8]},
    {title:'Closing',headline:'THAT WAS YOUR NIGHT.',lines:[s.name,s.activities.length+' activities · '+s.memories.length+' memories','Your memories. Your moments. Your story.'],memory:favourite,accent:colors[9]},
  );
  return slides;
}

export async function loadMemory(m:Memory) {
  const token=await auth.currentUser?.getIdToken();if(!token)throw Error('Sign in again to view this memory.');
  const site=(import.meta.env.VITE_CONVEX_SITE_URL||'https://fantastic-labrador-205.eu-west-1.convex.site').replace(/\/$/,'');
  const path=m.source==='shared'?'/shared-media?storageId=':'/event-media?id=';
  const res=await fetch(site+path+encodeURIComponent(m.storageId),{headers:{Authorization:'Bearer '+token}});
  if(!res.ok)throw Error('Memory unavailable.');return res.blob();
}
function MemoryVisual({memory}:{memory:Memory}) {
  const [url,setUrl]=useState(''),[failed,setFailed]=useState(false);
  useEffect(()=>{let active=true,object='';setUrl('');setFailed(false);
    void loadMemory(memory).then(blob=>{object=URL.createObjectURL(blob);if(active)setUrl(object);else URL.revokeObjectURL(object);}).catch(()=>{if(active)setFailed(true)});
    return()=>{active=false;if(object)URL.revokeObjectURL(object)};
  },[memory.key]);
  if(failed)return <p className="text-sm text-white/75">Memory unavailable.</p>;
  if(!url)return <p className="text-sm text-white/75">Loading memory…</p>;
  return memory.mime.startsWith('video/')?<video src={url} controls playsInline className="max-h-56 w-full rounded-2xl object-contain"/>:
    <img src={url} alt={memory.caption||'Your event memory'} className="max-h-64 w-full rounded-2xl object-contain"/>;
}
function AnimatedNumber({value}:{value:number}) {
  const [n,setN]=useState(value);
  useEffect(()=>{
    if(window.matchMedia('(prefers-reduced-motion: reduce)').matches){setN(value);return;}
    let frame=0,start=0;
    const tick=(now:number)=>{if(!start)start=now;const p=Math.min(1,(now-start)/650);setN(Math.round(value*p));if(p<1)frame=requestAnimationFrame(tick)};
    frame=requestAnimationFrame(tick);return()=>cancelAnimationFrame(frame);
  },[value]);
  return <span className="text-6xl font-black tabular-nums sm:text-8xl">{n}</span>;
}
function download(blob:Blob,name:string) {
  const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.click();
  window.setTimeout(()=>URL.revokeObjectURL(url),1000);
}
async function cardImage(slide:Slide,name:string,includeImage:boolean):Promise<Blob> {
  const canvas=document.createElement('canvas');canvas.width=1080;canvas.height=1920;
  const ctx=canvas.getContext('2d');if(!ctx)throw Error('Image export is unavailable.');
  const gradient=ctx.createLinearGradient(0,0,1080,1920);gradient.addColorStop(0,slide.accent);gradient.addColorStop(1,'#201044');
  ctx.fillStyle=gradient;ctx.fillRect(0,0,1080,1920);
  if(includeImage&&slide.memory&&slide.memory.mime.startsWith('image/')) {
    const bitmap=await createImageBitmap(await loadMemory(slide.memory));
    const scale=Math.max(920/bitmap.width,620/bitmap.height),w=bitmap.width*scale,h=bitmap.height*scale;
    ctx.save();ctx.beginPath();ctx.rect(80,1050,920,620);ctx.clip();ctx.drawImage(bitmap,80+(920-w)/2,1050+(620-h)/2,w,h);ctx.restore();bitmap.close();
  }
  ctx.fillStyle='#fff';ctx.font='bold 38px system-ui';ctx.fillText('TOCKET WRAPPED',80,120);
  function wrap(text:string,x:number,y:number,max:number,line:number) {
    let row='';for(const word of text.split(/\s+/)){const next=row?row+' '+word:word;if(ctx!.measureText(next).width>max&&row){ctx!.fillText(row,x,y);y+=line;row=word;}else row=next;}
    if(row)ctx!.fillText(row,x,y);return y+line;
  }
  ctx.font='900 88px system-ui';let y=wrap(slide.headline,80,330,920,100)+65;
  ctx.font='500 44px system-ui';for(const line of slide.lines.slice(0,5)){if(y>1400)break;y=wrap(line,80,y,920,60)+20;}
  ctx.font='bold 36px system-ui';wrap(name,80,1810,920,45);
  return await new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error('Could not export card.')),'image/png'));
}
export function StoryDialog({story,ticketId,close}:{story:Story;ticketId:string;close:()=>void}) {
  const dialog=useRef<HTMLDialogElement>(null),touch=useRef<number|null>(null);
  const [index,setIndex]=useState(0),[memoryIndex,setMemoryIndex]=useState(0),[sharing,setSharing]=useState<'card'|'full'|null>(null);
  const [include,setInclude]=useState(false),[message,setMessage]=useState(''),[busy,setBusy]=useState(false);
  const [exportsOpen,setExportsOpen]=useState(false);
  const highlight=useMutation(ref('wrapped:setHighlight'));
  const slides=useMemo(()=>slidesFor(story,memoryIndex),[story,memoryIndex]);
  const slide=slides[index];
  useEffect(()=>{const el=dialog.current;el?.showModal();return()=>{if(el?.open)el.close()};},[]);
  function move(delta:number){setIndex(i=>Math.max(0,Math.min(slides.length-1,i+delta)));setMessage('');}
  function safeLines(s:Slide){return s.memory?['An event memory']:s.title==='Crew comparison'?['I participated with a crew.']:s.lines;}
  function shareText(){return 'Tocket Wrapped · '+story.name+'\n'+slides.map(s=>s.headline+'\n'+safeLines(s).slice(0,5).join('\n')).join('\n\n');}
  async function share(exportOnly=false) {
    setBusy(true);setMessage('');
    try {
      if(sharing==='full') {
        const text=shareText();
        if(navigator.share&&!exportOnly)await navigator.share({title:'Tocket Wrapped',text});
        else {await navigator.clipboard.writeText(text);setMessage('Recap copied.');}
      } else {
        const blob=await cardImage({...slide,lines:safeLines(slide)},story.name,include),file=new File([blob],'tocket-wrapped.png',{type:'image/png'});
        if(!exportOnly&&navigator.canShare?.({files:[file]}))await navigator.share({files:[file],title:'Tocket Wrapped'});
        else {download(blob,file.name);setMessage('Story card downloaded.');}
      }
    }catch(e){if(!(e instanceof Error&&e.name==='AbortError'))setMessage(e instanceof Error?e.message:'Sharing failed.');}
    finally{setBusy(false)}
  }
  return createPortal(<dialog ref={dialog} onCancel={close} onKeyDown={e=>{if(sharing)return;if(e.key==='ArrowRight')move(1);if(e.key==='ArrowLeft')move(-1);}}
    className="m-auto h-dvh max-h-none w-full max-w-none overflow-hidden bg-[#17102a] p-0 text-white sm:h-[min(850px,94dvh)] sm:w-[min(620px,94vw)] sm:rounded-3xl backdrop:bg-black/75">
    <div className="wrapped-story relative flex h-full flex-col overflow-y-auto" style={{background:'linear-gradient(145deg,'+slide.accent+',#241044 80%)'}}
      onTouchStart={e=>{touch.current=e.touches[0].clientX}} onTouchEnd={e=>{if(touch.current!==null){const dx=e.changedTouches[0].clientX-touch.current;if(Math.abs(dx)>55)move(dx<0?1:-1);touch.current=null}}}>
      <div className="relative z-10 space-y-4 px-5 pt-[max(1.25rem,env(safe-area-inset-top))] sm:px-8">
        <div className="flex gap-1" aria-label={'Story '+(index+1)+' of '+slides.length}>{slides.map((s,i)=><span key={s.title} className={'h-1 flex-1 rounded-full '+(i<=index?'bg-white':'bg-white/30')}/>)}</div>
        <div className="flex items-center justify-between"><span className="text-xs font-black tracking-[0.25em]">TOCKET WRAPPED</span>
          <button aria-label="Close Wrapped" onClick={close} className="rounded-full bg-black/20 p-2"><X/></button></div>
      </div>
      <div key={slide.title} className="wrapped-slide relative flex flex-1 flex-col justify-center gap-4 px-6 py-6 sm:px-10">
        {index===0&&story.coverUrl&&<img src={story.coverUrl} alt="" className="max-h-48 w-full rounded-2xl object-cover"/>}
        <p className="text-xs font-bold uppercase tracking-[0.22em] text-white/80">{slide.title}</p>
        <h2 className="text-4xl font-black leading-[0.98] tracking-tight sm:text-6xl">{slide.headline}</h2>
        {story.beta&&index===0&&<p className="text-sm">Play Beta · Unverified participation</p>}
        {!story.beta&&index===0&&story.attendance==='user_confirmed'&&<p className="text-sm">Self-confirmed attendance</p>}
        {index===0&&story.venue&&<p className="text-sm">{story.venue}</p>}
        {index===1&&<AnimatedNumber value={story.activities.length}/>}
        <div className="space-y-2">{slide.lines.slice(0,8).map((line,i)=><p key={i} className={i===0?'text-xl font-bold sm:text-2xl':'text-sm font-medium text-white/90 sm:text-base'}>{line}</p>)}</div>
        {slide.memory&&<MemoryVisual memory={slide.memory}/>}
        {slide.title==='Your Moments'&&story.memories.length>0&&<div className="flex flex-wrap items-center gap-3">
          <button onClick={()=>setMemoryIndex(i=>(i+story.memories.length-1)%story.memories.length)} aria-label="Previous memory"><ChevronLeft/></button>
          <span className="text-sm">{memoryIndex+1} / {story.memories.length}</span>
          <button onClick={()=>setMemoryIndex(i=>(i+1)%story.memories.length)} aria-label="Next memory"><ChevronRight/></button>
          <button className="inline-flex items-center gap-1 rounded-full bg-black/20 px-3 py-2 text-sm" onClick={()=>void highlight({ticketId,key:story.memories[memoryIndex].key}).then(()=>setMessage('Highlight saved.')).catch(()=>setMessage('Could not save highlight.'))}>Set favourite</button>
        </div>}
      </div>
      <footer className="relative z-10 flex flex-wrap items-center justify-between gap-2 px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:px-8">
        <button disabled={index===0} onClick={()=>move(-1)} className="rounded-full bg-black/20 p-3 disabled:opacity-40" aria-label="Previous story"><ChevronLeft/></button>
        <button onClick={()=>{setSharing('card');setInclude(false);setMessage('')}} className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-3 text-sm font-bold text-[#251337]">Share card</button>
        <button onClick={()=>setExportsOpen(true)} className="rounded-full bg-white px-4 py-3 text-sm font-bold text-[#251337]">Download / share</button>
        {index<slides.length-1?<button onClick={()=>move(1)} className="rounded-full bg-black/20 p-3" aria-label="Next story"><ChevronRight/></button>:
          <button onClick={()=>setIndex(0)} className="rounded-full bg-black/20 p-3" aria-label="Replay Wrapped"><RotateCcw/></button>}
        <button onClick={()=>{setSharing('full');setMessage('')}} className="text-xs font-semibold underline">Share full recap</button>
      </footer>
      {message&&!sharing&&<p role="status" className="px-5 pb-3 text-sm">{message}</p>}
      {sharing&&<div className="absolute inset-0 z-20 flex items-center justify-center bg-black/65 p-5">
        <section role="dialog" aria-label="Share preview" className="max-h-full w-full overflow-y-auto rounded-2xl bg-[#26163d] p-5 shadow-xl">
          <h3 className="text-xl font-bold">{sharing==='full'?'Share full recap':'Share story card'}</h3>
          <p className="mt-2 text-sm text-white/75">Preview what you will share. Private media and other people’s names are excluded by default.</p>
          <pre className="my-3 max-h-48 overflow-auto whitespace-pre-wrap rounded-xl bg-black/20 p-3 text-sm">{sharing==='full'?shareText():slide.headline+'\n'+safeLines(slide).slice(0,5).join('\n')}</pre>
          {sharing==='card'&&slide.memory?.mime.startsWith('image/')&&<label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={include} onChange={e=>setInclude(e.target.checked)}/>Include my image on this card</label>}
          {message&&<p role="status" className="mt-2 text-sm">{message}</p>}
          <div className="mt-4 flex flex-wrap gap-2"><button disabled={busy} onClick={()=>void share()} className="rounded-xl bg-white px-4 py-2 font-semibold text-[#251337]">Share</button>
            <button disabled={busy} onClick={()=>void share(true)} className="inline-flex items-center gap-1 rounded-xl bg-white/15 px-4 py-2">{sharing==='card'?'Download':'Copy text'}</button>
            <button onClick={()=>{setSharing(null);setMessage('')}} className="rounded-xl px-4 py-2">Close</button></div>
        </section>
      </div>}
      {exportsOpen&&<WrappedExports story={story} ticketId={ticketId} slides={slides} close={()=>setExportsOpen(false)}/>}
    </div>
  </dialog>,document.body);
}
class Boundary extends Component<{children:ReactNode},{failed:boolean}> {
  state={failed:false};
  static getDerivedStateFromError(){return {failed:true}}
  render(){return this.state.failed?<p role="alert" className="text-sm">Wrapped could not load. Reopen the ticket to retry.</p>:this.props.children}
}
function Entry({ticket,autoOpen=false}:{ticket:Ticket;autoOpen?:boolean}) {
  const story=useQuery(ref('wrapped:forTicket'),{ticketId:ticket.id}) as Story|undefined;
  const ensure=useMutation(ref('wrapped:ensure'));
  const [open,setOpen]=useState(autoOpen);
  useEffect(()=>{if(story?.state==='processing')void ensure({ticketId:ticket.id}).catch(()=>{});},[story?.state,ticket.id,ensure]);
  if(story?.state==='processing')return <p role="status" className="text-sm opacity-75">Your Tocket Wrapped is being prepared.</p>;
  if(story?.state==='failed')return <div role="alert" className="space-y-2"><p>Wrapped preparation failed.</p><button className="rounded-xl bg-blue-600 px-4 py-2 text-white" onClick={()=>void ensure({ticketId:ticket.id})}>Retry generation</button></div>;
  if(story?.state==='unscheduled')return <p className="text-xs opacity-65">Wrapped will be available once the organizer sets the event end time.</p>;
  if(story?.state!=='ready')return null;
  return <><button onClick={()=>setOpen(true)} className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-orange-600 to-purple-700 px-4 py-3 text-sm font-bold text-white">Open Tocket Wrapped</button>
    {open&&<StoryDialog story={story} ticketId={ticket.id} close={()=>setOpen(false)}/>}</>;
}
export function WrappedEntry({ticket,autoOpen=false}:{ticket:Ticket;autoOpen?:boolean}) {return <Boundary><Entry ticket={ticket} autoOpen={autoOpen}/></Boundary>}
export function WrappedPage() {
  const {isAuthenticated,isLoading}=useConvexAuth();
  const ticketId=new URLSearchParams(window.location.search).get('ticket');
  return <main className="mx-auto max-w-xl space-y-4 p-6"><a href="/wallet/inbox" className="text-blue-600">Back to Inbox</a>
    <h1 className="text-2xl font-bold">Tocket Wrapped</h1>
    {isLoading?<p>Loading your account…</p>:!isAuthenticated?<p><a href="/signin" onClick={()=>sessionStorage.setItem('tocket_return_path',window.location.pathname+window.location.search)} className="text-blue-600">Sign in to open your Wrapped.</a></p>:
      !ticketId?<p>Wrapped link unavailable.</p>:<WrappedEntry ticket={{id:ticketId} as Ticket} autoOpen/>}</main>;
}
export function PublicWrappedPage({token}:{token:string}) {
  const story=useQuery(ref('wrapped:publicStory'),{token}) as {name:string;date:string;activities:number}|null|undefined;
  return <main className="mx-auto max-w-lg space-y-4 p-6">
    {story===undefined?<p>Loading Wrapped…</p>:!story?<p>This public link is unavailable.</p>:
      <section className="space-y-3 rounded-3xl bg-blue-700 p-8 text-white"><p className="text-xs font-bold tracking-widest">TOCKET WRAPPED</p>
        <h1 className="text-3xl font-bold">{story.name}</h1><p>{story.date}</p><p>{story.activities} completed activities</p></section>}
  </main>;
}
