import { ArrowUpRight } from 'lucide-react';
import { Ticket } from '../types/ticket';
import {
  formatCompactDate,
  formatEventTime,
  getRelativeDayLabel,
  isPastEvent,
} from '../utils/dateUtils';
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
  const isImageUpload =
    ticket.originalFile?.mimeType.startsWith('image/') && Boolean(resolvedFileUrl);

  const artworkSrc = ticket.coverImageUrl || (isImageUpload ? resolvedFileUrl : undefined);

  if (variant === 'compact') {
    return (
      <button
        type="button"
        onClick={() => onSelect(ticket)}
        className="group w-full min-h-[72px] text-left flex items-center gap-4 rounded-2xl border border-black/[0.07] dark:border-white/[0.08] bg-white dark:bg-[#14171E] p-3 transition-all duration-150 hover:border-black/[0.16] dark:hover:border-white/[0.18] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB] cursor-pointer"
      >
        <EventArtwork
          src={artworkSrc}
          alt={ticket.eventName}
          title={ticket.eventName}
          className="h-16 w-20 rounded-xl shrink-0"
        />
        <div className="min-w-0 flex-1">
          <h3 className="font-display truncate text-base font-semibold tracking-tight text-[#0A0A0B] dark:text-[#F5F6F8]">
            {ticket.eventName}
          </h3>
          <p className="mt-0.5 truncate text-xs text-[#646870] dark:text-[#9499A6]">
            {formatCompactDate(ticket.eventDate)}
            <span aria-hidden="true"> · </span>
            {ticket.venue}
          </p>
          <p className="mt-1 truncate text-xs font-medium text-[#1A56DB] dark:text-[#60A5FA]">
            {ticket.ticketType}
            {past && (
              <span className="font-normal text-[#646870] dark:text-[#9499A6]">
                {' '}
                · Past
              </span>
            )}
          </p>
        </div>
        <ArrowUpRight
          className="h-4 w-4 text-[#646870] dark:text-[#9499A6] opacity-60 group-hover:opacity-100 transition-opacity shrink-0 mr-1"
          aria-hidden="true"
        />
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
        <EventArtwork
          src={artworkSrc}
          alt={ticket.eventName}
          title={ticket.eventName}
          className="h-full w-full transition-transform duration-300 group-hover:scale-[1.02]"
        />
      </div>

      <div className="flex flex-1 flex-col justify-between p-4 sm:p-5">
        <div>
          <div className="flex items-center justify-between gap-2 text-xs text-[#646870] dark:text-[#9499A6]">
            <span className="truncate">
              {formatCompactDate(ticket.eventDate)}
              {ticket.eventTime ? ` · ${formatEventTime(ticket.eventTime, use24HourTime)}` : ''}
            </span>
            {relativeDay && (
              <span className="shrink-0 font-medium text-[#1A56DB] dark:text-[#60A5FA]">
                {relativeDay}
              </span>
            )}
          </div>

          <h3 className="font-display mt-1.5 text-lg font-semibold tracking-tight text-[#0A0A0B] dark:text-[#F5F6F8] line-clamp-1">
            {ticket.eventName}
          </h3>

          <p className="mt-1 text-sm text-[#646870] dark:text-[#9499A6] line-clamp-1">
            {ticket.venue}
            {ticket.city ? `, ${ticket.city}` : ''}
          </p>
        </div>

        <div className="mt-4 pt-3 border-t border-black/[0.06] dark:border-white/[0.06] flex items-center justify-between gap-2 text-xs">
          <span className="font-medium text-[#0A0A0B] dark:text-[#E2E5EC] truncate">
            {ticket.ticketType}
          </span>
          <span className="font-mono tabular-nums text-[#646870] dark:text-[#9499A6] shrink-0">
            {ticket.bookingReference}
          </span>
        </div>
      </div>
    </button>
  );
}
