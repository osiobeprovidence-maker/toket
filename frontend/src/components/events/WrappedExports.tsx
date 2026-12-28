import { useEffect, useRef, useState } from 'react';
import { auth } from '../../firebase/config';
import { useMutation, useQuery } from 'convex/react';
import { makeFunctionReference } from 'convex/server';
import { loadMemory, type Slide, type Story } from './TocketWrapped';

type ExportFile={name:string;blob:Blob};
const button='rounded-xl border border-black/15 px-3 py-2 text-sm font-semibold disabled:opacity-45';
const primary='rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-45';

function saveFile(file:ExportFile) {
  const url=URL.createObjectURL(file.blob),a=document.createElement('a');
  a.href=url;a.download=file.name;a.click();window.setTimeout(()=>URL.revokeObjectURL(url),30000);
}
async function cached(key:string,value?:ExportFile[]):Promise<ExportFile[]|undefined> {
  if(!('indexedDB' in window))return;
  return new Promise(resolve=>{
    const request=indexedDB.open('tocket-wrapped-exports',1);
    request.onupgradeneeded=()=>request.result.createObjectStore('exports');
    request.onerror=()=>resolve(undefined);
    request.onsuccess=()=>{
      const db=request.result;
      try{
        const tx=db.transaction('exports',value?'readwrite':'readonly'),store=tx.objectStore('exports');
        const op=value?store.put(value,key):store.get(key);
        op.onsuccess=()=>resolve(value||op.result as ExportFile[]|undefined);
        op.onerror=()=>resolve(undefined);
        tx.oncomplete=()=>db.close();tx.onerror=()=>{db.close();resolve(undefined)};
      }catch{db.close();resolve(undefined)}
    };
  });
}
function wrap(ctx:CanvasRenderingContext2D,text:string,x:number,y:number,width:number,line:number) {
  let row='';
  for(const word of text.split(/\s+/)){
    const next=row?row+' '+word:word;
    if(ctx.measureText(next).width>width&&row){ctx.fillText(row,x,y);y+=line;row=word;}else row=next;
  }
  if(row)ctx.fillText(row,x,y);
  return y+line;
}
type Visual={element:ImageBitmap|HTMLVideoElement;dispose:()=>void};
async function visual(slide:Slide,include:boolean):Promise<Visual|undefined> {
  if(!include||!slide.memory)return;
  const blob=await loadMemory(slide.memory);
  if(blob.type.startsWith('image/')){
    const bitmap=await createImageBitmap(blob);
    return {element:bitmap,dispose:()=>bitmap.close()};
  }
  if(blob.type.startsWith('video/')){
    const url=URL.createObjectURL(blob),video=document.createElement('video');
    video.muted=true;video.playsInline=true;video.src=url;
    try{
      await new Promise<void>((resolve,reject)=>{video.onloadeddata=()=>resolve();video.onerror=()=>reject(Error('Video unavailable.'));});
      return {element:video,dispose:()=>{video.pause();URL.revokeObjectURL(url);}};
    }catch(e){URL.revokeObjectURL(url);throw e;}
  }
}
function draw(ctx:CanvasRenderingContext2D,slide:Slide,story:Story,media?:Visual,phase=1) {
  const {width:w,height:h}=ctx.canvas,gradient=ctx.createLinearGradient(0,0,w,h);
  gradient.addColorStop(0,slide.accent);gradient.addColorStop(1,'#171032');
  ctx.fillStyle=gradient;ctx.fillRect(0,0,w,h);
  const scale=w/1080;ctx.save();ctx.scale(scale,scale);
  ctx.fillStyle='#fff';ctx.font='bold 36px system-ui';ctx.fillText('TOCKET WRAPPED',80,120);
  ctx.save();ctx.globalAlpha=Math.min(1,0.35+phase*2);
  ctx.font='900 82px system-ui';let y=wrap(ctx,slide.headline,80,310,920,95)+55;
  ctx.font='500 42px system-ui';
  const lines=slide.memory?[story.name,story.date]:slide.lines;
  for(const line of lines.slice(0,5)){if(y>1250)break;y=wrap(ctx,line,80,y,920,56)+18;}
  ctx.restore();
  if(media){
    const el=media.element,sw=el instanceof HTMLVideoElement?el.videoWidth:el.width,sh=el instanceof HTMLVideoElement?el.videoHeight:el.height;
    if(sw&&sh){
      const factor=Math.max(920/sw,520/sh),dw=sw*factor,dh=sh*factor;
      ctx.save();ctx.beginPath();ctx.rect(80,1260,920,520);ctx.clip();
      ctx.drawImage(el,80+(920-dw)/2,1260+(520-dh)/2,dw,dh);ctx.restore();
    }
  }
  ctx.font='bold 34px system-ui';wrap(ctx,story.name,80,1850,920,42);
  if(story.beta){ctx.font='26px system-ui';ctx.fillText('Play Beta · Unverified participation',80,1890);}
  ctx.restore();
}
function exportSlides(slides:Slide[],story:Story,include:boolean):Slide[] {
  const base=slides.filter(s=>
    (s.title!=='Tocket Play'||story.activities.length>0) &&
    (s.title!=='Your Moments'&&s.title!=='Highlight'||!!s.memory) &&
    (s.title!=='Crowd comparison'||!!story.comparison.personal) &&
    (s.title!=='Achievements'||story.achievements.length>0));
  if(include)for(const m of story.memories){
    if(base.some(s=>s.memory?.key===m.key))continue;
    base.push({title:'Moment '+(base.length+1),headline:'YOUR MOMENTS',lines:[story.name,story.date],memory:m,accent:'#2462b9'});
  }
  return base;
}
async function images(slides:Slide[],story:Story,include:boolean,progress:(n:number)=>void) {
  const files:ExportFile[]=[];
  for(let i=0;i<slides.length;i++){
    const canvas=document.createElement('canvas');canvas.width=1080;canvas.height=1920;
    const ctx=canvas.getContext('2d');if(!ctx)throw Error('Image export is unavailable.');
    const media=await visual(slides[i],include);
    try{draw(ctx,slides[i],story,media);}finally{media?.dispose();}
    const blob=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error('Image export failed.')),'image/png'));
    files.push({name:'tocket-wrapped-'+(i+1)+'.png',blob});progress((i+1)/slides.length);
  }
  return files;
}
async function video(slides:Slide[],story:Story,include:boolean,progress:(n:number)=>void):Promise<ExportFile[]> {
  if(!window.MediaRecorder||!HTMLCanvasElement.prototype.captureStream)throw Error('Video export is unsupported in this browser. You can still download images.');
  const mime=['video/webm;codecs=vp9','video/webm;codecs=vp8','video/webm','video/mp4'].find(t=>MediaRecorder.isTypeSupported(t));
  if(!mime)throw Error('Video export is unsupported in this browser.');
  const canvas=document.createElement('canvas');canvas.width=720;canvas.height=1280;
  const context=canvas.getContext('2d');if(!context)throw Error('Video export is unavailable.');
  const ctx:CanvasRenderingContext2D=context;
  const media: (Visual|undefined)[]=[];
  let stream:MediaStream|undefined,rec:MediaRecorder|undefined;
  try{
    for(const slide of slides)media.push(await visual(slide,include));
    stream=canvas.captureStream(30);rec=new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:5000000});
    const chunks:Blob[]=[];
    const done=new Promise<Blob>((resolve,reject)=>{
      rec!.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};
      rec!.onstop=()=>resolve(new Blob(chunks,{type:mime.split(';')[0]}));
      rec!.onerror=()=>reject(Error('Video recording failed.'));
    });
    draw(ctx,slides[0],story,media[0]);rec.start();
    const duration=slides.length*3000,start=performance.now();let last=-1;
    await new Promise<void>(resolve=>{
      function frame(now:number){
        const elapsed=Math.min(duration,now-start),i=Math.min(slides.length-1,Math.floor(elapsed/3000)),phase=(elapsed-i*3000)/3000;
        if(i!==last){
          if(last>=0&&media[last]?.element instanceof HTMLVideoElement)(media[last]!.element as HTMLVideoElement).pause();
          const el=media[i]?.element;if(el instanceof HTMLVideoElement){el.currentTime=0;void el.play().catch(()=>{});}
          last=i;
        }
        if(i>0&&phase<0.18){
          draw(ctx,slides[i-1],story,media[i-1]);
          ctx.save();ctx.globalAlpha=phase/0.18;
          const layer=document.createElement('canvas');layer.width=canvas.width;layer.height=canvas.height;
          const lc=layer.getContext('2d');if(lc){draw(lc,slides[i],story,media[i],phase);ctx.drawImage(layer,0,0);}
          ctx.restore();
        }else draw(ctx,slides[i],story,media[i],phase);
        progress(elapsed/duration);
        if(elapsed<duration)requestAnimationFrame(frame);else resolve();
      }requestAnimationFrame(frame);
    });
    rec.stop();const blob=await done;if(!blob.size)throw Error('Video recording produced no file.');
    return [{name:'tocket-wrapped.'+(mime.includes('mp4')?'mp4':'webm'),blob}];
  }finally{
    if(rec?.state==='recording')rec.stop();
    stream?.getTracks().forEach(t=>t.stop());media.forEach(m=>m?.dispose());
  }
}
// Store PNGs without recompressing them in a standard ZIP archive.
export async function zipFiles(files:ExportFile[]):Promise<Blob>{
  const parts:BlobPart[]=[],central:BlobPart[]=[];let offset=0,centralSize=0;
  const table=Array.from({length:256},(_,n)=>{let c=n;for(let k=0;k<8;k++)c=c&1?0xedb88320^(c>>>1):c>>>1;return c>>>0;});
  const header=(length:number)=>new DataView(new ArrayBuffer(length));
  for(const file of files){
    const bytes=new Uint8Array(await file.blob.arrayBuffer()),name=new TextEncoder().encode(file.name);
    let crc=0xffffffff;for(const b of bytes)crc=table[(crc^b)&255]^(crc>>>8);crc=(crc^0xffffffff)>>>0;
    const local=header(30);local.setUint32(0,0x04034b50,true);local.setUint32(14,crc,true);local.setUint32(18,bytes.length,true);local.setUint32(22,bytes.length,true);local.setUint16(26,name.length,true);
    const entry=header(46);entry.setUint32(0,0x02014b50,true);entry.setUint16(4,20,true);entry.setUint16(6,20,true);entry.setUint32(16,crc,true);entry.setUint32(20,bytes.length,true);entry.setUint32(24,bytes.length,true);entry.setUint16(28,name.length,true);entry.setUint32(42,offset,true);
    parts.push(local.buffer,name,bytes);central.push(entry.buffer,name);
    offset+=30+name.length+bytes.length;centralSize+=46+name.length;
  }
  const end=header(22);end.setUint32(0,0x06054b50,true);end.setUint16(8,files.length,true);end.setUint16(10,files.length,true);end.setUint32(12,centralSize,true);end.setUint32(16,offset,true);
  return new Blob([...parts,...central,end.buffer],{type:'application/zip'});
}
export function WrappedExports({story,ticketId,slides,close}:{story:Story;ticketId:string;slides:Slide[];close:()=>void}){
  const link=useQuery(makeFunctionReference('wrapped:linkState') as any,story.beta?'skip':{ticketId}) as string|null|undefined;
  const setLink=useMutation(makeFunctionReference('wrapped:setLink') as any);
  const [linkBusy,setLinkBusy]=useState(false);
  const [include,setInclude]=useState(false),[kind,setKind]=useState<'images'|'video'>('images');
  const [files,setFiles]=useState<ExportFile[]>([]),[urls,setUrls]=useState<string[]>([]),[index,setIndex]=useState(0);
  const [state,setState]=useState<'idle'|'generating'|'ready'|'failed'>('idle'),[progress,setProgress]=useState(0),[message,setMessage]=useState('');
  const mounted=useRef(true);
  useEffect(()=>{mounted.current=true;return()=>{mounted.current=false}},[]);
  useEffect(()=>{const next=files.map(f=>URL.createObjectURL(f.blob));setUrls(next);return()=>next.forEach(u=>URL.revokeObjectURL(u));},[files]);
  const selected=files[index];
  function reset(){setFiles([]);setIndex(0);setState('idle');setMessage('');setProgress(0);}
  async function generate(){
    setState('generating');setProgress(0);setMessage('');
    const key=JSON.stringify([auth.currentUser?.uid,ticketId,story.revision,story.memories.map(m=>m.key),kind,include,'export-v1']);
    try{
      let result=await cached(key);
      if(!result?.length){
        const content=exportSlides(slides,story,include);
        result=kind==='images'?await images(content,story,include,setProgress):await video(content,story,include,setProgress);
        if(auth.currentUser)void cached(key,result);
      }
      if(mounted.current){setFiles(result);setIndex(0);setState('ready');}
    }catch(e){if(mounted.current){setState('failed');setMessage(e instanceof Error?e.message:'Export failed.');}}
  }
  async function share(file:ExportFile){
    const f=new File([file.blob],file.name,{type:file.blob.type});
    try{
      if(navigator.canShare?.({files:[f]})&&navigator.share)await navigator.share({files:[f],title:'Tocket Wrapped'});
      else {saveFile(file);setMessage('File downloaded. Open your preferred app and attach it from Downloads.');}
    }catch(e){if(!(e instanceof Error&&e.name==='AbortError'))setMessage('Sharing could not be completed. Download the file and share it from your device.');}
  }
  async function downloadAll(){
    if(files.length===1){saveFile(files[0]);return;}
    try{saveFile({name:'tocket-wrapped-images.zip',blob:await zipFiles(files)});}catch{setMessage('Could not prepare the image collection. Download individual slides instead.');}
  }
  async function publicLink(enabled:boolean){
    setLinkBusy(true);setMessage('');
    try{
      if(enabled&&link){
        await navigator.clipboard.writeText(window.location.origin+'/wrapped/shared/'+link);
        setMessage('Public link copied.');
      }else{
        const token=enabled?Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>b.toString(16).padStart(2,'0')).join(''):undefined;
        await setLink({ticketId,enabled,...(token?{token}:{})});
        setMessage(enabled?'Public link enabled. Copy it when ready.':'Public link disabled.');
      }
    }catch{setMessage('Could not update or copy the link.');}finally{setLinkBusy(false);}
  }
  return <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/70 p-3 text-black">
    <section role="dialog" aria-label="Wrapped downloads" className="max-h-full w-full overflow-y-auto rounded-2xl bg-white p-4 shadow-xl sm:p-6">
      <header className="flex items-center justify-between gap-3"><h3 className="text-xl font-bold">Download and share</h3><button disabled={state==='generating'} onClick={close} className={button}>Close</button></header>
      <p className="mt-2 text-sm text-gray-600">Preview your vertical export before sharing. Personal media is excluded unless you choose to include it.</p>
      <div className="my-3 flex gap-2">{(['images','video'] as const).map(k=><button key={k} disabled={state==='generating'} onClick={()=>{setKind(k);reset();}} className={kind===k?primary:button}>{k==='images'?'Images':'Video'}</button>)}</div>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={include} disabled={state==='generating'} onChange={e=>{setInclude(e.target.checked);reset();}}/>Include my accessible photos and videos</label>
      {state==='generating'?<div role="status" className="my-4"><p>Generating {kind} · {Math.round(progress*100)}%</p><progress className="w-full" value={progress} max={1}/></div>:
        state!=='ready'&&<button className={primary+' mt-4'} onClick={()=>void generate()}>{state==='failed'?'Retry generation':'Generate preview'}</button>}
      {state==='ready'&&selected&&<div className="mt-4 space-y-3">
        {urls[index]&&(kind==='video'?<video src={urls[index]} controls playsInline className="mx-auto max-h-64 rounded-xl"/>:<img src={urls[index]} alt={'Wrapped slide '+(index+1)} className="mx-auto max-h-64 rounded-xl"/>)}
        {files.length>1&&<div className="flex items-center justify-center gap-3"><button className={button} disabled={!index} onClick={()=>setIndex(i=>i-1)}>Previous</button><span>{index+1} / {files.length}</span><button className={button} disabled={index===files.length-1} onClick={()=>setIndex(i=>i+1)}>Next</button></div>}
        <div className="flex flex-wrap gap-2"><button className={primary} onClick={()=>saveFile(selected)}>Download {kind==='images'?'slide':'video'}</button>
          {files.length>1&&<button className={button} onClick={()=>void downloadAll()}>Download all images</button>}
          <button className={button} onClick={()=>void share(selected)}>Share {kind==='images'?'image':'video'}</button></div>
      </div>}
      {message&&<p role="status" className="mt-3 text-sm">{message}</p>}
      {!story.beta&&<div className="mt-4 space-y-2 border-t border-black/10 pt-3">
        <p className="text-sm font-semibold">Public link</p>
        <p className="text-xs text-gray-600">Optional. Shares only the public event name, date and your activity count. No photos, names or private Moments are included.</p>
        {link?<><button className={button} disabled={linkBusy} onClick={()=>void publicLink(true)}>Copy Wrapped link</button> <button className={button} disabled={linkBusy} onClick={()=>void publicLink(false)}>Disable link</button></>:
          <button className={button} disabled={linkBusy||link===undefined} onClick={()=>void publicLink(true)}>Enable public link</button>}
      </div>}
      <p className="mt-3 text-xs text-gray-600">Available sharing apps depend on your device and the file format.</p>
    </section>
  </div>;
}
