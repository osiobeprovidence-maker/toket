import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, FileSearch, Lock, Search, X } from 'lucide-react';
import {
  AdminTicketRecord,
  fetchAdminTicketDetail,
  fetchAdminTickets,
  formatBytes,
  formatDateTimeShort,
} from '../../services/adminApi';

export function AdminTicketsView() {
  const [tickets, setTickets] = useState<AdminTicketRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'success' | 'failed'>('all');
  const [formatFilter, setFormatFilter] = useState<'all' | 'pdf' | 'image'>('all');

  const [inspectedTicket, setInspectedTicket] = useState<AdminTicketRecord | null>(null);
  const [privacyNotice, setPrivacyNotice] = useState<string | null>(null);
  const [inspectLoading, setInspectLoading] = useState(false);

  const loadTickets = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchAdminTickets({
        search: search.trim(),
        uploadStatus: statusFilter,
        format: formatFilter,
      });
      setTickets(res.tickets);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load ticket metadata.');
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, formatFilter]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadTickets();
    }, 150);
    return () => window.clearTimeout(timer);
  }, [loadTickets]);

  const handleInspect = async (ticketId: string) => {
    setInspectLoading(true);
    try {
      const res = await fetchAdminTicketDetail(ticketId);
      setInspectedTicket(res.ticket);
      setPrivacyNotice(res.privacyNotice);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load ticket diagnostics.');
    } finally {
      setInspectLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-bold tracking-tight text-[#0F172A]">
          Ticket Upload Monitoring
        </h2>
        <p className="mt-1 text-sm text-[#64748B]">
          Track file metadata, format health, and failed upload diagnostics without exposing user pass contents.
        </p>
      </div>

      {/* Privacy Safeguard Notice */}
      <div className="flex items-start gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3.5 text-xs text-[#475569]">
        <Lock className="h-4 w-4 text-[#0F172A] shrink-0 mt-0.5" aria-hidden="true" />
        <div>
          <span className="font-semibold text-[#0F172A]">Privacy protection enforced:</span>{' '}
          Private event titles, seat/booking codes, holder details, and uploaded file binaries are
          redacted from all administrator endpoints and views.
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search
            className="h-4 w-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search Ticket ID, filename, or owner..."
            aria-label="Search ticket metadata"
            className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-white pl-10 pr-4 py-2 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#2563EB] focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="Filter by upload status"
            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white p-1"
          >
            {(['all', 'success', 'failed'] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setStatusFilter(s)}
                className={`min-h-[36px] rounded-lg px-3 py-1.5 text-xs font-medium capitalize transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  statusFilter === s
                    ? 'bg-[#0F172A] text-white'
                    : 'text-[#64748B] hover:text-[#0F172A]'
                }`}
              >
                {s === 'all' ? 'All statuses' : s}
              </button>
            ))}
          </div>

          <div
            role="group"
            aria-label="Filter by file format"
            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white p-1"
          >
            {(['all', 'pdf', 'image'] as const).map((fmt) => (
              <button
                key={fmt}
                type="button"
                onClick={() => setFormatFilter(fmt)}
                className={`min-h-[36px] rounded-lg px-3 py-1.5 text-xs font-medium uppercase transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  formatFilter === fmt
                    ? 'bg-[#0F172A] text-white'
                    : 'text-[#64748B] hover:text-[#0F172A]'
                }`}
              >
                {fmt === 'all' ? 'All formats' : fmt}
              </button>
            ))}
          </div>
        </div>
      </div>

      {error && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-red-700">
          {error}
        </div>
      )}

      {/* Metadata Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                <th className="py-3 px-4">Ticket ID</th>
                <th className="py-3 px-4">Owner</th>
                <th className="py-3 px-4">Original Filename</th>
                <th className="py-3 px-4">Format</th>
                <th className="py-3 px-4 text-right">Size</th>
                <th className="py-3 px-4">Upload Date</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Diagnostics</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {loading && tickets.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-[#64748B]">
                    Loading ticket metadata...
                  </td>
                </tr>
              ) : tickets.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-[#64748B]">
                    No ticket upload records match the current filters.
                  </td>
                </tr>
              ) : (
                tickets.map((t) => (
                  <tr key={t.id} className="hover:bg-slate-50/60 transition-colors">
                    <td className="py-3 px-4 font-mono text-[11px] text-[#0F172A] whitespace-nowrap">
                      {t.id}
                    </td>
                    <td className="py-3 px-4">
                      <p className="font-medium text-[#0F172A] truncate max-w-[150px]">
                        {t.ownerName}
                      </p>
                      <p className="text-[11px] text-[#64748B] truncate max-w-[150px]">
                        {t.ownerEmail}
                      </p>
                    </td>
                    <td className="py-3 px-4 font-mono text-[11px] text-[#334155] max-w-[200px] truncate">
                      {t.originalFilename}
                    </td>
                    <td className="py-3 px-4 uppercase font-medium text-[#475569] whitespace-nowrap">
                      {t.fileFormat === 'none' ? 'Manual' : t.fileFormat}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-[#475569] tabular-nums whitespace-nowrap">
                      {formatBytes(t.fileSizeBytes)}
                    </td>
                    <td className="py-3 px-4 text-[#475569] tabular-nums whitespace-nowrap">
                      {formatDateTimeShort(t.uploadDate)}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="space-y-0.5">
                        <span
                          className={`inline-flex items-center gap-1.5 font-medium capitalize ${
                            t.uploadStatus === 'failed' ? 'text-red-600' : 'text-emerald-700'
                          }`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              t.uploadStatus === 'failed' ? 'bg-red-600' : 'bg-emerald-600'
                            }`}
                          />
                          {t.uploadStatus}
                        </span>
                        <p className="text-[11px] text-[#64748B] capitalize">
                          Extract: {t.extractionStatus.replace('_', ' ')}
                        </p>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        disabled={inspectLoading}
                        onClick={() => void handleInspect(t.id)}
                        className="min-h-[34px] inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-[#0F172A] hover:bg-slate-50 cursor-pointer"
                      >
                        <FileSearch className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Inspect</span>
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Diagnostic Inspection Modal */}
      {inspectedTicket && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="ticket-inspect-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setInspectedTicket(null);
          }}
        >
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl space-y-4">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 id="ticket-inspect-title" className="font-display text-lg font-bold text-[#0F172A]">
                  Ticket Diagnostic Record
                </h3>
                <p className="font-mono text-xs text-[#64748B]">{inspectedTicket.id}</p>
              </div>
              <button
                type="button"
                onClick={() => setInspectedTicket(null)}
                aria-label="Close ticket diagnostics"
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-[#64748B] hover:text-[#0F172A] cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {inspectedTicket.uploadStatus === 'failed' && (
              <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-red-800 space-y-1.5">
                <div className="flex items-center gap-2 font-semibold">
                  <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Error Code: {inspectedTicket.errorCode || 'PROCESSING_ERROR'}</span>
                </div>
                <p className="leading-relaxed">
                  {inspectedTicket.failureReason || 'No failure reason recorded.'}
                </p>
              </div>
            )}

            <dl className="grid grid-cols-2 gap-3 text-xs rounded-xl border border-slate-200 p-4">
              <div>
                <dt className="text-[#64748B]">Owner</dt>
                <dd className="mt-0.5 font-medium text-[#0F172A]">{inspectedTicket.ownerName}</dd>
                <dd className="text-[11px] text-[#64748B]">{inspectedTicket.ownerEmail}</dd>
              </div>
              <div>
                <dt className="text-[#64748B]">Original Filename</dt>
                <dd className="mt-0.5 font-mono text-[#0F172A] break-all">
                  {inspectedTicket.originalFilename}
                </dd>
              </div>
              <div>
                <dt className="text-[#64748B]">File Format & Size</dt>
                <dd className="mt-0.5 font-mono text-[#0F172A] tabular-nums">
                  {inspectedTicket.fileFormat.toUpperCase()} ·{' '}
                  {formatBytes(inspectedTicket.fileSizeBytes)}
                </dd>
              </div>
              <div>
                <dt className="text-[#64748B]">Upload Timestamp</dt>
                <dd className="mt-0.5 text-[#0F172A] tabular-nums">
                  {formatDateTimeShort(inspectedTicket.uploadDate)}
                </dd>
              </div>
              <div>
                <dt className="text-[#64748B]">Upload Status</dt>
                <dd className="mt-0.5 font-semibold capitalize text-[#0F172A]">
                  {inspectedTicket.uploadStatus}
                </dd>
              </div>
              <div>
                <dt className="text-[#64748B]">Extraction Status</dt>
                <dd className="mt-0.5 font-semibold capitalize text-[#0F172A]">
                  {inspectedTicket.extractionStatus.replace('_', ' ')}
                </dd>
              </div>
            </dl>

            {privacyNotice && (
              <p className="rounded-lg bg-slate-50 px-3.5 py-2.5 text-[11px] text-[#64748B]">
                {privacyNotice}
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
