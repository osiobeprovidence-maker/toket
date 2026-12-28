import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useMutation, useQuery } from 'convex/react';
import { Camera, X } from 'lucide-react';
import { auth } from '../../firebase/config';
import { extractTicket } from '../../services/ticketExtraction';
import { eventRef } from './EventExperience';

const primary='rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50';
const secondary='rounded-xl border border-black/15 px-4 py-2.5 text-sm font-semibold dark:border-white/15 disabled:opacity-50';
const field='w-full rounded-xl border border-black/15 bg-transparent px-3 py-2.5 text-sm dark:border-white/15';
type Values={name:string;date:string;venue:string;time:string;description:string;end:string};
const blank:Values={name:'',date:'',venue:'',time:'',description:'',end:''};
const types=['image/jpeg','image/png','image/webp','application/pdf'];

export function CameraCapture({onFile,close}:{onFile:(file:File)=>void;close:()=>void}){
  const video=useRef<HTMLVideoElement>(null);
  const [facing,setFacing]=useState<'environment'|'user'>('environment');
  const [shot,setShot]=useState<File|null>(null),[preview,setPreview]=useState(''),[error,setError]=useState('');
  useEffect(()=>{
    if(shot)return;
    let stopped=false,stream:MediaStream|undefined;
    setError('');
    void (async()=>{try{
      if(!navigator.mediaDevices?.getUserMedia)throw Error('Camera unavailable.');
      stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:facing},audio:false});
      if(stopped){stream.getTracks().forEach(t=>t.stop());return;}
      if(video.current){video.current.srcObject=stream;await video.current.play();}
    }catch{if(!stopped)setError('Camera unavailable or permission denied. Use the device camera picker or choose a file instead.');}})();
    return()=>{stopped=true;stream?.getTracks().forEach(t=>t.stop());};
  },[facing,shot]);
  useEffect(()=>{if(!shot){setPreview('');return;}const url=URL.createObjectURL(shot);setPreview(url);return()=>URL.revokeObjectURL(url);},[shot]);
  function capture(){
    const v=video.current;if(!v?.videoWidth)return;
    const canvas=document.createElement('canvas');canvas.width=v.videoWidth;canvas.height=v.videoHeight;
    canvas.getContext('2d')?.drawImage(v,0,0);
    canvas.toBlob(b=>{if(b)setShot(new File([b],'capture.jpg',{type:'image/jpeg'}));else setError('Could not capture image.');},'image/jpeg',0.9);
  }
  return <div role="dialog" aria-modal="true" aria-label="Camera" className="fixed inset-0 z-[90] flex items-center justify-center bg-black/65 p-4">
    <section className="w-full max-w-lg space-y-3 rounded-2xl bg-white p-4 dark:bg-[#14171e]">
      <header className="flex items-center justify-between"><h2 className="font-bold">Camera</h2><button aria-label="Close camera" onClick={close}><X size={20}/></button></header>
      {shot?<img src={preview} alt="Captured preview" className="max-h-80 w-full rounded-xl object-contain"/>:
        <video ref={video} muted playsInline className="max-h-80 w-full rounded-xl bg-black"/>}
      {error&&<p role="alert" className="text-sm text-red-600">{error}</p>}
      <div className="flex flex-wrap gap-2">{shot?<>
        <button className={secondary} onClick={()=>setShot(null)}>Retake</button>
        <button className={primary} onClick={()=>{onFile(shot);close();}}>Confirm</button>
      </>:<>
        {!error&&<><button className={primary} onClick={capture}>Capture</button><button className={secondary} onClick={()=>setFacing(f=>f==='user'?'environment':'user')}>Switch camera</button></>}
        <label className={secondary+' cursor-pointer'}>Device camera<input type="file" accept="image/*" capture={facing} className="sr-only" onChange={e=>{const f=e.target.files?.[0];if(f)setShot(f);}}/></label>
      </>}</div>
    </section>
  </div>;
}
async function fingerprint(file:File){
  const digest=await crypto.subtle.digest('SHA-256',await file.arrayBuffer());
  return Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('');
}
export function PlayBeta(){
  const rows=useQuery(eventRef('playBeta:list')) as {id:string;experienceId:string;name:string;date:string;venue:string;mode:string}[]|undefined;
  const create=useMutation(eventRef('playBeta:create')),remove=useMutation(eventRef('playBeta:remove'));
  const poster=useMutation(eventRef('playBeta:poster'));
  const [step,setStep]=useState<'import'|'details'|'mode'|null>(null),[values,setValues]=useState<Values>(blank);
  const [camera,setCamera]=useState<'ticket'|'poster'|null>(null),[posterFile,setPosterFile]=useState<File|null>(null);
  const [posterUrl,setPosterUrl]=useState(''),[hash,setHash]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('');
  const [created,setCreated]=useState(''),[deleting,setDeleting]=useState('');
  useEffect(()=>{if(!posterFile){setPosterUrl('');return;}const url=URL.createObjectURL(posterFile);setPosterUrl(url);return()=>URL.revokeObjectURL(url);},[posterFile]);
  function open(s:'import'|'details'){setValues(blank);setHash('');setPosterFile(null);setError('');setCreated('');setStep(s);}
  function change(key:keyof Values,value:string){setValues(v=>({...v,[key]:value}));}
  async function importFile(file:File){
    setError('');if(!types.includes(file.type)||file.size>20*1024*1024){setError('Choose a PNG, JPG, WEBP or PDF under 20 MB.');return;}
    setBusy(true);
    try{
      const h=await fingerprint(file);setHash(h);
      try{const v=await extractTicket(file);setValues({...blank,name:v.eventName,date:v.eventDate,venue:[v.venue,v.city].filter(Boolean).join(', '),time:v.eventTime});}
      catch{setError('Text extraction was unavailable. Enter the details from your ticket manually.');}
      setStep('details');
    }catch{setError('Could not read the file. Try another file or enter details manually.');}finally{setBusy(false);}
  }
  async function uploadPoster(id:string,file:File){
    const token=await auth.currentUser?.getIdToken();if(!token)throw Error('Sign in again to upload the poster.');
    const site=import.meta.env.VITE_CONVEX_SITE_URL||'https://fantastic-labrador-205.eu-west-1.convex.site';
    const params=new URLSearchParams({id,visibility:'private'});
    const res=await fetch(site.replace(/\/$/,'')+'/shared-media?'+params,{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':file.type},body:file});
    if(!res.ok)throw Error('Poster upload failed.');
    const result=await res.json();await poster({experienceId:id,mediaId:result.mediaId});
  }
  async function begin(mode:'solo'|'friends'){
    setBusy(true);setError('');
    try{
      const {end,...details}=values;
      const id=await create({...details,zone:Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC',mode,...(end?{endAt:new Date(end).getTime()}:{}),...(hash?{fingerprint:hash}:{})});
      setCreated(id);
      if(posterFile)await uploadPoster(id,posterFile);
      window.location.assign('/experience/'+id+(mode==='friends'?'?invite=1':''));
    }catch(e){setError(e instanceof Error?e.message:'Could not start Play Beta.');}finally{setBusy(false);}
  }
  function review(e:FormEvent){e.preventDefault();setError('');setStep('mode');}
  function selectPoster(file?:File){if(!file)return;if(!types.slice(0,3).includes(file.type)||file.size>20*1024*1024){setError('Choose an image under 20 MB.');return;}setError('');setPosterFile(file);}
  return <section className="space-y-4 rounded-2xl border border-black/10 bg-white p-5 dark:border-white/10 dark:bg-[#14171e]">
    <div><span className="rounded-full border border-black/10 px-2 py-0.5 text-xs font-semibold dark:border-white/15">BETA</span>
      <h2 className="mt-2 text-xl font-bold">Want to play before checking in?</h2>
      <p className="mt-1 text-sm opacity-70">Start an experience using your event details or import your ticket.</p></div>
    <div className="flex flex-wrap gap-2"><button className={primary} onClick={()=>open('details')}>Enter event details</button>
      <button className={secondary} onClick={()=>open('import')}>Import ticket</button></div>
    {!!rows?.length&&<div className="space-y-2 border-t border-black/10 pt-4 dark:border-white/10"><h3 className="font-semibold">Your Beta experiences</h3>
      {rows.map(r=><article key={r.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-black/10 p-3 dark:border-white/10">
        <div><strong>{r.name}</strong><p className="text-xs opacity-70">{r.date} · {r.venue} · Unverified participation</p></div>
        <div className="flex gap-2"><a className={primary} href={'/experience/'+r.experienceId}>Resume</a>
          {deleting===r.id?<><button className={secondary} disabled={busy} onClick={()=>{setBusy(true);void remove({id:r.id}).then(()=>setDeleting('')).catch(e=>setError(String(e))).finally(()=>setBusy(false));}}>Confirm delete</button><button className={secondary} onClick={()=>setDeleting('')}>Cancel</button></>:
          <button className={secondary} onClick={()=>setDeleting(r.id)}>Delete</button>}</div>
      </article>)}</div>}
    {!step&&error&&<p role="alert" className="text-sm text-red-600">{error}</p>}
    {step&&<div role="dialog" aria-modal="true" aria-label="Play Beta" className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 sm:items-center sm:p-4">
      <section className="max-h-[92dvh] w-full max-w-lg space-y-4 overflow-y-auto rounded-t-3xl bg-white p-5 dark:bg-[#14171e] sm:rounded-3xl">
        <header className="flex items-center justify-between"><h2 className="text-xl font-bold">{step==='import'?'Import ticket':step==='details'?'Review event details':'How do you want to play?'}</h2>
          <button disabled={busy} aria-label="Close" onClick={()=>setStep(null)}><X size={20}/></button></header>
        {step==='import'&&<div className="space-y-3">
          <p className="text-sm opacity-70">Choose a ticket. You can correct the extracted details before continuing.</p>
          <label className={secondary+' block cursor-pointer'}>Upload image<input className="sr-only" type="file" accept="image/png,image/jpeg,image/webp" disabled={busy} onChange={e=>{const f=e.target.files?.[0];if(f)void importFile(f);}}/></label>
          <label className={secondary+' block cursor-pointer'}>Upload PDF<input className="sr-only" type="file" accept="application/pdf" disabled={busy} onChange={e=>{const f=e.target.files?.[0];if(f)void importFile(f);}}/></label>
          <button className={secondary} disabled={busy} onClick={()=>setCamera('ticket')}><Camera size={16} className="mr-2 inline"/>Take a picture</button>
          <button className="block text-sm text-blue-600" onClick={()=>setStep('details')}>Enter details manually</button>
        </div>}
        {step==='details'&&<form onSubmit={review} className="space-y-3">
          <p className="text-sm opacity-70">Review the details. This does not verify your ticket or attendance.</p>
          <label className="block text-sm">Event name<input required maxLength={120} className={field} value={values.name} onChange={e=>change('name',e.target.value)}/></label>
          <label className="block text-sm">Event date<input required type="date" className={field} value={values.date} onChange={e=>change('date',e.target.value)}/></label>
          <label className="block text-sm">Venue or location<input required maxLength={240} className={field} value={values.venue} onChange={e=>change('venue',e.target.value)}/></label>
          <label className="block text-sm">Start time (optional)<input type="time" className={field} value={values.time} onChange={e=>change('time',e.target.value)}/></label>
          <label className="block text-sm">Event end (optional, enables Wrapped)<input type="datetime-local" className={field} value={values.end} onChange={e=>change('end',e.target.value)}/></label>
          <label className="block text-sm">Description (optional)<textarea maxLength={2000} className={field} value={values.description} onChange={e=>change('description',e.target.value)}/></label>
          <div className="flex flex-wrap gap-2"><label className={secondary+' cursor-pointer'}>Upload poster<input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={e=>selectPoster(e.target.files?.[0])}/></label>
            <button type="button" className={secondary} onClick={()=>setCamera('poster')}>Capture poster</button></div>
          {posterUrl&&<img src={posterUrl} alt="Poster preview" className="max-h-32 rounded-xl"/>}
          <button className={primary}>Continue</button>
        </form>}
        {step==='mode'&&<div className="space-y-3"><p className="font-semibold">{values.name}</p><p className="text-sm opacity-70">{values.date} · {values.venue}</p>
          {!created?<><button disabled={busy} className={primary+' w-full'} onClick={()=>void begin('solo')}>Play Solo</button>
            <button disabled={busy} className={secondary+' w-full'} onClick={()=>void begin('friends')}>Play With Friends</button>
            <button disabled={busy} className="text-sm text-blue-600" onClick={()=>setStep('details')}>Edit details</button></>:
            <><button disabled={busy||!posterFile} className={secondary} onClick={()=>{setBusy(true);setError('');void uploadPoster(created,posterFile!).then(()=>window.location.assign('/experience/'+created)).catch(e=>setError(String(e))).finally(()=>setBusy(false));}}>Retry poster upload</button>
              <a className={primary+' inline-block'} href={'/experience/'+created}>Open created experience</a></>}
        </div>}
        {busy&&<p role="status" className="text-sm">Working…</p>}
        {error&&<p role="alert" className="text-sm text-red-600">{error}</p>}
      </section>
    </div>}
    {camera&&<CameraCapture close={()=>setCamera(null)} onFile={file=>{if(camera==='ticket')void importFile(file);else selectPoster(file);}}/>}
  </section>;
}
