import { Download, FileText, X } from 'lucide-react';
import { Ticket } from '../types/ticket';
import {
  formatFileSize,
  getPdfViewerUrl,
  getResolvedFileUrl,
} from '../services/walletStorage';
import { useModalBehavior } from '../hooks/useModalBehavior';

interface OriginalFileModalProps {
  ticket: Ticket;
  onClose: () => void;
  onAttachFile: () => void;
}

export function OriginalFileModal({
  ticket,
  onClose,
  onAttachFile,
}: OriginalFileModalProps) {
  useModalBehavior(onClose);
  const fileUrl = getResolvedFileUrl(ticket);
  const file = ticket.originalFile;
  const isPdf = file?.mimeType === 'application/pdf';
  const isImage = file?.mimeType.startsWith('image/');
  const pdfViewerUrl = isPdf && file ? getPdfViewerUrl(file.id, fileUrl) : undefined;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4 animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="original-file-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-3xl max-h-[90dvh] flex flex-col overflow-hidden rounded-3xl border border-black/[0.08] dark:border-white/[0.1] bg-white dark:bg-[#14171E] animate-fade-slide-up">
        <div className="flex items-center justify-between gap-4 border-b border-black/[0.06] dark:border-white/[0.08] px-5 py-4">
          <div className="min-w-0">
            <h2
              id="original-file-title"
              className="font-display text-base font-semibold text-[#0A0A0B] dark:text-[#F5F6F8] truncate"
            >
              {file ? file.name : `${ticket.eventName} · Original file`}
            </h2>
            {file && (
              <p className="text-xs text-[#646870] dark:text-[#9499A6] tabular-nums">
                {file.mimeType} · {formatFileSize(file.size)}
              </p>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {fileUrl && file && (
              <a
                href={fileUrl}
                download={file.name}
                className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl border border-black/[0.1] dark:border-white/[0.12] px-3.5 py-2 text-xs font-medium text-[#0A0A0B] dark:text-[#F5F6F8] hover:bg-black/[0.03] dark:hover:bg-white/[0.05] transition-colors"
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                <span>Download</span>
              </a>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close original file viewer"
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#646870] hover:text-[#0A0A0B] dark:text-[#9499A6] dark:hover:text-[#F5F6F8] cursor-pointer"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-auto p-5 bg-[#FAFAFA] dark:bg-[#0D0F14] flex items-center justify-center">
          {fileUrl && isImage ? (
            <img
              src={fileUrl}
              alt={`Original uploaded file for ${ticket.eventName}`}
              className="max-h-[70dvh] w-auto rounded-xl object-contain"
            />
          ) : pdfViewerUrl && isPdf ? (
            <iframe
              title={`Original PDF for ${ticket.eventName}`}
              src={pdfViewerUrl}
              className="h-[68dvh] w-full rounded-xl border border-black/[0.08] dark:border-white/[0.1] bg-white"
            />
          ) : (
            <div className="max-w-sm py-12 text-center">
              <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-black/[0.05] dark:bg-white/[0.06] text-[#646870] dark:text-[#9499A6]">
                <FileText className="h-6 w-6" aria-hidden="true" />
              </div>
              <p className="font-display text-base font-semibold text-[#0A0A0B] dark:text-[#F5F6F8]">
                No uploaded file available
              </p>
              <p className="mt-1.5 text-sm text-[#646870] dark:text-[#9499A6]">
                {file?.isSessionOnly
                  ? 'This file exceeded browser localStorage limits and was cleared when the page reloaded.'
                  : 'Sample events do not include an uploaded barcode file. You can attach an image or PDF anytime.'}
              </p>
              <button
                type="button"
                onClick={onAttachFile}
                className="mt-5 min-h-[44px] inline-flex items-center justify-center rounded-xl bg-[#1A56DB] hover:bg-[#1E40AF] px-4 py-2 text-sm font-semibold text-white transition-colors cursor-pointer"
              >
                Attach ticket file
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
