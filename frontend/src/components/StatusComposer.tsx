import { useEffect, useState } from 'react';
import { useMutation } from 'convex/react';
import { makeFunctionReference } from 'convex/server';

const ref=(name:string)=>makeFunctionReference(name) as any;
type Friend={owner:string;name:string};
const field='w-full rounded-xl border border-black/15 bg-transparent p-3 dark:border-white/15';
export function StatusComposer({friends,onClose,onPublished}:{friends:Friend[];onClose:()=>void;onPublished:()=>void}){
  const [type,setType]=useState<'text'|'image'|'video'>('text');
  const [text,setText]=useState(''),[file,setFile]=useState<File|null>(null),[url,setUrl]=useState('');
  const [background,setBackground]=useState('#2459e8'),[color,setColor]=useState('#ffffff');
  const [alignment,setAlignment]=useState<'left'|'center'|'right'>('center');
  const [position,setPosition]=useState(50),[fit,setFit]=useState<'cover'|'contain'>('contain');
  const [audience,setAudience]=useState<'connections'|'exclude'|'selected'>('connections');
  const [people,setPeople]=useState<string[]>([]),[error,setError]=useState(''),[progress,setProgress]=useState<number|null>(null);
  const upload=useMutation(ref('chats:uploadUrl')),create=useMutation(ref('chats:createStatus'));
  useEffect(()=>{if(!file){setUrl('');return;}const src=URL.createObjectURL(file);setUrl(src);return()=>URL.revokeObjectURL(src)},[file]);
  async function publish(){
    setError('');
    try{
      if(type!=='text'&&!file)throw Error('Choose a file first.');
      if(type==='text'&&!text.trim())throw Error('Write a status first.');
      setProgress(0);
      let media=file;
      if(type==='image'&&file&&(fit==='cover'||position!==50)){
        const bitmap=await createImageBitmap(file);const canvas=document.createElement('canvas');
        canvas.width=1080;canvas.height=1920;const ctx=canvas.getContext('2d')!;
        const scale=Math.max(1080/bitmap.width,1920/bitmap.height),w=bitmap.width*scale,h=bitmap.height*scale;
        ctx.drawImage(bitmap,(1080-w)/2,(1920-h)*position/100,w,h);bitmap.close();
        const blob=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error('Could not crop image.')),'image/jpeg',.9));
        media=new File([blob],'status.jpg',{type:'image/jpeg'});
      }
      let storageId:string|undefined;
      if(type!=='text'&&media){
        const target=await upload({});
        storageId=await new Promise<string>((resolve,reject)=>{
          const xhr=new XMLHttpRequest();xhr.open('POST',target);xhr.setRequestHeader('Content-Type',media!.type);
          xhr.upload.onprogress=e=>{if(e.lengthComputable)setProgress(Math.round(e.loaded/e.total*100))};
          xhr.onerror=()=>reject(Error('Upload failed.'));
          xhr.onload=()=>{try{if(xhr.status<200||xhr.status>=300)throw Error('Upload failed.');resolve(JSON.parse(xhr.responseText).storageId)}catch(e){reject(e)}};
          xhr.send(media);
        });
      }
      await create({text,background,textColor:color,alignment,audience,people,...(storageId?{storageId,mediaType:type}: {})});
      onPublished();
    }catch(e){setError(e instanceof Error?e.message:'Could not publish status.')}finally{setProgress(null)}
  }
  return <div className="fixed inset-0 z-50 grid place-items-center bg-black/55 p-3" onClick={onClose}>
    <section role="dialog" aria-modal="true" aria-label="Add status" onClick={e=>e.stopPropagation()} className="max-h-[95vh] w-full max-w-lg space-y-3 overflow-y-auto rounded-3xl bg-white p-5 dark:bg-[#15181e]">
      <header className="flex justify-between"><h2 className="text-xl font-bold">Add status</h2><button onClick={onClose}>Close</button></header>
      <div className="flex gap-2">{(['text','image','video'] as const).map(t=><button key={t} onClick={()=>{setType(t);setFile(null)}} className={'rounded-xl px-4 py-2 text-sm '+(t===type?'bg-blue-600 text-white':'border border-black/15')}>{t==='image'?'Photo':t==='video'?'Video':'Text'}</button>)}</div>
      {type!=='text'&&<input type="file" accept={type==='image'?'image/jpeg,image/png,image/webp':'video/mp4,video/webm'} onChange={e=>{
        const f=e.target.files?.[0];if(!f)return;
        if(f.size>20*1024*1024||!(type==='image'?['image/jpeg','image/png','image/webp']:['video/mp4','video/webm']).includes(f.type)){setError('Choose a supported file under 20 MB.');setFile(null);return;}
        setError('');setFile(f);
      }}/>}
      <div className="grid h-56 place-items-center overflow-hidden rounded-2xl" style={{backgroundColor:background,color}}>
        {url&&type==='image'?<img src={url} alt="Status preview" className="h-full w-full" style={{objectFit:fit,objectPosition:`center ${position}%`}}/>:
          url&&type==='video'?<video src={url} controls playsInline className="h-full w-full object-contain"/>:
          <p className="w-full whitespace-pre-wrap p-5 text-xl font-semibold" style={{textAlign:alignment}}>{text||'Your status preview'}</p>}
      </div>
      {type==='image'&&<div className="flex items-center gap-3 text-sm"><select value={fit} onChange={e=>setFit(e.target.value as typeof fit)}><option value="contain">Fit</option><option value="cover">Crop</option></select><label className="flex items-center gap-2">Position <input type="range" min="0" max="100" value={position} onChange={e=>setPosition(+e.target.value)}/></label></div>}
      <textarea className={field} maxLength={500} value={text} onChange={e=>setText(e.target.value)} placeholder={type==='text'?'Write your status':'Add a caption'}/>
      {type==='text'&&<div className="flex flex-wrap items-center gap-3 text-sm"><label>Background <input type="color" value={background} onChange={e=>setBackground(e.target.value)}/></label><label>Text <input type="color" value={color} onChange={e=>setColor(e.target.value)}/></label><select value={alignment} onChange={e=>setAlignment(e.target.value as typeof alignment)}>{['left','center','right'].map(a=><option key={a}>{a}</option>)}</select></div>}
      <select className={field} value={audience} onChange={e=>{setAudience(e.target.value as typeof audience);setPeople([])}}><option value="connections">My Contacts</option><option value="exclude">My Contacts Except...</option><option value="selected">Only Share With...</option></select>
      {audience!=='connections'&&<div className="max-h-32 overflow-y-auto">{friends.map(f=><label key={f.owner} className="flex gap-2 p-1 text-sm"><input type="checkbox" checked={people.includes(f.owner)} onChange={e=>setPeople(old=>e.target.checked?[...old,f.owner]:old.filter(x=>x!==f.owner))}/>{f.name}</label>)}</div>}
      {error&&<p role="alert" className="text-sm text-red-600">{error}</p>}
      <button disabled={progress!==null} onClick={()=>void publish()} className="w-full rounded-xl bg-blue-600 p-3 font-semibold text-white">{progress===null?'Publish status':`Publishing ${progress}%`}</button>
    </section>
  </div>;
}
