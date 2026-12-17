import { ChangeEvent, DragEvent, FormEvent, useRef, useState } from 'react';
import { ArrowLeft, FileText, Info, Trash2, Upload, X } from 'lucide-react';
import { Ticket, TicketFormValues, UploadedFileData } from '../types/ticket';
import {
  formatFileSize,
  getPdfViewerUrl,
  isSupportedTicketFile,
  prepareFileForStorage,
  reportFailedUploadToServer,
} from '../services/walletStorage';
import { simulateTicketExtraction } from '../utils/simulatedExtraction';
import { useModalBehavior } from '../hooks/useModalBehavior';
import { TicketFormFields } from './TicketFormFields';

interface ImportTicketModalProps {
  defaultHolderName: string;
  onClose: () => void;
  onSaveTicket: (ticket: Ticket) => void;
}

export function ImportTicketModal({
  defaultHolderName,
  onClose,
  onSaveTicket,
}: ImportTicketModalProps) {
  useModalBehavior(onClose);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [step, setStep] = useState<'upload' | 'details'>('upload');
  const [isDragging, setIsDragging] = useState(false);
  const [isReadingFile, setIsReadingFile] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);
  const [selectedFile, setSelectedFile] = useState<UploadedFileData | null>(null);

  const [formValues, setFormValues] = useState<TicketFormValues>(() =>
    simulateTicketExtraction('new-ticket.png', defaultHolderName)
  );
  const [formErrors, setFormErrors] = useState<Partial<Record<keyof TicketFormValues, string>>>(
    {}
  );

  const processSelectedFile = async (file: File) => {
    setFileError(null);

    if (!isSupportedTicketFile(file)) {
      const reason =
        'Unsupported file format. Please choose a JPG, JPEG, PNG, WEBP image or a PDF document.';
      setFileError(reason);
      void reportFailedUploadToServer({
        filename: file.name,
        mimeType: file.type,
        size: file.size,
        reason,
        errorCode: 'UNSUPPORTED_FILE_FORMAT',
      });
      return;
    }

    if (file.size > 20 * 1024 * 1024) {
      const reason = 'This file exceeds 20 MB. Please upload a smaller ticket image or PDF.';
      setFileError(reason);
      void reportFailedUploadToServer({
        filename: file.name,
        mimeType: file.type,
        size: file.size,
        reason,
        errorCode: 'FILE_SIZE_LIMIT_EXCEEDED',
      });
      return;
    }

    setIsReadingFile(true);
    try {
      const prepared = await prepareFileForStorage(file);
      const fileData: UploadedFileData = {
        id: `file-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        name: file.name,
        mimeType: prepared.mimeType,
        size: prepared.size,
        dataUrl: prepared.dataUrl,
      };
      setSelectedFile(fileData);
      setFormValues(simulateTicketExtraction(file.name, defaultHolderName));
    } catch {
      const reason = 'Could not read the selected file. Please try another image or PDF.';
      setFileError(reason);
      void reportFailedUploadToServer({
        filename: file.name,
        mimeType: file.type,
        size: file.size,
        reason,
        errorCode: 'FILE_READ_ERROR',
      });
    } finally {
      setIsReadingFile(false);
    }
  };

  const handleFileInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      void processSelectedFile(file);
    }
    e.target.value = '';
  };

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  };

  const handleDragLeave = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void processSelectedFile(file);
    }
  };

  const handleRemoveFile = () => {
    setSelectedFile(null);
    setFileError(null);
  };

  const handleContinue = () => {
    if (!selectedFile) return;
    setStep('details');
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

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!validateForm()) return;

    const nowIso = new Date().toISOString();

    const newTicket: Ticket = {
      id: `tkt-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      eventName: formValues.eventName.trim(),
      eventDate: formValues.eventDate,
      eventTime: formValues.eventTime,
      venue: formValues.venue.trim(),
      city: formValues.city.trim(),
      ticketType: formValues.ticketType.trim(),
      ticketHolder: formValues.ticketHolder.trim(),
      bookingReference: formValues.bookingReference.trim(),
      originalFile: selectedFile ?? undefined,
      attended: false,
      createdAt: nowIso,
      updatedAt: nowIso,
      isSample: false,
    };

    onSaveTicket(newTicket);
  };

  const isPdf = selectedFile?.mimeType === 'application/pdf';
  const pdfPreviewUrl =
    isPdf && selectedFile
      ? getPdfViewerUrl(selectedFile.id, selectedFile.dataUrl)
      : undefined;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-xs p-0 sm:p-4 animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="import-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full sm:max-w-xl max-h-[92dvh] flex flex-col overflow-hidden rounded-t-3xl sm:rounded-3xl border border-black/[0.08] dark:border-white/[0.1] bg-white dark:bg-[#14171E] animate-fade-slide-up">
        {/* Modal Header */}
        <div className="flex items-center justify-between gap-4 border-b border-black/[0.06] dark:border-white/[0.08] px-5 py-4">
          <div className="flex items-center gap-2 min-w-0">
            {step === 'details' && (
              <button
                type="button"
                onClick={() => setStep('upload')}
                aria-label="Back to file selection"
                className="min-h-[40px] min-w-[40px] -ml-2 flex items-center justify-center rounded-xl text-[#646870] hover:text-[#0A0A0B] dark:text-[#9499A6] dark:hover:text-[#F5F6F8] cursor-pointer"
              >
                <ArrowLeft className="h-5 w-5" aria-hidden="true" />
              </button>
            )}
            <div className="min-w-0">
              <h2
                id="import-modal-title"
                className="font-display text-lg font-semibold tracking-tight text-[#0A0A0B] dark:text-[#F5F6F8] truncate"
              >
                {step === 'upload' ? 'Add ticket' : 'Review ticket details'}
              </h2>
              <p className="text-xs text-[#646870] dark:text-[#9499A6]">
                {step === 'upload' ? 'Step 1 of 2 · Upload file' : 'Step 2 of 2 · Confirm details'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center rounded-xl text-[#646870] hover:text-[#0A0A0B] dark:text-[#9499A6] dark:hover:text-[#F5F6F8] cursor-pointer"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto px-5 py-5">
          {step === 'upload' ? (
            <div className="space-y-5">
              <input
                ref={fileInputRef}
                type="file"
                accept=".jpg,.jpeg,.png,.webp,.pdf,image/jpeg,image/png,image/webp,application/pdf"
                onChange={handleFileInputChange}
                className="hidden"
                aria-label="Choose ticket image, screenshot, or PDF"
              />

              {!selectedFile ? (
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => fileInputRef.current?.click()}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      fileInputRef.current?.click();
                    }
                  }}
                  onDragOver={handleDragOver}
                  onDragLeave={handleDragLeave}
                  onDrop={handleDrop}
                  className={`flex flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-12 text-center transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB] ${
                    isDragging
                      ? 'border-[#1A56DB] bg-[#1A56DB]/[0.05] dark:border-[#3B82F6] dark:bg-[#3B82F6]/[0.08]'
                      : 'border-black/[0.14] dark:border-white/[0.15] hover:border-black/[0.28] dark:hover:border-white/[0.28] bg-[#FAFAFA] dark:bg-[#101319]'
                  }`}
                >
                  <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#1A56DB]/10 dark:bg-[#3B82F6]/15 text-[#1A56DB] dark:text-[#60A5FA]">
                    <Upload className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <p className="font-display text-base font-semibold text-[#0A0A0B] dark:text-[#F5F6F8]">
                    {isReadingFile
                      ? 'Preparing file preview...'
                      : 'Drop your ticket file here, or browse'}
                  </p>
                  <p className="mt-1.5 text-sm text-[#646870] dark:text-[#9499A6] max-w-xs">
                    Upload a ticket image, screenshot, or PDF. Supports JPG, JPEG, PNG, WEBP, and PDF.
                  </p>
                  <span className="mt-5 min-h-[44px] inline-flex items-center rounded-xl border border-black/[0.12] dark:border-white/[0.14] bg-white dark:bg-[#171B24] px-4 py-2 text-sm font-medium text-[#0A0A0B] dark:text-[#F5F6F8]">
                    Choose file
                  </span>
                </div>
              ) : (
                <div className="space-y-4">
                  {/* File Preview */}
                  <div className="overflow-hidden rounded-2xl border border-black/[0.08] dark:border-white/[0.1] bg-[#FAFAFA] dark:bg-[#101319]">
                    {isPdf ? (
                      <div className="p-4 space-y-3">
                        <div className="flex items-center gap-3">
                          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#1A56DB]/10 dark:bg-[#3B82F6]/15 text-[#1A56DB] dark:text-[#60A5FA] shrink-0">
                            <FileText className="h-5 w-5" aria-hidden="true" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-medium text-[#0A0A0B] dark:text-[#F5F6F8]">
                              {selectedFile.name}
                            </p>
                            <p className="text-xs text-[#646870] dark:text-[#9499A6] tabular-nums">
                              PDF document · {formatFileSize(selectedFile.size)}
                            </p>
                          </div>
                        </div>
                        {pdfPreviewUrl && (
                          <div className="overflow-hidden rounded-xl border border-black/[0.07] dark:border-white/[0.08] bg-white">
                            <iframe
                              title={`Preview of ${selectedFile.name}`}
                              src={pdfPreviewUrl}
                              className="h-56 sm:h-64 w-full"
                            />
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="p-3">
                        <img
                          src={selectedFile.dataUrl}
                          alt={`Preview of ${selectedFile.name}`}
                          className="max-h-72 w-full rounded-xl object-contain bg-black/[0.03] dark:bg-black/40"
                        />
                      </div>
                    )}

                    <div className="flex items-center justify-between gap-3 border-t border-black/[0.06] dark:border-white/[0.08] px-4 py-3 bg-white dark:bg-[#14171E]">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-[#0A0A0B] dark:text-[#F5F6F8]">
                          {selectedFile.name}
                        </p>
                        <p className="text-xs text-[#646870] dark:text-[#9499A6] tabular-nums">
                          {formatFileSize(selectedFile.size)}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={handleRemoveFile}
                        className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-medium text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-500/10 transition-colors shrink-0 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Remove</span>
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {fileError && (
                <p
                  role="alert"
                  className="rounded-xl border border-red-200 dark:border-red-500/30 bg-red-50 dark:bg-red-500/10 px-4 py-3 text-xs text-red-700 dark:text-red-300"
                >
                  {fileError}
                </p>
              )}
            </div>
          ) : (
            <form id="import-ticket-form" onSubmit={handleSubmit} className="space-y-5">
              {/* Honest simulated extraction disclosure */}
              <div className="flex items-start gap-3 rounded-2xl border border-[#1A56DB]/20 dark:border-[#3B82F6]/25 bg-[#1A56DB]/[0.05] dark:bg-[#3B82F6]/[0.08] px-4 py-3">
                <Info
                  className="h-4 w-4 text-[#1A56DB] dark:text-[#60A5FA] mt-0.5 shrink-0"
                  aria-hidden="true"
                />
                <p className="text-xs leading-relaxed text-[#0A0A0B] dark:text-[#E2E5EC]">
                  <strong>Simulated extraction preview:</strong> Fields below are sample
                  placeholders generated from your file name for demonstration—no real OCR is
                  performed. Edit any field before saving.
                </p>
              </div>

              {selectedFile && (
                <div className="flex items-center justify-between gap-3 rounded-xl border border-black/[0.07] dark:border-white/[0.08] bg-[#FAFAFA] dark:bg-[#101319] px-3.5 py-2.5">
                  <div className="flex items-center gap-3 min-w-0">
                    {selectedFile.mimeType.startsWith('image/') && selectedFile.dataUrl ? (
                      <img
                        src={selectedFile.dataUrl}
                        alt={selectedFile.name}
                        className="h-10 w-10 rounded-lg object-cover shrink-0"
                      />
                    ) : (
                      <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#1A56DB]/10 dark:bg-[#3B82F6]/15 text-[#1A56DB] dark:text-[#60A5FA] shrink-0">
                        <FileText className="h-4 w-4" aria-hidden="true" />
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="truncate text-xs font-medium text-[#0A0A0B] dark:text-[#F5F6F8]">
                        {selectedFile.name}
                      </p>
                      <p className="text-[11px] text-[#646870] dark:text-[#9499A6] tabular-nums">
                        Attached original · {formatFileSize(selectedFile.size)}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setStep('upload')}
                    className="min-h-[36px] px-2.5 text-xs font-medium text-[#1A56DB] dark:text-[#60A5FA] hover:underline shrink-0 cursor-pointer"
                  >
                    Change
                  </button>
                </div>
              )}

              <TicketFormFields
                values={formValues}
                onChange={setFormValues}
                errors={formErrors}
              />
            </form>
          )}
        </div>

        {/* Modal Footer */}
        <div className="flex items-center justify-end gap-3 border-t border-black/[0.06] dark:border-white/[0.08] px-5 py-4 bg-white dark:bg-[#14171E]">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] rounded-xl px-4 py-2 text-sm font-medium text-[#646870] hover:text-[#0A0A0B] dark:text-[#9499A6] dark:hover:text-[#F5F6F8] cursor-pointer"
          >
            Cancel
          </button>

          {step === 'upload' ? (
            <button
              type="button"
              disabled={!selectedFile || isReadingFile}
              onClick={handleContinue}
              className="min-h-[44px] rounded-xl bg-[#1A56DB] hover:bg-[#1E40AF] disabled:opacity-40 disabled:pointer-events-none dark:bg-[#2563EB] dark:hover:bg-[#3B82F6] px-5 py-2 text-sm font-semibold text-white transition-colors cursor-pointer"
            >
              Continue
            </button>
          ) : (
            <button
              type="submit"
              form="import-ticket-form"
              className="min-h-[44px] rounded-xl bg-[#1A56DB] hover:bg-[#1E40AF] dark:bg-[#2563EB] dark:hover:bg-[#3B82F6] px-5 py-2 text-sm font-semibold text-white transition-colors cursor-pointer"
            >
              Save to wallet
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
