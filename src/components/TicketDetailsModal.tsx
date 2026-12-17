import { ChangeEvent, FormEvent, useRef, useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  Edit3,
  Eye,
  FileText,
  MapPin,
  QrCode,
  Trash2,
  Upload,
  User,
  X,
} from 'lucide-react';
import { Ticket, TicketFormValues, UploadedFileData } from '../types/ticket';
import { formatEventDate, formatEventTime } from '../utils/dateUtils';
import {
  formatFileSize,
  getResolvedFileUrl,
  isSupportedTicketFile,
  prepareFileForStorage,
} from '../services/walletStorage';
import { useModalBehavior } from '../hooks/useModalBehavior';
import { EventArtwork } from './EventArtwork';
import { TicketFormFields } from './TicketFormFields';

interface TicketDetailsModalProps {
  ticket: Ticket;
  initialMode?: 'view' | 'edit';
  use24HourTime?: boolean;
  onClose: () => void;
  onShowTicket: () => void;
  onViewOriginal: () => void;
  onUpdateTicket: (updated: Ticket) => void;
  onDeleteTicket: (ticketId: string) => void;
}

export function TicketDetailsModal({
  ticket,
  initialMode = 'view',
  use24HourTime = false,
  onClose,
  onShowTicket,
  onViewOriginal,
  onUpdateTicket,
  onDeleteTicket,
}: TicketDetailsModalProps) {
  useModalBehavior(onClose);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [mode, setMode] = useState<'view' | 'edit'>(initialMode);
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  const [formValues, setFormValues] = useState<TicketFormValues>({
    eventName: ticket.eventName,
    eventDate: ticket.eventDate,
    eventTime: ticket.eventTime,
    venue: ticket.venue,
    city: ticket.city,
    ticketType: ticket.ticketType,
    ticketHolder: ticket.ticketHolder,
    bookingReference: ticket.bookingReference,
  });
  const [formErrors, setFormErrors] = useState<Partial<Record<keyof TicketFormValues, string>>>(
    {}
  );
  const [pendingFile, setPendingFile] = useState<UploadedFileData | undefined>(
    ticket.originalFile
  );
  const [fileError, setFileError] = useState<string | null>(null);

  const resolvedFileUrl = getResolvedFileUrl(ticket);
  const isImageUpload =
    ticket.originalFile?.mimeType.startsWith('image/') && Boolean(resolvedFileUrl);
  const artworkSrc = ticket.coverImageUrl || (isImageUpload ? resolvedFileUrl : undefined);

  const handleAttachReplacementFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setFileError(null);
    if (!isSupportedTicketFile(file)) {
      setFileError('Please choose a JPG, JPEG, PNG, WEBP image or PDF document.');
      return;
    }

    try {
      const prepared = await prepareFileForStorage(file);
      setPendingFile({
        id: `file-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        name: file.name,
        mimeType: prepared.mimeType,
        size: prepared.size,
        dataUrl: prepared.dataUrl,
      });
    } catch {
      setFileError('Could not read the selected file.');
    }
  };

  const validateForm = (): boolean => {
    const nextErrors: Partial<Record<keyof TicketFormValues, string>> = {};
    if (!formValues.eventName.trim()) nextErrors.eventName = 'Enter an event name.';
    if (!formValues.eventDate.trim()) nextErrors.eventDate = 'Select an event date.';
    if (!formValues.eventTime.trim()) nextErrors.eventTime = 'Select an event time.';
    if (!formValues.venue.trim()) nextErrors.venue = 'Enter a venue.';
    if (!formValues.city.trim()) nextErrors.city = 'Enter a city.';
    if (!formValues.ticketType.trim()) nextErrors.ticketType = 'Enter a ticket type.';
    if (!formValues.ticketHolder.trim()) nextErrors.ticketHolder = 'Enter the ticket holder.';
    if (!formValues.bookingReference.trim()) {
      nextErrors.bookingReference = 'Enter a booking reference.';
    }
    setFormErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSaveEdit = (e: FormEvent) => {
    e.preventDefault();
    if (!validateForm()) return;

    const preservedCover =
      ticket.coverImageUrl && !ticket.coverImageUrl.startsWith('data:')
        ? ticket.coverImageUrl
        : undefined;

    const updatedTicket: Ticket = {
      ...ticket,
      eventName: formValues.eventName.trim(),
      eventDate: formValues.eventDate,
      eventTime: formValues.eventTime,
      venue: formValues.venue.trim(),
      city: formValues.city.trim(),
      ticketType: formValues.ticketType.trim(),
      ticketHolder: formValues.ticketHolder.trim(),
      bookingReference: formValues.bookingReference.trim(),
      originalFile: pendingFile,
      coverImageUrl: preservedCover,
      updatedAt: new Date().toISOString(),
    };
    onUpdateTicket(updatedTicket);
    setMode('view');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-xs p-0 sm:p-4 animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ticket-details-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full sm:max-w-2xl max-h-[92dvh] flex flex-col overflow-hidden rounded-t-3xl sm:rounded-3xl border border-black/[0.08] dark:border-white/[0.1] bg-white dark:bg-[#14171E] animate-fade-slide-up">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 border-b border-black/[0.06] dark:border-white/[0.08] px-5 py-4">
          <div className="flex items-center gap-2 min-w-0">
            {mode === 'edit' && (
              <button
                type="button"
                onClick={() => {
                  setMode('view');
                  setPendingFile(ticket.originalFile);
                  setFileError(null);
                }}
                aria-label="Back to ticket details"
                className="min-h-[40px] min-w-[40px] -ml-2 flex items-center justify-center rounded-xl text-[#646870] hover:text-[#0A0A0B] dark:text-[#9499A6] dark:hover:text-[#F5F6F8] cursor-pointer"
              >
                <ArrowLeft className="h-5 w-5" aria-hidden="true" />
              </button>
            )}
            <h2
              id="ticket-details-title"
              className="font-display text-lg font-semibold tracking-tight text-[#0A0A0B] dark:text-[#F5F6F8] truncate"
            >
              {mode === 'view' ? 'Ticket details' : 'Edit ticket details'}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close ticket details"
            className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center rounded-xl text-[#646870] hover:text-[#0A0A0B] dark:text-[#9499A6] dark:hover:text-[#F5F6F8] cursor-pointer"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto">
          {mode === 'view' ? (
            <div className="p-5 sm:p-6 space-y-6">
              {/* Top Hero Artwork + Title */}
              <div className="flex flex-col sm:flex-row gap-5">
                <EventArtwork
                  src={artworkSrc}
                  alt={ticket.eventName}
                  title={ticket.eventName}
                  className="aspect-[4/3] w-full sm:w-52 rounded-2xl shrink-0"
                />

                <div className="flex flex-col justify-between min-w-0 flex-1">
                  <div>
                    <p className="text-xs font-medium text-[#1A56DB] dark:text-[#60A5FA]">
                      {ticket.ticketType}
                    </p>
                    <h3 className="font-display mt-1 text-2xl font-bold tracking-tight text-[#0A0A0B] dark:text-[#F5F6F8] text-balance">
                      {ticket.eventName}
                    </h3>
                  </div>

                  <div className="mt-4 space-y-2 text-sm text-[#646870] dark:text-[#9499A6]">
                    <div className="flex items-center gap-2.5">
                      <Calendar className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>
                        {formatEventDate(ticket.eventDate)} ·{' '}
                        {formatEventTime(ticket.eventTime, use24HourTime)}
                      </span>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <MapPin className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>
                        {ticket.venue}
                        {ticket.city ? `, ${ticket.city}` : ''}
                      </span>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <User className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>{ticket.ticketHolder}</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Structured Pass Info */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 rounded-2xl border border-black/[0.07] dark:border-white/[0.08] bg-[#FAFAFA] dark:bg-[#101319] p-4">
                <div>
                  <p className="text-xs text-[#646870] dark:text-[#9499A6]">Booking reference</p>
                  <p className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-[#0A0A0B] dark:text-[#F5F6F8]">
                    {ticket.bookingReference}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[#646870] dark:text-[#9499A6]">Original uploaded file</p>
                  {ticket.originalFile ? (
                    <button
                      type="button"
                      onClick={onViewOriginal}
                      className="mt-0.5 inline-flex items-center gap-1.5 text-sm font-medium text-[#1A56DB] dark:text-[#60A5FA] hover:underline text-left cursor-pointer"
                    >
                      <FileText className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span className="truncate max-w-[200px]">{ticket.originalFile.name}</span>
                    </button>
                  ) : (
                    <p className="mt-0.5 text-sm text-[#646870] dark:text-[#9499A6]">
                      Sample entry · No file attached
                    </p>
                  )}
                </div>
              </div>

              {/* Primary & Secondary Actions */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={onShowTicket}
                  className="min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#1A56DB] hover:bg-[#1E40AF] dark:bg-[#2563EB] dark:hover:bg-[#3B82F6] px-4 py-2.5 text-sm font-semibold text-white transition-colors cursor-pointer"
                >
                  <QrCode className="h-4 w-4" aria-hidden="true" />
                  <span>Show Ticket</span>
                </button>

                <button
                  type="button"
                  onClick={onViewOriginal}
                  className="min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl border border-black/[0.1] dark:border-white/[0.12] bg-white dark:bg-[#171B24] hover:bg-black/[0.03] dark:hover:bg-white/[0.05] px-4 py-2.5 text-sm font-medium text-[#0A0A0B] dark:text-[#F5F6F8] transition-colors cursor-pointer"
                >
                  <Eye className="h-4 w-4" aria-hidden="true" />
                  <span>View Original</span>
                </button>

                <button
                  type="button"
                  onClick={() => setMode('edit')}
                  className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl border border-black/[0.1] dark:border-white/[0.12] bg-white dark:bg-[#171B24] hover:bg-black/[0.03] dark:hover:bg-white/[0.05] px-4 py-2 text-sm font-medium text-[#0A0A0B] dark:text-[#F5F6F8] transition-colors cursor-pointer"
                >
                  <Edit3 className="h-4 w-4" aria-hidden="true" />
                  <span>Edit Details</span>
                </button>

                {!confirmingDelete ? (
                  <button
                    type="button"
                    onClick={() => setConfirmingDelete(true)}
                    className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl border border-red-200 dark:border-red-500/25 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-500/10 px-4 py-2 text-sm font-medium transition-colors cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                    <span>Delete Ticket</span>
                  </button>
                ) : (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onDeleteTicket(ticket.id)}
                      className="flex-1 min-h-[44px] rounded-xl bg-red-600 hover:bg-red-700 px-3 py-2 text-xs font-semibold text-white transition-colors cursor-pointer"
                    >
                      Confirm delete
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmingDelete(false)}
                      className="min-h-[44px] rounded-xl border border-black/[0.1] dark:border-white/[0.12] px-3 py-2 text-xs font-medium text-[#646870] dark:text-[#9499A6] cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <form id="edit-ticket-form" onSubmit={handleSaveEdit} className="p-5 sm:p-6 space-y-5">
              {/* Attach / Replace Original File */}
              <div className="rounded-2xl border border-black/[0.07] dark:border-white/[0.08] bg-[#FAFAFA] dark:bg-[#101319] p-4">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".jpg,.jpeg,.png,.webp,.pdf,image/jpeg,image/png,image/webp,application/pdf"
                  onChange={handleAttachReplacementFile}
                  className="hidden"
                />
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-[#646870] dark:text-[#9499A6]">
                      Original ticket file (image or PDF)
                    </p>
                    <p className="mt-0.5 truncate text-sm font-medium text-[#0A0A0B] dark:text-[#F5F6F8]">
                      {pendingFile
                        ? `${pendingFile.name} (${formatFileSize(pendingFile.size)})`
                        : 'No file attached'}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-black/[0.1] dark:border-white/[0.12] bg-white dark:bg-[#171B24] px-3 py-1.5 text-xs font-medium text-[#0A0A0B] dark:text-[#F5F6F8] cursor-pointer"
                    >
                      <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{pendingFile ? 'Replace file' : 'Attach file'}</span>
                    </button>
                    {pendingFile && (
                      <button
                        type="button"
                        onClick={() => setPendingFile(undefined)}
                        className="min-h-[40px] rounded-xl px-2.5 py-1.5 text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-500/10 cursor-pointer"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                </div>
                {fileError && (
                  <p className="mt-2 text-xs text-red-600 dark:text-red-400">{fileError}</p>
                )}
              </div>

              <TicketFormFields
                values={formValues}
                onChange={setFormValues}
                errors={formErrors}
              />
            </form>
          )}
        </div>

        {/* Edit Mode Footer */}
        {mode === 'edit' && (
          <div className="flex items-center justify-end gap-3 border-t border-black/[0.06] dark:border-white/[0.08] px-5 py-4 bg-white dark:bg-[#14171E]">
            <button
              type="button"
              onClick={() => {
                setMode('view');
                setPendingFile(ticket.originalFile);
              }}
              className="min-h-[44px] rounded-xl px-4 py-2 text-sm font-medium text-[#646870] hover:text-[#0A0A0B] dark:text-[#9499A6] dark:hover:text-[#F5F6F8] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="edit-ticket-form"
              className="min-h-[44px] rounded-xl bg-[#1A56DB] hover:bg-[#1E40AF] dark:bg-[#2563EB] dark:hover:bg-[#3B82F6] px-5 py-2 text-sm font-semibold text-white transition-colors cursor-pointer"
            >
              Save changes
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
