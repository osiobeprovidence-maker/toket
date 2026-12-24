import { useState } from 'react';
import { ArrowUpRight, Ticket as TicketIcon, X } from 'lucide-react';
import { Ticket } from '../types/ticket';
import { formatCompactDate, formatEventTime, getRelativeDayLabel, isPastEvent } from '../utils/dateUtils';
import { getResolvedFileUrl } from '../services/walletStorage';
import { EventArtwork } from './EventArtwork';

interface TicketCardProps {
  ticket: Ticket;
  onSelect: (ticket: Ticket) => void;
  variant?: 'default' | 'compact';
  use24HourTime?: boolean;
}

export function TicketCard({
  ticket,
  onSelect,
  variant = 'default',
  use24HourTime = false,
}: TicketCardProps) {
  const relativeDay = getRelativeDayLabel(ticket.eventDate);
  const past = isPastEvent(ticket.eventDate);
  const resolvedFileUrl = getResolvedFileUrl(ticket);
  const isImageUpload = ticket.originalFile?.mimeType.startsWith('image/') && Boolean(resolvedFileUrl);
  const artworkSrc = ticket.coverImageUrl || (isImageUpload ? resolvedFileUrl : undefined);

  if (variant === 'compact') {
    return (
      <button
        type="button"
        onClick={() => onSelect(ticket)}
        className="group w-full min-h-[72px] text-left flex items-center gap-4 rounded-2xl border border-black/[0.07] dark:border-white/[0.08] bg-white dark:bg-[#14171E] p-3 transition-all duration-150 hover:border-black/[0.16] dark:hover:border-white/[0.18] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB] cursor-pointer"
      >
        <EventArtwork src={artworkSrc} alt={ticket.eventName} title={ticket.eventName} className="h-16 w-20 rounded-xl shrink-0" />
        <div className="min-w-0 flex-1">
          <h3 className="font-display truncate text-base font-semibold tracking-tight text-[#0A0A0B] dark:text-[#F5F6F8]">{ticket.eventName}</h3>
          <p className="mt-0.5 truncate text-xs text-[#646870] dark:text-[#9499A6]">
            {formatCompactDate(ticket.eventDate)} <span aria-hidden="true"> · </span> {ticket.venue}
          </p>
          <p className="mt-1 truncate text-xs font-medium text-[#1A56DB] dark:text-[#60A5FA]">
            {ticket.ticketType}{past && <span className="font-normal text-[#646870] dark:text-[#9499A6]"> · Past</span>}
          </p>
        </div>
        <ArrowUpRight className="h-4 w-4 text-[#646870] dark:text-[#9499A6] opacity-60 group-hover:opacity-100 transition-opacity shrink-0 mr-1" aria-hidden="true" />
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={() => onSelect(ticket)}
      className="group w-full text-left flex flex-col overflow-hidden rounded-2xl border border-black/[0.07] dark:border-white/[0.08] bg-white dark:bg-[#14171E] transition-transform duration-150 hover:-translate-y-0.5 hover:border-black/[0.15] dark:hover:border-white/[0.18] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB] cursor-pointer"
    >
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-black/5 dark:bg-white/5">
        <EventArtwork src={artworkSrc} alt={ticket.eventName} title={ticket.eventName} className="h-full w-full transition-transform duration-300 group-hover:scale-[1.02]" />
      </div>
      <div className="flex flex-1 flex-col justify-between p-4 sm:p-5">
        <div>
          <div className="flex items-center justify-between gap-2 text-xs text-[#646870] dark:text-[#9499A6]">
            <span className="truncate">
              {formatCompactDate(ticket.eventDate)}
              {ticket.eventTime ? ` · ${formatEventTime(ticket.eventTime, use24HourTime)}` : ''}
            </span>
            {relativeDay && (
              <span className="shrink-0 font-medium text-[#1A56DB] dark:text-[#60A5FA]">{relativeDay}</span>
            )}
          </div>
          <h3 className="font-display mt-1.5 text-lg font-semibold tracking-tight text-[#0A0A0B] dark:text-[#F5F6F8] line-clamp-1">{ticket.eventName}</h3>
          <p className="mt-1 text-sm text-[#646870] dark:text-[#9499A6] line-clamp-1">
            {ticket.venue}{ticket.city ? `, ${ticket.city}` : ''}
          </p>
        </div>
        <div className="mt-4 pt-3 border-t border-black/[0.06] dark:border-white/[0.06] flex items-center justify-between gap-2 text-xs">
          <span className="font-medium text-[#0A0A0B] dark:text-[#E2E5EC] truncate">{ticket.ticketType}</span>
          <span className="font-mono tabular-nums text-[#646870] dark:text-[#9499A6] shrink-0">{ticket.bookingReference}</span>
        </div>
      </div>
    </button>
  );
}

export function TicketCollectionCard({tickets,onSelect,variant='default',use24HourTime=false}:{tickets:Ticket[];onSelect:(ticket:Ticket)=>void;variant?:'default'|'compact';use24HourTime?:boolean}) {
  const [choosing,setChoosing]=useState(false);
  const first=tickets[0];
  if(!first)return null;
  return <>
    <div className="relative">
      <TicketCard ticket={first} onSelect={()=>tickets.length===1?onSelect(first):setChoosing(true)} variant={variant} use24HourTime={use24HourTime}/>
      {tickets.length>1&&<span className="pointer-events-none absolute right-3 top-3 inline-flex items-center gap-1 rounded-full bg-blue-600 px-2.5 py-1 text-xs font-bold text-white shadow"><TicketIcon className="h-3.5 w-3.5"/>{tickets.length} tickets</span>}
    </div>
    {choosing&&<div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onClick={()=>setChoosing(false)}><section role="dialog" aria-modal="true" aria-label={`Tickets for ${first.eventName}`} className="w-full max-w-md rounded-2xl bg-white p-5 shadow-xl dark:bg-[#14171E]" onClick={e=>e.stopPropagation()}><header className="flex items-start justify-between gap-3"><div><p className="text-xs font-semibold uppercase tracking-wide text-blue-600">{tickets.length} tickets saved</p><h2 className="mt-1 text-xl font-bold">{first.eventName}</h2><p className="mt-1 text-sm opacity-65">Choose the ticket you want to open.</p></div><button onClick={()=>setChoosing(false)} aria-label="Close ticket list" className="rounded-lg p-2 hover:bg-black/5 dark:hover:bg-white/10"><X className="h-5 w-5"/></button></header><div className="mt-4 max-h-72 space-y-2 overflow-y-auto">{tickets.map(ticket=><button key={ticket.id} onClick={()=>{setChoosing(false);onSelect(ticket)}} className="flex w-full items-center justify-between gap-3 rounded-xl border border-black/10 px-3 py-3 text-left hover:border-blue-500/50 dark:border-white/10"><span className="min-w-0"><strong className="block truncate text-sm">{ticket.ticketType||'Ticket'}</strong><small className="mt-0.5 block truncate opacity-60">{ticket.ticketHolder||'Ticket holder'}</small></span><span className="shrink-0 font-mono text-xs opacity-65">{ticket.bookingReference}</span></button>)}</div></section></div>}
  </>;
}
