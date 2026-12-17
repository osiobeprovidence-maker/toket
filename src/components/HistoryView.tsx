import { useMemo, useState } from 'react';
import { Check, Clock, Search, X } from 'lucide-react';
import { Ticket } from '../types/ticket';
import { formatCompactDate, getEventYear, isPastEvent } from '../utils/dateUtils';
import { getResolvedFileUrl } from '../services/walletStorage';
import { EventArtwork } from './EventArtwork';

interface HistoryViewProps {
  tickets: Ticket[];
  onSelectTicket: (ticket: Ticket) => void;
  onToggleAttended: (ticketId: string) => void;
}

export function HistoryView({
  tickets,
  onSelectTicket,
  onToggleAttended,
}: HistoryViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedYear, setSelectedYear] = useState<string>('all');

  const pastTickets = useMemo(() => {
    return tickets
      .filter((t) => isPastEvent(t.eventDate))
      .sort((a, b) => b.eventDate.localeCompare(a.eventDate));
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

  const attendedCount = useMemo(
    () => pastTickets.filter((t) => t.attended).length,
    [pastTickets]
  );

  return (
    <div className="animate-fade-in">
      <header className="pb-6 border-b border-black/[0.06] dark:border-white/[0.07]">
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
          <div>
            <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#0A0A0B] dark:text-[#F5F6F8]">
              History.
            </h1>
            <p className="mt-1.5 text-base text-[#646870] dark:text-[#9499A6]">
              Past events from your wallet. Mark the ones you attended.
            </p>
          </div>
          <div className="flex items-center gap-3 text-xs text-[#646870] dark:text-[#9499A6] tabular-nums">
            <span>
              <strong className="font-semibold text-[#0A0A0B] dark:text-[#F5F6F8]">
                {pastTickets.length}
              </strong>{' '}
              past
            </span>
            <span aria-hidden="true">·</span>
            <span>
              <strong className="font-semibold text-[#0A0A0B] dark:text-[#F5F6F8]">
                {attendedCount}
              </strong>{' '}
              attended
            </span>
          </div>
        </div>
      </header>

      {/* Search & Year Filter Controls */}
      <div className="mt-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <label htmlFor="history-search" className="sr-only">
            Search past events
          </label>
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#646870] dark:text-[#9499A6]"
            aria-hidden="true"
          />
          <input
            id="history-search"
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search past events or venues"
            className="w-full min-h-[44px] rounded-xl border border-black/[0.09] dark:border-white/[0.1] bg-white dark:bg-[#14171E] pl-10 pr-10 py-2.5 text-sm text-[#0A0A0B] dark:text-[#F5F6F8] placeholder:text-[#646870]/75 dark:placeholder:text-[#9499A6]/70 focus:border-[#1A56DB] dark:focus:border-[#3B82F6] focus:outline-none transition-colors"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear history search"
              className="absolute right-1.5 top-1/2 -translate-y-1/2 min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-[#646870] hover:text-[#0A0A0B] dark:text-[#9499A6] dark:hover:text-[#F5F6F8] cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>

        {/* Year Filter Segmented Control */}
        {availableYears.length > 0 && (
          <div
            role="group"
            aria-label="Filter by year"
            className="inline-flex items-center gap-1 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] p-1 self-start sm:self-auto overflow-x-auto max-w-full"
          >
            <button
              type="button"
              onClick={() => setSelectedYear('all')}
              className={`min-h-[36px] rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                selectedYear === 'all'
                  ? 'bg-white dark:bg-[#1E222D] text-[#0A0A0B] dark:text-[#F5F6F8] shadow-xs'
                  : 'text-[#646870] dark:text-[#9499A6] hover:text-[#0A0A0B] dark:hover:text-[#F5F6F8]'
              }`}
            >
              All years
            </button>
            {availableYears.map((year) => (
              <button
                key={year}
                type="button"
                onClick={() => setSelectedYear(year)}
                className={`min-h-[36px] rounded-lg px-3 py-1.5 text-xs font-medium tabular-nums transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  selectedYear === year
                    ? 'bg-white dark:bg-[#1E222D] text-[#0A0A0B] dark:text-[#F5F6F8] shadow-xs'
                    : 'text-[#646870] dark:text-[#9499A6] hover:text-[#0A0A0B] dark:hover:text-[#F5F6F8]'
                }`}
              >
                {year}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Chronological List */}
      <div className="mt-6">
        {pastTickets.length === 0 ? (
          <div className="rounded-3xl border border-black/[0.07] dark:border-white/[0.08] bg-white dark:bg-[#14171E] px-6 py-14 text-center">
            <div className="mx-auto mb-4 flex h-11 w-11 items-center justify-center rounded-2xl bg-black/[0.04] dark:bg-white/[0.06] text-[#646870] dark:text-[#9499A6]">
              <Clock className="h-5 w-5" aria-hidden="true" />
            </div>
            <h2 className="font-display text-lg font-semibold text-[#0A0A0B] dark:text-[#F5F6F8]">
              No past events yet
            </h2>
            <p className="mt-1.5 text-sm text-[#646870] dark:text-[#9499A6] max-w-sm mx-auto">
              Once an event date passes, your tickets appear here chronologically so you can keep
              a record of shows you attended.
            </p>
          </div>
        ) : filteredPastTickets.length === 0 ? (
          <div className="rounded-2xl border border-black/[0.07] dark:border-white/[0.08] bg-white dark:bg-[#14171E] p-10 text-center">
            <p className="font-display text-base font-semibold text-[#0A0A0B] dark:text-[#F5F6F8]">
              No matching past events
            </p>
            <p className="mt-1 text-sm text-[#646870] dark:text-[#9499A6]">
              Try adjusting your search or year filter.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setSelectedYear('all');
              }}
              className="mt-4 min-h-[44px] inline-flex items-center px-4 py-2 text-sm font-medium text-[#1A56DB] dark:text-[#60A5FA] hover:underline cursor-pointer"
            >
              Reset filters
            </button>
          </div>
        ) : (
          <div className="divide-y divide-black/[0.06] dark:divide-white/[0.07] rounded-2xl border border-black/[0.07] dark:border-white/[0.08] bg-white dark:bg-[#14171E] overflow-hidden">
            {filteredPastTickets.map((ticket) => {
              const resolvedFileUrl = getResolvedFileUrl(ticket);
              const isImageUpload =
                ticket.originalFile?.mimeType.startsWith('image/') && Boolean(resolvedFileUrl);
              const artworkSrc =
                ticket.coverImageUrl || (isImageUpload ? resolvedFileUrl : undefined);

              return (
                <div
                  key={ticket.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 sm:px-5 sm:py-4 transition-colors hover:bg-black/[0.015] dark:hover:bg-white/[0.02]"
                >
                  <button
                    type="button"
                    onClick={() => onSelectTicket(ticket)}
                    className="flex items-center gap-4 text-left min-w-0 flex-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB] rounded-xl cursor-pointer"
                  >
                    <EventArtwork
                      src={artworkSrc}
                      alt={ticket.eventName}
                      title={ticket.eventName}
                      className="h-16 w-20 rounded-xl shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs text-[#646870] dark:text-[#9499A6] tabular-nums">
                        {formatCompactDate(ticket.eventDate)}
                        <span aria-hidden="true"> · </span>
                        {ticket.ticketType}
                      </p>
                      <h3 className="font-display mt-0.5 text-base font-semibold tracking-tight text-[#0A0A0B] dark:text-[#F5F6F8] truncate">
                        {ticket.eventName}
                      </h3>
                      <p className="mt-0.5 text-xs text-[#646870] dark:text-[#9499A6] truncate">
                        {ticket.venue}
                        {ticket.city ? `, ${ticket.city}` : ''}
                      </p>
                    </div>
                  </button>

                  <div className="flex items-center justify-between sm:justify-end gap-2.5 shrink-0 pt-1 sm:pt-0 border-t border-black/[0.04] dark:border-white/[0.05] sm:border-t-0">
                    <button
                      type="button"
                      onClick={() => onToggleAttended(ticket.id)}
                      aria-pressed={ticket.attended}
                      className={`min-h-[44px] inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        ticket.attended
                          ? 'bg-[#1A56DB]/10 dark:bg-[#3B82F6]/15 text-[#1A56DB] dark:text-[#60A5FA]'
                          : 'border border-black/[0.1] dark:border-white/[0.12] text-[#646870] dark:text-[#9499A6] hover:text-[#0A0A0B] dark:hover:text-[#F5F6F8]'
                      }`}
                    >
                      <Check
                        className={`h-3.5 w-3.5 ${
                          ticket.attended ? 'opacity-100' : 'opacity-40'
                        }`}
                        aria-hidden="true"
                      />
                      <span>{ticket.attended ? 'Attended' : 'Mark attended'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onSelectTicket(ticket)}
                      className="min-h-[44px] inline-flex items-center rounded-xl px-3.5 py-2 text-xs font-medium text-[#0A0A0B] dark:text-[#F5F6F8] hover:bg-black/[0.04] dark:hover:bg-white/[0.06] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      View ticket
                    </button>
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
