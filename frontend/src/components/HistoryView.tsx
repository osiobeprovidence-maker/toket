import { useMemo, useState } from 'react';
import { useQuery } from 'convex/react';
import { SharedSpaces } from './events/SharedExperience';
import { eventEnabled } from './events/EventExperience';
import { eventRef, PrivateMedia } from './events/EventExperience';
import { Activity, CalendarDays, Image, MessageCircle, Heart, Check, Clock, Search, X } from 'lucide-react';
import { Ticket } from '../types/ticket';
import { formatCompactDate, getEventYear, isPastEvent } from '../utils/dateUtils';
import { getResolvedFileUrl } from '../services/walletStorage';
import { EventArtwork } from './EventArtwork';

interface HistoryViewProps {
  initialTab?: 'History' | 'Moments';
  tickets: Ticket[];
  onSelectTicket: (ticket: Ticket) => void;
  onToggleAttended: (ticketId: string) => void;
}

function TicketHistory({ tickets, onSelectTicket, onToggleAttended }: HistoryViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedYear, setSelectedYear] = useState<string>('all');

  const pastTickets = useMemo(() => {
    return tickets.filter((t) => isPastEvent(t.eventDate)).sort((a, b) => b.eventDate.localeCompare(a.eventDate));
  }, [tickets]);

  const availableYears = useMemo(() => {
    const years = new Set<string>();
    pastTickets.forEach((t) => years.add(getEventYear(t.eventDate)));
    return Array.from(years).sort((a, b) => b.localeCompare(a));
  }, [pastTickets]);

  const filteredPastTickets = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return pastTickets.filter((t) => {
      const matchesYear = selectedYear === 'all' || getEventYear(t.eventDate) === selectedYear;
      if (!matchesYear) return false;
      if (!query) return true;
      return (
        t.eventName.toLowerCase().includes(query) ||
        t.venue.toLowerCase().includes(query) ||
        t.city.toLowerCase().includes(query) ||
        t.ticketType.toLowerCase().includes(query)
      );
    });
  }, [pastTickets, selectedYear, searchQuery]);

  const attendedCount = useMemo(() => pastTickets.filter((t) => t.attended).length, [pastTickets]);

  return (
    <div className="animate-fade-in">
      <header className="pb-6 border-b border-black/[0.06] dark:border-white/[0.07]">
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
          <div>
            <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#0A0A0B] dark:text-[#F5F6F8]">Past tickets</h1>
            <p className="mt-1.5 text-base text-[#646870] dark:text-[#9499A6]">Past events from your wallet. Mark the ones you attended.</p>
          </div>
          <div className="flex items-center gap-3 text-xs text-[#646870] dark:text-[#9499A6] tabular-nums">
            <span><strong className="font-semibold text-[#0A0A0B] dark:text-[#F5F6F8]">{pastTickets.length}</strong> past</span>
            <span aria-hidden="true">·</span>
            <span><strong className="font-semibold text-[#0A0A0B] dark:text-[#F5F6F8]">{attendedCount}</strong> attended</span>
          </div>
        </div>
      </header>

      <div className="mt-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <label htmlFor="history-search" className="sr-only">Search past events</label>
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#646870] dark:text-[#9499A6]" aria-hidden="true" />
          <input id="history-search" type="search" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} placeholder="Search past events or venues" className="w-full min-h-[44px] rounded-xl border border-black/[0.09] dark:border-white/[0.1] bg-white dark:bg-[#14171E] pl-10 pr-10 py-2.5 text-sm text-[#0A0A0B] dark:text-[#F5F6F8] placeholder:text-[#646870]/75 dark:placeholder:text-[#9499A6]/70 focus:border-[#1A56DB] dark:focus:border-[#3B82F6] focus:outline-none transition-colors" />
          {searchQuery && (
            <button type="button" onClick={() => setSearchQuery('')} aria-label="Clear history search" className="absolute right-1.5 top-1/2 -translate-y-1/2 min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-[#646870] hover:text-[#0A0A0B] dark:text-[#9499A6] dark:hover:text-[#F5F6F8] cursor-pointer"><X className="h-4 w-4" aria-hidden="true" /></button>
          )}
        </div>

        {availableYears.length > 0 && (
          <div role="group" aria-label="Filter by year" className="inline-flex items-center gap-1 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] p-1 self-start sm:self-auto overflow-x-auto max-w-full">
            <button type="button" onClick={() => setSelectedYear('all')} className={`min-h-[36px] rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${selectedYear === 'all' ? 'bg-white dark:bg-[#1E222D] text-[#0A0A0B] dark:text-[#F5F6F8] shadow-xs' : 'text-[#646870] dark:text-[#9499A6] hover:text-[#0A0A0B] dark:hover:text-[#F5F6F8]'}`}>All years</button>
            {availableYears.map((year) => (
              <button key={year} type="button" onClick={() => setSelectedYear(year)} className={`min-h-[36px] rounded-lg px-3 py-1.5 text-xs font-medium tabular-nums transition-colors whitespace-nowrap shrink-0 cursor-pointer ${selectedYear === year ? 'bg-white dark:bg-[#1E222D] text-[#0A0A0B] dark:text-[#F5F6F8] shadow-xs' : 'text-[#646870] dark:text-[#9499A6] hover:text-[#0A0A0B] dark:hover:text-[#F5F6F8]'}`}>{year}</button>
            ))}
          </div>
        )}
      </div>

      <div className="mt-6">
        {pastTickets.length === 0 ? (
          <div className="rounded-3xl border border-black/[0.07] dark:border-white/[0.08] bg-white dark:bg-[#14171E] px-6 py-14 text-center">
            <div className="mx-auto mb-4 flex h-11 w-11 items-center justify-center rounded-2xl bg-black/[0.04] dark:bg-white/[0.06] text-[#646870] dark:text-[#9499A6]"><Clock className="h-5 w-5" aria-hidden="true" /></div>
            <h2 className="font-display text-lg font-semibold text-[#0A0A0B] dark:text-[#F5F6F8]">No past events yet</h2>
            <p className="mt-1.5 text-sm text-[#646870] dark:text-[#9499A6] max-w-sm mx-auto">Once an event date passes, your tickets appear here chronologically so you can keep a record of shows you attended.</p>
          </div>
        ) : filteredPastTickets.length === 0 ? (
          <div className="rounded-2xl border border-black/[0.07] dark:border-white/[0.08] bg-white dark:bg-[#14171E] p-10 text-center">
            <p className="font-display text-base font-semibold text-[#0A0A0B] dark:text-[#F5F6F8]">No matching past events</p>
            <p className="mt-1 text-sm text-[#646870] dark:text-[#9499A6]">Try adjusting your search or year filter.</p>
            <button type="button" onClick={() => { setSearchQuery(''); setSelectedYear('all'); }} className="mt-4 min-h-[44px] inline-flex items-center px-4 py-2 text-sm font-medium text-[#1A56DB] dark:text-[#60A5FA] hover:underline cursor-pointer">Reset filters</button>
          </div>
        ) : (
          <div className="divide-y divide-black/[0.06] dark:divide-white/[0.07] rounded-2xl border border-black/[0.07] dark:border-white/[0.08] bg-white dark:bg-[#14171E] overflow-hidden">
            {filteredPastTickets.map((ticket) => {
              const resolvedFileUrl = getResolvedFileUrl(ticket);
              const isImageUpload = ticket.originalFile?.mimeType.startsWith('image/') && Boolean(resolvedFileUrl);
              const artworkSrc = ticket.coverImageUrl || (isImageUpload ? resolvedFileUrl : undefined);

              return (
                <div key={ticket.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 sm:px-5 sm:py-4 transition-colors hover:bg-black/[0.015] dark:hover:bg-white/[0.02]">
                  <button type="button" onClick={() => onSelectTicket(ticket)} className="flex items-center gap-4 text-left min-w-0 flex-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB] rounded-xl cursor-pointer">
                    <EventArtwork src={artworkSrc} alt={ticket.eventName} title={ticket.eventName} className="h-16 w-20 rounded-xl shrink-0" />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs text-[#646870] dark:text-[#9499A6] tabular-nums">{formatCompactDate(ticket.eventDate)} <span aria-hidden="true"> · </span> {ticket.ticketType}</p>
                      <h3 className="font-display mt-0.5 text-base font-semibold tracking-tight text-[#0A0A0B] dark:text-[#F5F6F8] truncate">{ticket.eventName}</h3>
                      <p className="mt-0.5 text-xs text-[#646870] dark:text-[#9499A6] truncate">{ticket.venue}{ticket.city ? `, ${ticket.city}` : ''}</p>
                    </div>
                  </button>

                  <div className="flex items-center justify-between sm:justify-end gap-2.5 shrink-0 pt-1 sm:pt-0 border-t border-black/[0.04] dark:border-white/[0.05] sm:border-t-0">
                    <button type="button" onClick={() => onToggleAttended(ticket.id)} aria-pressed={ticket.attended} className={`min-h-[44px] inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${ticket.attended ? 'bg-[#1A56DB]/10 dark:bg-[#3B82F6]/15 text-[#1A56DB] dark:text-[#60A5FA]' : 'border border-black/[0.1] dark:border-white/[0.12] text-[#646870] dark:text-[#9499A6] hover:text-[#0A0A0B] dark:hover:text-[#F5F6F8]'}`}>
                      <Check className={`h-3.5 w-3.5 ${ticket.attended ? 'opacity-100' : 'opacity-40'}`} aria-hidden="true" /><span>{ticket.attended ? 'Attended' : 'Mark attended'}</span>
                    </button>
                    <button type="button" onClick={() => onSelectTicket(ticket)} className="min-h-[44px] inline-flex items-center rounded-xl px-3.5 py-2 text-xs font-medium text-[#0A0A0B] dark:text-[#F5F6F8] hover:bg-black/[0.04] dark:hover:bg-white/[0.06] transition-colors whitespace-nowrap shrink-0 cursor-pointer">View ticket</button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

type CentreData={events:{ticketId:string;eventId:string;name:string;date:string;venue:string;admittedAt?:number}[];moments:{id:string;eventId:string;storageId:string;caption:string;createdAt:number;eventName?:string}[];interactions:{id:string;kind:string;at:number;eventId:string}[]};
export function HistoryView(props:HistoryViewProps) {
  const data=useQuery(eventRef('activityCentre:centre')) as CentreData|undefined;
  const [tab,setTab]=useState<'History'|'Moments'>(props.initialTab || 'History');
  const [filter,setFilter]=useState('All');
  const [opened,setOpened]=useState<string|null>(null);
  const tickets=props.tickets.filter(t=>!t.isSample);
  const activities=[
    ...tickets.map(t=>({id:'ticket:'+t.id,kind:'Ticket added',at:Date.parse(t.createdAt),title:t.eventName,ticketId:t.id})),
    ...(data?.events.filter(e=>e.admittedAt).map(e=>({id:'event:'+e.eventId,kind:'Attendance',at:e.admittedAt!,title:e.name,ticketId:e.ticketId})) || []),
    ...(data?.interactions.map(i=>({id:i.id,kind:i.kind,at:i.at,title:data.events.find(e=>e.eventId===i.eventId)?.name || 'Event',ticketId:data.events.find(e=>e.eventId===i.eventId)?.ticketId || ''})) || []),
    ...(data?.moments.map(m=>({id:m.id,kind:'Moment',at:m.createdAt,title:m.eventName || 'Event',ticketId:data.events.find(e=>e.eventId===m.eventId)?.ticketId || ''})) || [])
  ].filter(a=>Number.isFinite(a.at)).sort((a,b)=>b.at-a.at);
  const filtered=activities.filter(a=>filter==='All' || a.kind===filter);
  const day=(at:number)=>{const d=new Date(at),now=new Date();const yesterday=new Date();yesterday.setDate(now.getDate()-1);return d.toDateString()===now.toDateString()?'Today':d.toDateString()===yesterday.toDateString()?'Yesterday':'Earlier'};
  const moment=data?.moments.find(m=>m.id===opened);
  return <div className="space-y-6">
    <header className="border-b border-black/10 dark:border-white/10 pb-5"><p className="text-xs font-semibold uppercase tracking-widest text-blue-600">Your account</p>
      <h1 className="mt-2 text-3xl sm:text-4xl font-bold">Activity Centre</h1>
      <p className="mt-1 text-sm opacity-70">Your ticket activity and event memories.</p>
    </header>
    <div role="tablist" aria-label="Activity Centre" className="inline-flex rounded-xl bg-black/5 dark:bg-white/10 p-1 gap-1">
      {(['History','Moments'] as const).map(t=><button role="tab" aria-selected={tab===t} key={t} onClick={()=>setTab(t)} className={'rounded-lg px-5 py-2 text-sm font-semibold '+(tab===t?'bg-white dark:bg-[#242a36] shadow-sm':'opacity-70')}>{t}</button>)}
    </div>
    {tab==='History' ? <div role="tabpanel" className="space-y-5">
      <label className="text-sm">Filter <select value={filter} onChange={e=>setFilter(e.target.value)} className="ml-2 rounded-lg border border-black/15 dark:border-white/15 bg-transparent p-2">
        {['All','Ticket added','Attendance','Comment','Reaction','Moment'].map(k=><option key={k} value={k}>{k}</option>)}
      </select></label>
      {!filtered.length && <p className="rounded-2xl border border-black/10 dark:border-white/10 p-6 text-sm opacity-70">No activity to show yet.</p>}
      {['Today','Yesterday','Earlier'].map(group=>{const rows=filtered.filter(a=>day(a.at)===group);return rows.length>0 && <section key={group} className="space-y-2">
        <h2 className="text-sm font-semibold opacity-70">{group}</h2>
        <div className="divide-y divide-black/10 dark:divide-white/10 rounded-2xl border border-black/10 dark:border-white/10 overflow-hidden">
          {rows.map(a=>{const Icon=a.kind==='Attendance'?CalendarDays:a.kind==='Comment'?MessageCircle:a.kind==='Reaction'?Heart:a.kind==='Moment'?Image:Activity;return <button key={a.id} className="flex w-full items-center gap-3 p-4 text-left hover:bg-black/5 dark:hover:bg-white/5" onClick={()=>{const t=props.tickets.find(t=>t.id===a.ticketId);if(t)props.onSelectTicket(t)}} disabled={!a.ticketId}>
            <span className="rounded-xl bg-blue-500/10 p-2 text-blue-600"><Icon className="h-5 w-5"/></span>
            <span className="min-w-0 flex-1"><strong className="block text-sm">{a.kind} · {a.title}</strong><small className="opacity-60">{new Date(a.at).toLocaleString()}</small></span>
          </button>})}
        </div></section>})}
      <details className="rounded-2xl border border-black/10 dark:border-white/10 p-4"><summary className="cursor-pointer font-semibold">Past tickets and attendance</summary><div className="mt-4"><TicketHistory {...props}/></div></details>
      {!!data?.events.some(e=>e.date>=new Date().toISOString().slice(0,10)) && <section><h2 className="font-semibold">Upcoming events</h2>{data.events.filter(e=>e.date>=new Date().toISOString().slice(0,10)).map(e=><button key={e.eventId} className="block py-2 text-sm text-blue-600" onClick={()=>{const t=props.tickets.find(t=>t.id===e.ticketId);if(t)props.onSelectTicket(t)}}>{e.name} · {e.date}</button>)}</section>}
    </div> : <div role="tabpanel" className="space-y-4">
      {eventEnabled && <SharedSpaces events={data?.events || []}/>}
      {!data?.moments.length && <p className="rounded-2xl border border-black/10 dark:border-white/10 p-6 text-sm opacity-70">Your shared event moments will appear here.</p>}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">{data?.moments.map(m=><button key={m.id} onClick={()=>setOpened(m.id)} className="overflow-hidden rounded-2xl border border-black/10 dark:border-white/10 text-left">
        <div className="aspect-square overflow-hidden bg-black/5 dark:bg-white/5 [&_img]:h-full [&_img]:object-cover [&_video]:h-full [&_video]:object-cover"><PrivateMedia id={m.storageId}/></div>
        <div className="p-3"><strong className="block text-sm">{m.eventName}</strong><small className="opacity-60">{new Date(m.createdAt).toLocaleDateString()}</small></div>
      </button>)}</div>
      {moment && <div role="dialog" aria-modal="true" aria-label="Event moment" className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4" onClick={()=>setOpened(null)}>
        <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-[#14171e] p-5 space-y-3" onClick={e=>e.stopPropagation()}>
          <button onClick={()=>setOpened(null)} className="float-right p-2" aria-label="Close moment"><X/></button>
          <h2 className="text-xl font-bold">{moment.eventName}</h2><PrivateMedia id={moment.storageId}/><p>{moment.caption}</p>
          <button className="text-sm text-blue-600" onClick={()=>{const e=data?.events.find(e=>e.eventId===moment.eventId);const t=props.tickets.find(t=>t.id===e?.ticketId);setOpened(null);if(t)props.onSelectTicket(t)}}>Open event ticket</button>
        </div></div>}
    </div>}
  </div>;
}
