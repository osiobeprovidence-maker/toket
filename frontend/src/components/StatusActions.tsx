import { useState } from 'react';
import { useMutation, useQuery } from 'convex/react';
import { makeFunctionReference } from 'convex/server';
const ref=(n:string)=>makeFunctionReference(n) as any;
export function StatusActions({id,mine,count,onError}:{id:string;mine:boolean;count:number;onError:(s:string)=>void}){
  const [open,setOpen]=useState(false);
  const viewers=useQuery(ref('chats:statusViewers'),mine&&open?{statusId:id}:'skip') as {name:string;avatarUrl?:string;reaction?:string}[]|undefined;
  const react=useMutation(ref('chats:reactToStatus')),remove=useMutation(ref('chats:deleteStatus'));
  async function run(fn:()=>Promise<unknown>){try{await fn()}catch(e){onError(String(e))}}
  return <div className="relative flex items-center gap-2 text-sm">
    {mine?<><button onClick={()=>setOpen(!open)}>{count} views</button><button onClick={()=>void run(async()=>{await remove({statusId:id});setOpen(false)})}>Delete</button></>:
      ['👍','❤️','😂','🎉'].map(emoji=><button key={emoji} aria-label={'React '+emoji} onClick={()=>void run(()=>react({statusId:id,reaction:emoji}))}>{emoji}</button>)}
    {open&&mine&&<div className="absolute bottom-10 left-0 z-30 max-h-64 w-56 space-y-2 overflow-y-auto rounded-xl bg-[#242832] p-3 text-white shadow-xl">
      {!viewers?<p>Loading viewers…</p>:!viewers.length?<p>No viewers yet.</p>:viewers.map((v,i)=><div key={i} className="flex items-center gap-2">{v.avatarUrl&&<img src={v.avatarUrl} alt="" className="h-7 w-7 rounded-full object-cover"/>}{v.name} {v.reaction}</div>)}
    </div>}
  </div>;
}
