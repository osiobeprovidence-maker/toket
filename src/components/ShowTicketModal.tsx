import { useState } from 'react';
import { FileText, Sun, X } from 'lucide-react';
import { Ticket } from '../types/ticket';
import { formatEventDate, formatEventTime } from '../utils/dateUtils';
import { getPdfViewerUrl, getResolvedFileUrl } from '../services/walletStorage';
import { useModalBehavior } from '../hooks/useModalBehavior';
import { EventArtwork } from './EventArtwork';

interface ShowTicketModalProps {
  ticket: Ticket;
  use24HourTime?: boolean;
  onClose: () => void;
  onViewOriginal: () => void;
  onAttachFile: () => void;
}

export function ShowTicketModal({
  ticket,
  use24HourTime = false,
  onClose,
  onViewOriginal,
  onAttachFile,
}: ShowTicketModalProps) {
  useModalBehavior(onClose);
  const [highContrastPass, setHighContrastPass] = useState(true);
  const fileUrl = getResolvedFileUrl(ticket);
  const isImage = ticket.originalFile?.mimeType.startsWith('image/') && Boolean(fileUrl);
  const isPdf = ticket.originalFile?.mimeType === 'application/pdf' && Boolean(fileUrl);
  const pdfViewerUrl =
    isPdf && ticket.originalFile
      ? getPdfViewerUrl(ticket.originalFile.id, fileUrl)
      : undefined;

  const artworkSrc = ticket.coverImageUrl || (isImage ? fileUrl : undefined);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4 animate-fade-in overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="show-ticket-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md my-auto animate-fade-slide-up">
        {/* Top bar controls */}
        <div className="mb-3 flex items-center justify-between text-white">
          <button
            type="button"
            onClick={() => setHighContrastPass((prev) => !prev)}
            className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-white/15 hover:bg-white/25 px-3.5 py-2 text-xs font-medium text-white transition-colors cursor-pointer"
          >
            <Sun className="h-4 w-4" aria-hidden="true" />
            <span>{highContrastPass ? 'Standard surface' : 'Bright gate pass'}</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close digital ticket"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-white/15 hover:bg-white/25 text-white transition-colors cursor-pointer"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Apple Wallet-inspired Pass Card */}
        <div
          className={`overflow-hidden rounded-3xl shadow-2xl transition-colors duration-200 ${
            highContrastPass
              ? 'bg-white text-[#0A0A0B]'
              : 'bg-[#14171E] text-[#F5F6F8] border border-white/10'
          }`}
        >
          {/* Pass Artwork Header */}
          <div className="relative h-40 w-full overflow-hidden">
            <EventArtwork
              src={artworkSrc}
              alt={ticket.eventName}
              title={ticket.eventName}
              className="h-full w-full"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />
            <div className="absolute inset-x-5 bottom-4 flex items-end justify-between gap-3 text-white">
              <div className="min-w-0">
                <p className="text-xs font-medium text-white/80 truncate">
                  {ticket.ticketType}
                </p>
                <h2
                  id="show-ticket-title"
                  className="font-display text-xl font-bold tracking-tight text-white line-clamp-2"
                >
                  {ticket.eventName}
                </h2>
              </div>
              <span className="font-display text-sm font-bold tracking-tight text-white/90 shrink-0">
                tocket
              </span>
            </div>
          </div>

          {/* Pass Metadata Body */}
          <div className="px-6 pt-5 pb-5 space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <p
                  className={`text-[11px] font-medium ${
                    highContrastPass ? 'text-[#646870]' : 'text-[#9499A6]'
                  }`}
                >
                  Date
                </p>
                <p className="mt-0.5 text-sm font-semibold">
                  {formatEventDate(ticket.eventDate)}
                </p>
              </div>
              <div>
                <p
                  className={`text-[11px] font-medium ${
                    highContrastPass ? 'text-[#646870]' : 'text-[#9499A6]'
                  }`}
                >
                  Time
                </p>
                <p className="mt-0.5 text-sm font-semibold tabular-nums">
                  {formatEventTime(ticket.eventTime, use24HourTime)}
                </p>
              </div>
            </div>

            <div>
              <p
                className={`text-[11px] font-medium ${
                  highContrastPass ? 'text-[#646870]' : 'text-[#9499A6]'
                }`}
              >
                Venue
              </p>
              <p className="mt-0.5 text-sm font-semibold">
                {ticket.venue}
                {ticket.city ? `, ${ticket.city}` : ''}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <p
                  className={`text-[11px] font-medium ${
                    highContrastPass ? 'text-[#646870]' : 'text-[#9499A6]'
                  }`}
                >
                  Ticket holder
                </p>
                <p className="mt-0.5 text-sm font-semibold truncate">{ticket.ticketHolder}</p>
              </div>
              <div>
                <p
                  className={`text-[11px] font-medium ${
                    highContrastPass ? 'text-[#646870]' : 'text-[#9499A6]'
                  }`}
                >
                  Booking reference
                </p>
                <p className="mt-0.5 font-mono text-sm font-medium tabular-nums">
                  {ticket.bookingReference}
                </p>
              </div>
            </div>
          </div>

          {/* Perforated Pass Divider */}
          <div className="relative flex items-center py-1">
            <div className="h-5 w-2.5 rounded-r-full bg-[#121316]" />
            <div
              className={`flex-1 border-t border-dashed ${
                highContrastPass ? 'border-black/15' : 'border-white/15'
              }`}
            />
            <div className="h-5 w-2.5 rounded-l-full bg-[#121316]" />
          </div>

          {/* Verification / Original Code Zone (NEVER generates fake QR or barcode) */}
          <div className="px-6 pt-3 pb-6">
            {isImage ? (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span
                    className={highContrastPass ? 'text-[#646870]' : 'text-[#9499A6]'}
                  >
                    Original uploaded ticket
                  </span>
                  <button
                    type="button"
                    onClick={onViewOriginal}
                    className={`min-h-[44px] inline-flex items-center px-2 -mr-2 font-medium hover:underline cursor-pointer ${
                      highContrastPass ? 'text-[#1A56DB]' : 'text-[#60A5FA]'
                    }`}
                  >
                    Expand full view
                  </button>
                </div>
                <div className="overflow-hidden rounded-2xl border border-black/10 bg-white p-2">
                  <img
                    src={fileUrl}
                    alt={`Original ticket pass for ${ticket.eventName}`}
                    className="max-h-60 w-full rounded-xl object-contain"
                  />
                </div>
              </div>
            ) : isPdf ? (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span
                    className={highContrastPass ? 'text-[#646870]' : 'text-[#9499A6]'}
                  >
                    Original PDF pass
                  </span>
                  <button
                    type="button"
                    onClick={onViewOriginal}
                    className={`min-h-[44px] inline-flex items-center px-2 -mr-2 font-medium hover:underline cursor-pointer ${
                      highContrastPass ? 'text-[#1A56DB]' : 'text-[#60A5FA]'
                    }`}
                  >
                    Open full PDF
                  </button>
                </div>
                <div className="overflow-hidden rounded-2xl border border-black/10 bg-white">
                  <iframe
                    title={`Ticket PDF for ${ticket.eventName}`}
                    src={pdfViewerUrl}
                    className="h-52 w-full"
                  />
                </div>
              </div>
            ) : (
              <div
                className={`rounded-2xl border p-4 text-center ${
                  highContrastPass
                    ? 'border-black/[0.08] bg-[#FAFAFA]'
                    : 'border-white/[0.1] bg-[#0F1116]'
                }`}
              >
                <FileText
                  className={`mx-auto h-5 w-5 mb-2 ${
                    highContrastPass ? 'text-[#646870]' : 'text-[#9499A6]'
                  }`}
                  aria-hidden="true"
                />
                <p className="text-xs font-medium">
                  No original ticket file attached
                </p>
                <p
                  className={`mt-1 text-xs leading-relaxed ${
                    highContrastPass ? 'text-[#646870]' : 'text-[#9499A6]'
                  }`}
                >
                  {ticket.originalFile?.isSessionOnly
                    ? 'The uploaded file exceeded browser storage and expired after reload. Re-attach it to display the original QR or barcode.'
                    : 'Attach your original screenshot or PDF to display its QR code or barcode here.'}
                </p>
                <button
                  type="button"
                  onClick={onAttachFile}
                  className="mt-3 min-h-[40px] inline-flex items-center justify-center rounded-xl bg-[#1A56DB] hover:bg-[#1E40AF] px-4 py-1.5 text-xs font-semibold text-white transition-colors cursor-pointer"
                >
                  Attach ticket file
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
