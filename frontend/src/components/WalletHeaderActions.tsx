import { useQuery } from 'convex/react';
import { makeFunctionReference } from 'convex/server';
import { Bell, UsersRound } from 'lucide-react';
import type { UserProfile } from '../types/ticket';

export function WalletHeaderActions({profile,onInbox,onCircles,onProfile}:{profile:UserProfile;onInbox:()=>void;onCircles:()=>void;onProfile:()=>void}) {
  const notices=useQuery(makeFunctionReference<'query'>('notifications:list')) as {read:boolean}[]|undefined;
  const activities=useQuery(makeFunctionReference<'query'>('activityCentre:inbox')) as {read:boolean}[]|undefined;
  const invites=useQuery(makeFunctionReference<'query'>('circles:invitationCount')) as number|undefined;
  const unread=(notices?.filter(n=>!n.read).length||0)+(activities?.filter(n=>!n.read).length||0);
  return <div className="mb-4 flex items-center justify-end gap-2">
    <button type="button" onClick={onInbox} aria-label={unread?'Notifications, '+unread+' unread':'Notifications'} title="Notifications"
      className="relative flex h-11 w-11 items-center justify-center rounded-full text-[#646870] hover:bg-black/5 dark:text-[#9499A6] dark:hover:bg-white/10">
      <Bell className="h-5 w-5"/>{unread>0&&<span className="absolute right-1 top-1 h-2.5 w-2.5 rounded-full bg-blue-600"/>}
    </button>
    <button type="button" onClick={onCircles} aria-label={invites?`Circles, ${invites} pending invitations`:'Open Circles'} title="Tocket Circles" className="relative flex h-11 w-11 items-center justify-center rounded-full text-[#646870] hover:bg-black/5 dark:text-[#9499A6] dark:hover:bg-white/10">
      <UsersRound className="h-5 w-5"/>{!!invites&&<span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-blue-600 px-1 text-[10px] font-bold text-white">{invites}</span>}
    </button>
    <button type="button" onClick={onProfile} aria-label="Open profile" className="flex h-11 w-11 items-center justify-center rounded-full">
      <img src={profile.avatarUrl} alt="" referrerPolicy="no-referrer" className="h-9 w-9 rounded-full border border-black/10 object-cover dark:border-white/15"/>
    </button>
  </div>;
}
