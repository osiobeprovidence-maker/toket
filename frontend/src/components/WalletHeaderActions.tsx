import { useQuery } from 'convex/react';
import { makeFunctionReference } from 'convex/server';
import { useState } from 'react';
import { Bell, ChevronDown, LogOut, Settings, Shield, UserRound } from 'lucide-react';
import type { UserProfile } from '../types/ticket';

export function WalletHeaderActions({profile,onInbox,onProfile,onSettings,onLogout,sidebarAccount=false,hideInbox=false}:{profile:UserProfile;onInbox:()=>void;onProfile:()=>void;onSettings:(section?:string)=>void;onLogout:()=>void;sidebarAccount?:boolean;hideInbox?:boolean}) {
  const [open,setOpen]=useState(false);
  return <div className={'relative z-20 mb-4 flex items-center justify-end gap-2'+(hideInbox&&sidebarAccount?' md:hidden':'')}>
    {!hideInbox&&<NotificationButton onInbox={onInbox}/>}
    <div className={sidebarAccount?'relative md:hidden':'relative'}>
    <button type="button" onClick={()=>setOpen(value=>!value)} aria-haspopup="menu" aria-expanded={open} aria-label="Open profile menu" className="flex h-11 items-center gap-1.5 rounded-full pl-1 pr-2 hover:bg-black/5 dark:hover:bg-white/10">
      <img src={profile.avatarUrl} alt="" referrerPolicy="no-referrer" className="h-9 w-9 rounded-full border border-black/10 object-cover dark:border-white/15"/><ChevronDown className="h-3.5 w-3.5 opacity-55"/>
    </button>
    {open&&<><button aria-label="Close profile menu" className="fixed inset-0 z-[-1] cursor-default" onClick={()=>setOpen(false)}/><div role="menu" aria-label="Profile" className="absolute right-0 top-12 w-60 overflow-hidden rounded-2xl border border-black/10 bg-white p-1.5 shadow-xl dark:border-white/10 dark:bg-[#15181e]">
      <div className="border-b border-black/[.06] px-3 py-2.5 dark:border-white/[.07]"><p className="truncate text-sm font-semibold">{profile.name}</p><p className="truncate text-xs opacity-55">{profile.email}</p></div>
      <MenuItem icon={<UserRound/>} label="View profile" onClick={()=>{setOpen(false);onProfile()}}/>
      <MenuItem icon={<Settings/>} label="Edit profile & settings" onClick={()=>{setOpen(false);onSettings('account-section-heading')}}/>
      <MenuItem icon={<UserRound/>} label="Account management" onClick={()=>{setOpen(false);onSettings('account-actions-heading')}}/>
      <MenuItem icon={<Shield/>} label="Privacy & security" onClick={()=>{setOpen(false);onSettings('privacy-settings')}}/>
      <MenuItem icon={<Bell/>} label="Notifications" onClick={()=>{setOpen(false);onSettings('notification-settings')}}/>
      <div className="my-1 border-t border-black/[.06] dark:border-white/[.07]"/>
      <MenuItem icon={<LogOut/>} label="Log out" onClick={()=>{setOpen(false);onLogout()}}/>
    </div></>}
    </div>
  </div>;
}

export function NotificationButton({onInbox,compact=false}:{onInbox:()=>void;compact?:boolean}) {
  const notices=useQuery(makeFunctionReference<'query'>('notifications:list')) as {read:boolean}[]|undefined;
  const activities=useQuery(makeFunctionReference<'query'>('activityCentre:inbox')) as {read:boolean}[]|undefined;
  const unread=(notices?.filter(n=>!n.read).length||0)+(activities?.filter(n=>!n.read).length||0);
  return <button type="button" onClick={onInbox} aria-label={unread?'Notifications, '+unread+' unread':'Notifications'} title="Notifications"
    className={compact ? 'relative grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-black/10 bg-white transition hover:border-blue-500 hover:text-blue-600 dark:border-white/10 dark:bg-[#15181e]' : 'relative flex h-11 w-11 items-center justify-center rounded-full text-[#646870] hover:bg-black/5 dark:text-[#9499A6] dark:hover:bg-white/10'}>
    <Bell className="h-5 w-5"/>{unread>0&&<span className="absolute right-1 top-1 h-2.5 w-2.5 rounded-full bg-blue-600"/>}
  </button>;
}

function MenuItem({icon,label,onClick}:{icon:React.ReactNode;label:string;onClick:()=>void}) { return <button role="menuitem" type="button" onClick={onClick} className="flex min-h-10 w-full items-center gap-3 rounded-xl px-3 text-left text-sm hover:bg-black/[.04] dark:hover:bg-white/[.06]"><span className="text-[#656b76] [&>svg]:h-4 [&>svg]:w-4">{icon}</span>{label}</button>; }
