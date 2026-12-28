import { useState } from 'react';
import { useMutation } from 'convex/react';
import { makeFunctionReference } from 'convex/server';
type Person={owner:string;name:string;avatarUrl?:string|null;connected?:boolean;outgoingPending?:boolean;incomingRequestId?:string};
type Picker=Navigator & {contacts?:{select:(p:string[],o:{multiple:boolean})=>Promise<{name?:string[];tel?:string[]}[]>}};
const countries=[['+234','Nigeria'],['+1','United States / Canada'],['+44','United Kingdom'],['+233','Ghana'],['+27','South Africa'],['+254','Kenya'],['+91','India'],['+61','Australia'],['+49','Germany'],['+33','France'],['+971','UAE']];
const ref=(n:string)=>makeFunctionReference(n) as any;
export function ContactDiscovery({onPerson}:{onPerson:(p:Person)=>void}){
  const [code,setCode]=useState('+234'),[number,setNumber]=useState(''),[results,setResults]=useState<Person[]|null>(null);
  const [busy,setBusy]=useState(false),[message,setMessage]=useState('');
  const match=useMutation(ref('contacts:match'));
  async function lookup(phones:string[]){
    setBusy(true);setMessage('');setResults(null);
    try{
      if(!phones.length||phones.length>100)throw Error('Choose up to 100 phone numbers.');
      const found=await match({phones}) as Person[];setResults(found);
      if(!found.length)setMessage('No Tocket account found with this number.');
    }catch(e){setMessage(e instanceof Error?e.message:'Search failed.')}finally{setBusy(false)}
  }
  function search(){
    const raw=number.replace(/[\s().-]/g,'');
    const phone=raw.startsWith('+')?raw:code+raw.replace(/^0/,'');
    if(!/^\+[1-9]\d{7,14}$/.test(phone)){setMessage('Enter a valid international phone number.');return;}
    void lookup([phone]);
  }
  async function importContacts(){
    const picker=(navigator as Picker).contacts;
    if(!picker){setMessage('Contact import is unavailable in this browser. Enter a phone number below.');return;}
    try{const contacts=await picker.select(['name','tel'],{multiple:true});if(contacts.length)await lookup(contacts.flatMap(c=>c.tel||[]));}
    catch{setMessage('Contact access was cancelled or unavailable. You can still search by phone number.')}
  }
  async function invite(){
    const url='https://tocket.vercel.app/';
    if(navigator.share){try{await navigator.share({title:'Join Tocket',url});return}catch{return}}
    window.location.href='sms:?body='+encodeURIComponent('Join me on Tocket: '+url);
  }
  return <section className="mt-4 space-y-3 rounded-2xl border border-black/10 p-3 dark:border-white/10">
    <button disabled={busy} onClick={()=>void importContacts()} className="w-full rounded-xl bg-blue-600 p-2.5 text-sm font-semibold text-white">Import Contacts</button>
    <p className="text-center text-xs opacity-60">Or add by phone number</p>
    <div className="flex gap-2"><select aria-label="Country code" value={code} onChange={e=>setCode(e.target.value)} className="max-w-28 rounded-xl border border-black/15 bg-transparent p-2 dark:border-white/15">{countries.map(([c,n])=><option key={c} value={c}>{n} {c}</option>)}</select>
      <input aria-label="Phone number" type="tel" value={number} onChange={e=>setNumber(e.target.value)} placeholder="Phone number" className="min-w-0 flex-1 rounded-xl border border-black/15 bg-transparent px-2 dark:border-white/15"/>
      <button disabled={busy} onClick={search} className="rounded-xl border border-black/15 px-3 text-sm dark:border-white/15">{busy?'Searching…':'Search'}</button></div>
    {message&&<p role="status" className="text-sm">{message}</p>}
    {results?.map(p=><div key={p.owner} className="flex items-center gap-2 rounded-xl border border-black/10 p-2 dark:border-white/10">
      {p.avatarUrl&&<img src={p.avatarUrl} alt="" className="h-9 w-9 rounded-full object-cover"/>}<strong className="flex-1 text-sm">{p.name}</strong>
      <button className="rounded-lg bg-blue-600 px-3 py-2 text-xs text-white" onClick={()=>onPerson(p)}>{p.connected?'Message':p.outgoingPending?'Pending':p.incomingRequestId?'Accept':'Add friend'}</button></div>)}
    {results?.length===0&&<button className="text-sm font-semibold text-blue-600" onClick={()=>void invite()}>Invite to Tocket</button>}
  </section>;
}
