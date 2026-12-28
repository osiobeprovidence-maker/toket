import { Gamepad2, LogOut, MessageCircle, Plus, Ticket as TicketIcon, X, Settings, UserRound } from 'lucide-react';
import { useState } from 'react';
import { useQuery } from 'convex/react';
import { makeFunctionReference } from 'convex/server';
import { NavSection, UserProfile } from '../types/ticket';

interface NavigationProps {
  activeSection: NavSection;
  onNavigate: (section: NavSection) => void;
  onOpenAddTicket: () => void;
  onRequestLogout: () => void;
  profile: UserProfile;
  upcomingCount: number;
  drawerOpen?: boolean;
  hideMobileNavigation?: boolean;
  onCloseDrawer?: () => void;
}

export function Navigation({
  activeSection,
  onNavigate,
  onOpenAddTicket,
  onRequestLogout,
  profile,
  upcomingCount,
  drawerOpen = false,
  hideMobileNavigation = false,
  onCloseDrawer = () => {},
}: NavigationProps) {
  const [accountOpen, setAccountOpen] = useState(false);
  const conversations = useQuery(makeFunctionReference<'query'>('chats:list'), {}) as { unread: number }[] | undefined;
  const circles = useQuery(makeFunctionReference<'query'>('circles:myCircles')) as { unreadCount?: number }[] | undefined;
  const unreadChats = (conversations?.reduce((total, item) => total + item.unread, 0) || 0) + (circles?.reduce((total, item) => total + (item.unreadCount || 0), 0) || 0);
  const navItems = [
    { id: NavSection.Chat, label: 'Chat', icon: MessageCircle, count: unreadChats || undefined },
    { id: NavSection.Tickets, label: 'Tickets', icon: TicketIcon, count: upcomingCount },
    { id: NavSection.Play, label: 'Play', icon: Gamepad2, count: undefined },
  ];
  const navigate = (section: NavSection) => { onNavigate(section); onCloseDrawer(); };

  return (
    <>
      {drawerOpen && <button type="button" aria-label="Close navigation drawer" onClick={onCloseDrawer} className="fixed inset-0 z-[55] bg-black/45 md:bg-black/35"/>}
      <aside className={`${drawerOpen ? 'fixed inset-y-0 left-0 z-[60] flex w-72 max-w-[85vw] shadow-2xl' : 'hidden md:flex md:w-64 md:shrink-0 md:sticky md:top-0 md:h-screen'} flex-col md:justify-between border-r border-black/[0.07] dark:border-white/[0.08] bg-white dark:bg-[#0F1116] px-5 py-7`}>
        <div>
          <div className="flex items-center justify-between px-2 mb-8">
            <button type="button" onClick={() => navigate(NavSection.Chat)} className="font-display text-2xl font-bold tracking-tight text-[#0A0A0B] dark:text-[#F5F6F8] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#2563EB] whitespace-nowrap shrink-0">tocket</button>
            {drawerOpen && <button type="button" onClick={onCloseDrawer} aria-label="Close navigation drawer" className="grid h-9 w-9 place-items-center rounded-xl hover:bg-black/[.04] dark:hover:bg-white/[.06]"><X className="h-5 w-5"/></button>}
          </div>

          <button type="button" onClick={() => { onOpenAddTicket(); onCloseDrawer(); }} className="w-full min-h-[44px] mb-7 inline-flex items-center justify-center gap-2 rounded-xl bg-[#1A56DB] hover:bg-[#1E40AF] dark:bg-[#2563EB] dark:hover:bg-[#3B82F6] px-4 py-2.5 text-sm font-semibold text-white transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB] whitespace-nowrap shrink-0 cursor-pointer">
            <Plus className="h-4 w-4" aria-hidden="true" /><span>Add Ticket</span>
          </button>

          <nav aria-label="Main navigation" className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeSection === item.id;
              return (
                <button key={item.id} type="button" onClick={() => navigate(item.id)} aria-current={isActive ? 'page' : undefined} className={`w-full min-h-[44px] flex items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB] whitespace-nowrap shrink-0 cursor-pointer ${isActive ? 'bg-black/[0.05] dark:bg-white/[0.08] text-[#0A0A0B] dark:text-[#F5F6F8] font-semibold' : 'text-[#646870] dark:text-[#9499A6] hover:bg-black/[0.03] dark:hover:bg-white/[0.04] hover:text-[#0A0A0B] dark:hover:text-[#F5F6F8]'}`}>
                  <span className="flex items-center gap-3">
                    <Icon className={`h-[18px] w-[18px] ${isActive ? 'text-[#1A56DB] dark:text-[#60A5FA]' : ''}`} aria-hidden="true" /><span>{item.label}</span>
                  </span>
                  {typeof item.count === 'number' && <span className="font-mono text-xs tabular-nums text-[#646870] dark:text-[#9499A6]">{item.count}</span>}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="relative flex items-center gap-1">
          {accountOpen&&<div className="absolute bottom-full left-0 right-0 mb-2 rounded-xl border border-black/10 bg-white p-2 shadow-lg dark:border-white/10 dark:bg-[#15181e]">
            <button className="flex w-full items-center gap-2 rounded-lg p-2 text-sm hover:bg-blue-500/10" onClick={()=>{setAccountOpen(false);navigate(NavSection.Profile)}}><UserRound size={16}/> Profile</button>
            <button className="flex w-full items-center gap-2 rounded-lg p-2 text-sm hover:bg-blue-500/10" onClick={()=>{setAccountOpen(false);window.history.pushState({},'','/settings');window.dispatchEvent(new PopStateEvent('popstate'));onCloseDrawer()}}><Settings size={16}/> Settings &amp; preferences</button>
            <button className="flex w-full items-center gap-2 rounded-lg p-2 text-sm" onClick={()=>{setAccountOpen(false);onRequestLogout();onCloseDrawer()}}><LogOut size={16}/> Log out</button>
          </div>}
          <button type="button" aria-expanded={accountOpen} onClick={() => setAccountOpen(v=>!v)} className="flex flex-1 min-w-0 items-center gap-3 rounded-xl p-2 text-left transition-colors duration-150 hover:bg-black/[0.03] dark:hover:bg-white/[0.04] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB] cursor-pointer">
            <img src={profile.avatarUrl} alt={profile.name} referrerPolicy="no-referrer" className="h-9 w-9 rounded-full object-cover border border-black/10 dark:border-white/10 shrink-0" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-[#0A0A0B] dark:text-[#F5F6F8]">{profile.name}</p>
              <p className="truncate text-xs text-[#646870] dark:text-[#9499A6]">Local wallet</p>
            </div>
          </button>

          <button type="button" onClick={() => { onRequestLogout(); onCloseDrawer(); }} aria-label="Log out" title="Log out" className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-[#646870] hover:text-[#0A0A0B] hover:bg-black/[0.04] dark:text-[#9499A6] dark:hover:text-[#F5F6F8] dark:hover:bg-white/[0.06] transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB] shrink-0 cursor-pointer">
            <LogOut className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </aside>

      <nav aria-label="Mobile navigation" className={`${hideMobileNavigation ? 'hidden' : ''} md:hidden fixed bottom-0 left-0 right-0 z-40 border-t border-black/[0.08] dark:border-white/[0.08] bg-white/95 dark:bg-[#0F1116]/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md`}>
        <div className="grid grid-cols-3 h-14 max-w-lg mx-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeSection === item.id;
            return (
              <button key={item.id} type="button" onClick={() => onNavigate(item.id)} aria-current={isActive ? 'page' : undefined} className={`flex flex-col items-center justify-center gap-0.5 min-h-[44px] transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[#2563EB] cursor-pointer ${isActive ? 'text-[#1A56DB] dark:text-[#60A5FA]' : 'text-[#646870] dark:text-[#9499A6]'}`}>
                <Icon className="h-5 w-5" strokeWidth={isActive ? 2.25 : 1.75} aria-hidden="true" /><span className="text-[11px] font-medium tracking-tight whitespace-nowrap">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
}
