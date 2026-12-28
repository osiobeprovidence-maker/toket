import { ImagePlus, Search, UsersRound, X } from 'lucide-react';
import { ChatDrawer } from './ChatDrawer';

type Friend={owner:string;name:string;avatarUrl?:string|null};
type Props={
  name:string;onName:(value:string)=>void;
  search:string;onSearch:(value:string)=>void;
  members:string[];onMembers:(value:string[])=>void;
  friends:Friend[]|undefined;file:File|null;preview:string;
  onFile:(file:File|null)=>void;notice:string;onNotice:(value:string)=>void;
  busy:boolean;onClose:()=>void;onCreate:()=>void;
};
export function CreateGroupDrawer(p:Props){
  const matches=(p.friends??[]).filter(f=>f.name.toLocaleLowerCase().includes(p.search.trim().toLocaleLowerCase()));
  return <ChatDrawer onClose={p.onClose} labelledBy="create-group-title" animated>
    <header className="flex items-center gap-3 border-b border-black/10 pb-4 dark:border-white/10">
      <span className="grid h-10 w-10 place-items-center rounded-xl bg-blue-600/10 text-blue-600"><UsersRound className="h-5 w-5"/></span>
      <div className="min-w-0 flex-1"><h2 id="create-group-title" className="font-bold">Create Group</h2>
        <p className="text-xs opacity-60">Create a group and invite your connections.</p></div>
      <button type="button" onClick={p.onClose} aria-label="Close create group" className="grid h-10 w-10 place-items-center rounded-xl hover:bg-black/5 dark:hover:bg-white/5"><X className="h-5 w-5"/></button>
    </header>
    <form className="flex min-h-0 flex-1 flex-col" onSubmit={e=>{e.preventDefault();if(!p.busy&&p.name.trim().length>=2&&p.members.length<=99)p.onCreate();}}>
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto py-4">
        {p.notice&&<p role="alert" className="rounded-xl bg-red-500/10 p-3 text-sm text-red-600">{p.notice}</p>}
        <label className="block text-sm font-semibold">Group name
          <input autoFocus required minLength={2} maxLength={60} value={p.name} onChange={e=>p.onName(e.target.value)} placeholder="Weekend plans" className="mt-2 min-h-11 w-full rounded-xl border border-black/10 bg-transparent px-3 text-sm dark:border-white/10"/>
        </label>
        <div className="space-y-2">
          <p className="text-sm font-semibold">Group image <span className="font-normal opacity-55">(optional)</span></p>
          {p.preview&&<img src={p.preview} alt="Group image preview" className="h-20 w-20 rounded-2xl object-cover"/>}
          <div className="flex flex-wrap gap-2">
            <label className="flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-black/10 px-3 text-sm font-semibold dark:border-white/10">
              <ImagePlus className="h-4 w-4 text-blue-600"/>{p.file?'Change image':'Add group image'}
              <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={e=>{
                const file=e.target.files?.[0]||null;
                if(file&&(file.size>5*1024*1024||!['image/jpeg','image/png','image/webp'].includes(file.type))){p.onNotice('Choose a JPEG, PNG or WebP image smaller than 5 MB.');e.currentTarget.value='';return;}
                if(file){p.onNotice('');p.onFile(file);}e.currentTarget.value='';
              }}/>
            </label>
            {p.file&&<button type="button" onClick={()=>p.onFile(null)} className="rounded-xl border border-black/10 px-3 text-sm dark:border-white/10">Remove image</button>}
          </div>
        </div>
        <div className="space-y-2">
          <div className="flex items-center justify-between"><h3 className="text-sm font-semibold">Invite connections</h3>
            <span className="text-xs opacity-60" aria-live="polite">{p.members.length} selected</span></div>
          <div className="relative"><Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 opacity-50"/>
            <input value={p.search} onChange={e=>p.onSearch(e.target.value)} placeholder="Search connections" aria-label="Search connections" className="min-h-11 w-full rounded-xl border border-black/10 bg-transparent pl-10 pr-3 text-sm dark:border-white/10"/>
          </div>
          <div className="space-y-2">
            {matches.map(f=><label key={f.owner} className="flex min-h-12 cursor-pointer items-center gap-3 rounded-2xl border border-black/10 p-3 text-sm hover:bg-black/[.04] dark:border-white/10 dark:hover:bg-white/[.04]">
              <span className="grid h-11 w-11 shrink-0 place-items-center overflow-hidden rounded-full bg-blue-600/10 font-semibold text-blue-700 dark:text-blue-300">
                {f.avatarUrl?<img src={f.avatarUrl} alt="" className="h-full w-full object-cover"/>:f.name.slice(0,1).toUpperCase()}</span>
              <span className="min-w-0 flex-1 truncate font-medium">{f.name}</span>
              <input type="checkbox" checked={p.members.includes(f.owner)} onChange={e=>p.onMembers(e.target.checked?[...new Set([...p.members,f.owner])]:p.members.filter(id=>id!==f.owner))} className="h-4 w-4 accent-blue-600"/>
            </label>)}
            {p.friends===undefined?<p className="text-sm opacity-60">Loading connections…</p>:!matches.length&&
              <p className="rounded-xl border border-dashed border-black/10 p-4 text-sm opacity-60 dark:border-white/10">{p.search?'No matching connections.':'Add connections to invite them to your group.'}</p>}
          </div>
          {p.members.length>99&&<p role="alert" className="text-sm text-red-600">Select up to 99 connections.</p>}
        </div>
      </div>
      <footer className="border-t border-black/10 pt-4 dark:border-white/10" style={{paddingBottom:'env(safe-area-inset-bottom)'}}>
        <button type="submit" disabled={p.busy||p.name.trim().length<2||p.members.length>99} className="min-h-11 w-full rounded-xl bg-blue-600 px-4 py-3 text-sm font-semibold text-white disabled:opacity-50">{p.busy?'Creating…':'Create Group'}</button>
      </footer>
    </form>
  </ChatDrawer>;
}
