import { useMemo, useState } from 'react';
import { useQuery } from 'convex/react';
import { makeFunctionReference } from 'convex/server';
import { Bell, Plus, Search, Ticket as TicketIcon, X, UsersRound } from 'lucide-react';
import { Ticket, UserProfile } from '../types/ticket';
import { isUpcomingEvent } from '../utils/dateUtils';
import { TicketCollectionCard } from './TicketCard';

function groupByEvent(tickets: Ticket[]): Ticket[][] {
  const groups = new Map<string, Ticket[]>();
  for (const ticket of tickets) {
    const key = [ticket.eventName, ticket.eventDate, ticket.eventTime, ticket.venue, ticket.city]
      .map(value => value.trim().toLocaleLowerCase())
      .join('|');
    const group = groups.get(key);
    if (group) group.push(ticket);
    else groups.set(key, [ticket]);
  }
  return [...groups.values()];
}

interface TicketsHomeProps {
  tickets: Ticket[];
  profile: UserProfile;
  use24HourTime?: boolean;
  onSelectTicket: (ticket: Ticket) => void;
  onOpenAddTicket: () => void;
  onOpenProfile: () => void;
  onOpenInbox: () => void;
}

export function TicketsHome({
  tickets,
  profile,
  use24HourTime = false,
  onSelectTicket,
  onOpenAddTicket,
  onOpenProfile,
  onOpenInbox,
}: TicketsHomeProps) {
  const notices = useQuery(makeFunctionReference<'query'>('notifications:list')) as { read: boolean }[] | undefined;
  const activities = useQuery(makeFunctionReference<'query'>('activityCentre:inbox')) as { read: boolean }[] | undefined;
  const circleInvites = useQuery(makeFunctionReference<'query'>('circles:invitationCount')) as number | undefined;
  const unread = (notices?.filter(n => !n.read).length ?? 0) + (activities?.filter(n => !n.read).length ?? 0);
  const [searchQuery, setSearchQuery] = useState('');

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredTickets = useMemo(() => {
    if (!normalizedQuery) return tickets;
    return tickets.filter((t) =>
      t.eventName.toLowerCase().includes(normalizedQuery) ||
      t.venue.toLowerCase().includes(normalizedQuery) ||
      t.city.toLowerCase().includes(normalizedQuery) ||
      t.ticketType.toLowerCase().includes(normalizedQuery) ||
      t.bookingReference.toLowerCase().includes(normalizedQuery)
    );
  }, [tickets, normalizedQuery]);

  const upcomingTickets = useMemo(() => {
    return filteredTickets
      .filter((t) => isUpcomingEvent(t.eventDate))
      .sort((a, b) => a.eventDate.localeCompare(b.eventDate));
  }, [filteredTickets]);
  const upcomingGroups = useMemo(() => groupByEvent(upcomingTickets), [upcomingTickets]);

  const recentlyAddedGroups = useMemo(() => {
    return groupByEvent([...filteredTickets]
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, 4));
  }, [filteredTickets]);

  const totalUpcomingCount = useMemo(() => groupByEvent(tickets.filter((t) => isUpcomingEvent(t.eventDate))).length, [tickets]);

  return (
    <div className="animate-fade-in">
      <header className="flex items-center justify-between gap-4 pb-6 md:pb-8">
        <span className="md:hidden font-display text-2xl font-bold tracking-tight text-[#0A0A0B] dark:text-[#F5F6F8] whitespace-nowrap">tocket</span>

        <div className="hidden md:flex items-center gap-6 text-sm text-[#646870] dark:text-[#9499A6]">
          <span className="tabular-nums">
            <strong className="font-semibold text-[#0A0A0B] dark:text-[#F5F6F8]">{tickets.length}</strong>{' '}
            {tickets.length === 1 ? 'ticket saved' : 'tickets saved'}
          </span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">
            <strong className="font-semibold text-[#0A0A0B] dark:text-[#F5F6F8]">{totalUpcomingCount}</strong> upcoming
          </span>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <button type="button" onClick={onOpenAddTicket} className="md:hidden min-h-[44px] inline-flex items-center gap-1.5 rounded-xl bg-[#1A56DB] dark:bg-[#2563EB] px-3.5 py-2 text-sm font-semibold text-white whitespace-nowrap shrink-0 cursor-pointer">
            <Plus className="h-4 w-4" aria-hidden="true" /><span>Add Ticket</span>
          </button>
          <button type="button" onClick={onOpenInbox} aria-label={unread ? 'Notifications, ' + unread + ' unread' : 'Notifications'} title="Notifications" className="relative min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full text-[#646870] dark:text-[#9499A6] hover:bg-black/5 dark:hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB] cursor-pointer">
            <Bell className="h-5 w-5" aria-hidden="true" />
            {unread > 0 && <span className="absolute right-1 top-1 h-2.5 w-2.5 rounded-full bg-[#2563EB]" aria-hidden="true" />}
          </button>
          <button type="button" onClick={() => { window.history.pushState({}, '', '/circles'); window.dispatchEvent(new PopStateEvent('popstate')); }} aria-label={circleInvites?`Circles, ${circleInvites} pending invitations`:'Open Circles'} title="Tocket Circles" className="relative min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full text-[#646870] dark:text-[#9499A6] hover:bg-black/5 dark:hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB] cursor-pointer"><UsersRound className="h-5 w-5"/>{!!circleInvites&&<span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#2563EB] px-1 text-[10px] font-bold text-white">{circleInvites}</span>}</button>
          <button type="button" onClick={onOpenProfile} aria-label={`Open profile for ${profile.name}`} className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB] cursor-pointer">
            <img src={profile.avatarUrl} alt={profile.name} referrerPolicy="no-referrer" className="h-9 w-9 rounded-full object-cover border border-black/10 dark:border-white/15" />
          </button>
        </div>
      </header>

      <section className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between pb-6 border-b border-black/[0.06] dark:border-white/[0.07]">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#0A0A0B] dark:text-[#F5F6F8] text-balance">Your tickets.</h1>
          <p className="mt-1.5 text-base text-[#646870] dark:text-[#9499A6]">Everything you&apos;ve saved, all in one pocket.</p>
        </div>

        <div className="flex items-center justify-between sm:justify-end gap-4">
          <div className="md:hidden flex items-center gap-3 text-xs text-[#646870] dark:text-[#9499A6] tabular-nums">
            <span><strong className="font-semibold text-[#0A0A0B] dark:text-[#F5F6F8]">{tickets.length}</strong> saved</span>
            <span aria-hidden="true">·</span>
            <span><strong className="font-semibold text-[#0A0A0B] dark:text-[#F5F6F8]">{totalUpcomingCount}</strong> upcoming</span>
          </div>

          <button type="button" onClick={onOpenAddTicket} className="hidden md:inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#0A0A0B] hover:bg-[#1F2128] dark:bg-[#F5F6F8] dark:hover:bg-white px-4 py-2.5 text-sm font-semibold text-white dark:text-[#0A0A0B] transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer">
            <Plus className="h-4 w-4" aria-hidden="true" /><span>Add Ticket</span>
          </button>
        </div>
      </section>

      {tickets.length === 0 ? (
        <section className="my-12 rounded-3xl border border-black/[0.07] dark:border-white/[0.08] bg-white dark:bg-[#14171E] px-6 py-16 text-center max-w-xl mx-auto">
          <div className="mx-auto mb-5 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#1A56DB]/10 dark:bg-[#3B82F6]/15 text-[#1A56DB] dark:text-[#60A5FA]">
            <TicketIcon className="h-6 w-6" aria-hidden="true" />
          </div>
          <h2 className="font-display text-2xl font-semibold tracking-tight text-[#0A0A0B] dark:text-[#F5F6F8]">Your wallet is waiting.</h2>
          <p className="mt-2 text-sm text-[#646870] dark:text-[#9499A6] max-w-sm mx-auto">Add your first ticket and keep everything in one pocket.</p>
          <button type="button" onClick={onOpenAddTicket} className="mt-6 min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#1A56DB] hover:bg-[#1E40AF] dark:bg-[#2563EB] dark:hover:bg-[#3B82F6] px-5 py-2.5 text-sm font-semibold text-white transition-colors duration-150 cursor-pointer">
            <Plus className="h-4 w-4" aria-hidden="true" /><span>Add your first ticket</span>
          </button>
        </section>
      ) : (
        <>
          <div className="mt-6">
            <label htmlFor="wallet-search" className="sr-only">Search tickets</label>
            <div className="relative max-w-md">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#646870] dark:text-[#9499A6]" aria-hidden="true" />
              <input id="wallet-search" type="search" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} placeholder="Search by event, venue, city, or reference" className="w-full min-h-[44px] rounded-xl border border-black/[0.09] dark:border-white/[0.1] bg-white dark:bg-[#14171E] pl-10 pr-10 py-2.5 text-sm text-[#0A0A0B] dark:text-[#F5F6F8] placeholder:text-[#646870]/75 dark:placeholder:text-[#9499A6]/70 focus:border-[#1A56DB] dark:focus:border-[#3B82F6] focus:outline-none transition-colors" />
              {searchQuery && (
                <button type="button" onClick={() => setSearchQuery('')} aria-label="Clear search" className="absolute right-1.5 top-1/2 -translate-y-1/2 min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-[#646870] hover:text-[#0A0A0B] dark:text-[#9499A6] dark:hover:text-[#F5F6F8] cursor-pointer"><X className="h-4 w-4" aria-hidden="true" /></button>
              )}
            </div>
          </div>

          {filteredTickets.length === 0 ? (
            <div className="mt-10 rounded-2xl border border-black/[0.07] dark:border-white/[0.08] bg-white dark:bg-[#14171E] p-10 text-center">
              <p className="font-display text-base font-semibold text-[#0A0A0B] dark:text-[#F5F6F8]">No matching tickets</p>
              <p className="mt-1 text-sm text-[#646870] dark:text-[#9499A6]">No saved tickets matched "{searchQuery}".</p>
              <button type="button" onClick={() => setSearchQuery('')} className="mt-4 min-h-[44px] inline-flex items-center px-4 py-2 text-sm font-medium text-[#1A56DB] dark:text-[#60A5FA] hover:underline cursor-pointer">Clear search</button>
            </div>
          ) : (
            <div className="mt-8 space-y-10">
              <section aria-labelledby="upcoming-heading">
                <div className="flex items-baseline justify-between mb-4">
                  <h2 id="upcoming-heading" className="font-display text-xl font-semibold tracking-tight text-[#0A0A0B] dark:text-[#F5F6F8]">Upcoming</h2>
                  <span className="text-xs font-medium text-[#646870] dark:text-[#9499A6] tabular-nums">{upcomingGroups.length} {upcomingGroups.length === 1 ? 'event' : 'events'}</span>
                </div>

                {upcomingTickets.length === 0 ? (
                  <div className="rounded-2xl border border-black/[0.07] dark:border-white/[0.08] bg-white dark:bg-[#14171E] p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                    <div>
                      <p className="text-sm font-medium text-[#0A0A0B] dark:text-[#F5F6F8]">No upcoming tickets right now</p>
                      <p className="mt-0.5 text-xs text-[#646870] dark:text-[#9499A6]">Past tickets are organized in History, or you can import a new pass.</p>
                    </div>
                    <button type="button" onClick={onOpenAddTicket} className="min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#1A56DB] dark:bg-[#2563EB] px-4 py-2 text-sm font-medium text-white whitespace-nowrap shrink-0 cursor-pointer">
                      <Plus className="h-4 w-4" aria-hidden="true" /><span>Add Ticket</span>
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                    {upcomingGroups.map((group) => (
                      <TicketCollectionCard key={group[0].id} tickets={group} onSelect={onSelectTicket} use24HourTime={use24HourTime} />
                    ))}
                  </div>
                )}
              </section>

              <section aria-labelledby="recent-heading">
                <div className="flex items-baseline justify-between mb-4">
                  <h2 id="recent-heading" className="font-display text-xl font-semibold tracking-tight text-[#0A0A0B] dark:text-[#F5F6F8]">Recently added</h2>
                  <span className="text-xs font-medium text-[#646870] dark:text-[#9499A6] tabular-nums">Latest {recentlyAddedGroups.length}</span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  {recentlyAddedGroups.map((group) => (
                    <TicketCollectionCard key={`recent-${group[0].id}`} tickets={group} onSelect={onSelectTicket} variant="compact" use24HourTime={use24HourTime} />
                  ))}
                </div>
              </section>
            </div>
          )}
        </>
      )}
    </div>
  );
}
