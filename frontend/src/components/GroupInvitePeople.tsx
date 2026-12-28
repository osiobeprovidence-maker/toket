import { useEffect, useState } from 'react';
import { useMutation, useQuery } from 'convex/react';
import { makeFunctionReference } from 'convex/server';
import { Search, ContactRound, Upload, X } from 'lucide-react';

type Person={owner:string;name:string;avatarUrl?:string|null;blocked?:boolean};
type PickerNavigator=Navigator & {contacts?:{select:(properties:string[],options:{multiple:boolean})=>Promise<{tel?:string[]}[]>}};
const ref=(name:string)=>makeFunctionReference(name) as any;
const field='w-full rounded-xl border border-black/15 bg-transparent px-3 py-2.5 text-sm dark:border-white/15';
const outline='rounded-xl border border-black/15 px-3 py-2 text-sm dark:border-white/15';
export function extractPhones(text:string):string[]{
  const lines=text.split(/\r?\n/);
  const source=/BEGIN:VCARD/i.test(text)?lines.filter(l=>/^TEL[;:]/i.test(l)).map(l=>l.slice(l.indexOf(':')+1)).join('\n'):text;
  const phones=source.split(/[\r\n,;"]+/).flatMap(line=>line.match(/(?:\+|00)?\d[\d ().-]{6,}\d/g)||[]);
  return [...new Set(phones.map(p=>p.replace(/[\s().-]/g,'')))].slice(0,100);
}
export function GroupInvitePeople({circleId,memberOwners}:{circleId:string;memberOwners:string[]}){
  const [search,setSearch]=useState(''),[term,setTerm]=useState('');
  const [manual,setManual]=useState(''),[matches,setMatches]=useState<Person[]>([]);
  const [selected,setSelected]=useState<Person[]>([]),[message,setMessage]=useState(''),[busy,setBusy]=useState(false);
  const results=useQuery(ref('chats:searchPeople'),term?{search:term}:'skip') as Person[]|undefined;
  const match=useMutation(ref('contacts:match')),invite=useMutation(ref('circles:invitePeople'));
  const discovery=useQuery(ref('contacts:status')) as {available:boolean;enabled:boolean}|undefined;
  const preference=useMutation(ref('contacts:preference'));
  useEffect(()=>{const timer=setTimeout(()=>setTerm(search.trim()),300);return()=>clearTimeout(timer)},[search]);
  const eligible=(p:Person)=>!p.blocked&&!memberOwners.includes(p.owner);
  function toggle(p:Person){setMessage('');setSelected(old=>old.some(x=>x.owner===p.owner)?old.filter(x=>x.owner!==p.owner):old.length<30?[...old,p]:old)}
  async function run(fn:()=>Promise<void>){setBusy(true);setMessage('');try{await fn()}catch(e){setMessage(e instanceof Error?e.message:'Could not complete this action.')}finally{setBusy(false)}}
  async function lookup(phones:string[]){
    if(!phones.length)throw new Error('No phone numbers found. Enter numbers with country codes.');
    if(phones.length>100)throw new Error('Choose up to 100 contacts.');
    const found=await match({phones}) as Person[];setMatches(found);
    setMessage(found.length?'Select the matching people below. Only discoverable contacts are shown.':'No discoverable Tocket contacts found.');
  }
  async function pick(){const picker=(navigator as PickerNavigator).contacts;if(!picker)throw new Error('Contact picking is unavailable here. Use a file or enter numbers.');const contacts=await picker.select(['tel'],{multiple:true});await lookup(contacts.flatMap(c=>c.tel||[]))}
  const visible=[...new Map([...(term?results||[]:[]),...matches].filter(eligible).map(p=>[p.owner,p])).values()];
  return <div className="space-y-3">
    <div className="relative"><Search size={17} className="pointer-events-none absolute left-3 top-3 opacity-50"/><input aria-label="Search Tocket members" className={field+' pl-9'} placeholder="Search Tocket members" value={search} onChange={e=>setSearch(e.target.value)}/></div>
    <div className="flex flex-wrap gap-2">
      {!!(navigator as PickerNavigator).contacts&&<button disabled={busy} className={outline} onClick={()=>void run(pick)}><ContactRound size={16} className="mr-1 inline"/>Import contacts</button>}
      <label className={outline+' cursor-pointer'}><Upload size={16} className="mr-1 inline"/>Import VCF / CSV<input type="file" accept=".vcf,.csv,text/vcard,text/csv" className="sr-only" onChange={e=>{const f=e.target.files?.[0];e.currentTarget.value='';if(f)void run(async()=>{if(f.size>1024*1024)throw new Error('Choose a contact file under 1 MB.');await lookup(extractPhones(await f.text()))})}}/></label>
    </div>
    <div className="flex gap-2"><input className={field} placeholder="Phone numbers with country codes" value={manual} onChange={e=>setManual(e.target.value)}/><button disabled={busy||!manual.trim()} className={outline} onClick={()=>void run(()=>lookup(extractPhones(manual)))}>Find</button></div>
    <p className="text-xs opacity-60">Only selected numbers are checked. People must have opted into contact discovery. Nigerian local numbers are also supported.</p>
    {discovery?.available&&<label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={discovery.enabled} onChange={e=>{const enabled=e.target.checked;void run(async()=>{await preference({enabled});setMessage('Contact discovery preference saved.')})}} className="accent-blue-600"/>Allow discovery by my verified phone number</label>}
    {message&&<p role="status" className="rounded-xl bg-blue-500/10 p-3 text-sm">{message}</p>}
    <div className="max-h-52 space-y-1 overflow-y-auto">
      {visible.map(p=><label key={p.owner} className="flex min-h-12 cursor-pointer items-center gap-3 rounded-xl px-2 hover:bg-black/5 dark:hover:bg-white/5">
        <input type="checkbox" checked={selected.some(x=>x.owner===p.owner)} onChange={()=>toggle(p)} className="accent-blue-600"/>
        <span className="grid h-9 w-9 place-items-center overflow-hidden rounded-full bg-blue-500/10 text-blue-600">{p.avatarUrl?<img src={p.avatarUrl} alt="" className="h-full w-full object-cover"/>:p.name.slice(0,1)}</span><span className="text-sm font-medium">{p.name}</span>
      </label>)}
      {term&&results?.length===0&&<p className="text-sm opacity-60">No matching members.</p>}
    </div>
    {selected.length>0&&<div className="flex flex-wrap gap-1.5">{selected.map(p=><button key={p.owner} onClick={()=>toggle(p)} className="rounded-full bg-blue-500/10 px-2.5 py-1 text-xs text-blue-600">{p.name} <X size={12} className="inline"/></button>)}</div>}
    <button disabled={busy||!selected.length} className="w-full rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50" onClick={()=>void run(async()=>{
      const result=await invite({circleId,targets:selected.map(p=>p.owner)}) as {sent:number;skipped:number};
      setSelected([]);setMessage(`${result.sent} invitation(s) sent.${result.skipped?` ${result.skipped} already invited or unavailable.`:''}`);
    })}>Send invitations{selected.length?` · ${selected.length}`:''}</button>
  </div>;
}
