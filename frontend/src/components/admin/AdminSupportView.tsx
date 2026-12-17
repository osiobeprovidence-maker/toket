import { FormEvent, useCallback, useEffect, useState } from 'react';
import { MessageSquare, Search, Send, X } from 'lucide-react';
import {
  addAdminSupportNote,
  AdminSupportNote,
  AdminSupportRequest,
  fetchAdminSupportDetail,
  fetchAdminSupportRequests,
  formatDateTimeShort,
  updateAdminSupportStatus,
} from '../../services/adminApi';

interface AdminSupportViewProps {
  permissions: string[];
  onDataChanged: () => void;
}

const STATUS_LABELS: Record<AdminSupportRequest['status'], string> = {
  open: 'Open',
  in_progress: 'In progress',
  resolved: 'Resolved',
  closed: 'Closed',
};

export function AdminSupportView({ permissions, onDataChanged }: AdminSupportViewProps) {
  const canWrite = permissions.includes('support:write');

  const [requests, setRequests] = useState<AdminSupportRequest[]>([]);
  const [counts, setCounts] = useState({ total: 0, unresolved: 0, resolved: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [search, setSearch] = useState('');

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detailRequest, setDetailRequest] = useState<AdminSupportRequest | null>(null);
  const [detailNotes, setDetailNotes] = useState<AdminSupportNote[]>([]);
  const [detailLoading, setDetailLoading] = useState(false);

  const [noteInput, setNoteInput] = useState('');
  const [savingNote, setSavingNote] = useState(false);
  const [savingStatus, setSavingStatus] = useState(false);

  const loadQueue = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchAdminSupportRequests({
        status: statusFilter,
        search: search.trim(),
      });
      setRequests(res.requests);
      setCounts(res.counts);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load support queue.');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, search]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadQueue();
    }, 150);
    return () => window.clearTimeout(timer);
  }, [loadQueue]);

  const openRequest = async (id: string) => {
    setSelectedId(id);
    setDetailLoading(true);
    try {
      const res = await fetchAdminSupportDetail(id);
      setDetailRequest(res.request);
      setDetailNotes(res.notes);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to open support request.');
    } finally {
      setDetailLoading(false);
    }
  };

  const handleStatusChange = async (nextStatus: AdminSupportRequest['status']) => {
    if (!detailRequest) return;
    setSavingStatus(true);
    try {
      await updateAdminSupportStatus(detailRequest.id, nextStatus);
      setDetailRequest({ ...detailRequest, status: nextStatus });
      await loadQueue();
      onDataChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update status.');
    } finally {
      setSavingStatus(false);
    }
  };

  const handleAddNote = async (e: FormEvent) => {
    e.preventDefault();
    if (!detailRequest || !noteInput.trim()) return;
    setSavingNote(true);
    try {
      const res = await addAdminSupportNote(detailRequest.id, noteInput.trim());
      setDetailNotes((prev) => [...prev, res.note]);
      setNoteInput('');
      await loadQueue();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save internal note.');
    } finally {
      setSavingNote(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold tracking-tight text-[#0F172A]">
            Support Management
          </h2>
          <p className="mt-1 text-sm text-[#64748B]">
            Review user support requests, update resolution status, and collaborate via internal notes.
          </p>
        </div>

        <div className="flex items-center gap-4 text-xs tabular-nums">
          <div className="rounded-lg border border-slate-200 bg-white px-3 py-2">
            <span className="text-[#64748B]">Unresolved: </span>
            <strong className="font-semibold text-[#0F172A]">{counts.unresolved}</strong>
          </div>
          <div className="rounded-lg border border-slate-200 bg-white px-3 py-2">
            <span className="text-[#64748B]">Resolved: </span>
            <strong className="font-semibold text-emerald-700">{counts.resolved}</strong>
          </div>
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
            placeholder="Search subject, requester name, or email..."
            aria-label="Search support requests"
            className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-white pl-10 pr-4 py-2 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#2563EB] focus:outline-none"
          />
        </div>

        <div
          role="group"
          aria-label="Filter by support request status"
          className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-slate-200 bg-white p-1 self-start"
        >
          {(['all', 'open', 'in_progress', 'resolved', 'closed'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`min-h-[36px] rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                statusFilter === st
                  ? 'bg-[#0F172A] text-white'
                  : 'text-[#64748B] hover:text-[#0F172A]'
              }`}
            >
              {st === 'all' ? 'All' : STATUS_LABELS[st]}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-red-700">
          {error}
        </div>
      )}

      {/* Support Queue Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                <th className="py-3 px-4">Subject</th>
                <th className="py-3 px-4">Requester</th>
                <th className="py-3 px-4">Topic</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Updated</th>
                <th className="py-3 px-4 text-right">Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {loading && requests.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-[#64748B]">
                    Loading support requests...
                  </td>
                </tr>
              ) : requests.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-[#64748B]">
                    No support requests match the current filter.
                  </td>
                </tr>
              ) : (
                requests.map((req) => (
                  <tr
                    key={req.id}
                    onClick={() => void openRequest(req.id)}
                    className="hover:bg-slate-50/80 transition-colors cursor-pointer"
                  >
                    <td className="py-3.5 px-4">
                      <p className="font-medium text-[#0F172A]">{req.subject}</p>
                      <p className="font-mono text-[11px] text-[#64748B]">{req.id}</p>
                    </td>
                    <td className="py-3.5 px-4">
                      <p className="font-medium text-[#0F172A]">{req.requester_name}</p>
                      <p className="text-[11px] text-[#64748B]">{req.requester_email}</p>
                    </td>
                    <td className="py-3.5 px-4 capitalize text-[#475569] whitespace-nowrap">
                      {req.category.replace('_', ' ')}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span
                        className={`font-medium ${
                          req.status === 'open'
                            ? 'text-amber-700'
                            : req.status === 'in_progress'
                              ? 'text-[#2563EB]'
                              : req.status === 'resolved'
                                ? 'text-emerald-700'
                                : 'text-[#64748B]'
                        }`}
                      >
                        {STATUS_LABELS[req.status]}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-[#475569] tabular-nums whitespace-nowrap">
                      {formatDateTimeShort(req.updated_at)}
                    </td>
                    <td className="py-3.5 px-4 text-right tabular-nums text-[#475569]">
                      <span className="inline-flex items-center gap-1">
                        <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
                        {req.notesCount ?? 0}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Request Detail Modal */}
      {selectedId && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="support-detail-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setSelectedId(null);
              setDetailRequest(null);
            }
          }}
        >
          <div className="w-full max-w-2xl max-h-[90dvh] flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-6 py-4">
              <div className="min-w-0">
                <h3
                  id="support-detail-title"
                  className="font-display text-lg font-bold text-[#0F172A] truncate"
                >
                  {detailRequest ? detailRequest.subject : 'Loading request...'}
                </h3>
                {detailRequest && (
                  <p className="text-xs text-[#64748B]">
                    {detailRequest.requester_name} ({detailRequest.requester_email}) ·{' '}
                    <span className="font-mono">{detailRequest.id}</span>
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => {
                  setSelectedId(null);
                  setDetailRequest(null);
                }}
                aria-label="Close support request"
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-[#64748B] hover:text-[#0F172A] cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              {detailLoading || !detailRequest ? (
                <div className="py-10 text-center text-xs text-[#64748B]">Loading thread...</div>
              ) : (
                <>
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#64748B]">
                      <span className="capitalize">
                        Topic: {detailRequest.category.replace('_', ' ')}
                      </span>
                      <span className="tabular-nums">
                        Submitted {formatDateTimeShort(detailRequest.created_at)}
                      </span>
                    </div>
                    <p className="text-sm leading-relaxed text-[#0F172A]">
                      {detailRequest.description}
                    </p>
                    {detailRequest.related_ticket_id && (
                      <p className="font-mono text-[11px] text-[#475569]">
                        Related Ticket ID: {detailRequest.related_ticket_id}
                      </p>
                    )}
                  </div>

                  {/* Status Controls */}
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <span className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
                      Resolution Status
                    </span>
                    <div className="inline-flex flex-wrap items-center gap-1.5">
                      {(['open', 'in_progress', 'resolved', 'closed'] as const).map((st) => (
                        <button
                          key={st}
                          type="button"
                          disabled={!canWrite || savingStatus}
                          onClick={() => void handleStatusChange(st)}
                          className={`min-h-[36px] rounded-lg px-3 py-1.5 text-xs font-medium border transition-colors cursor-pointer disabled:opacity-60 ${
                            detailRequest.status === st
                              ? 'border-[#0F172A] bg-[#0F172A] text-white'
                              : 'border-slate-200 bg-white text-[#475569] hover:border-slate-300'
                          }`}
                        >
                          {STATUS_LABELS[st]}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Internal Admin Notes */}
                  <div className="space-y-3">
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
                      Internal Admin Notes ({detailNotes.length})
                    </h4>

                    <div className="space-y-2.5">
                      {detailNotes.length === 0 ? (
                        <p className="text-xs text-[#64748B]">
                          No internal notes added yet.
                        </p>
                      ) : (
                        detailNotes.map((n) => (
                          <div
                            key={n.id}
                            className="rounded-xl border border-slate-200 bg-white p-3.5 text-xs space-y-1"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-semibold text-[#0F172A]">{n.author_name}</span>
                              <span className="text-[11px] text-[#64748B] tabular-nums">
                                {formatDateTimeShort(n.created_at)}
                              </span>
                            </div>
                            <p className="text-[#334155] leading-relaxed">{n.note}</p>
                          </div>
                        ))
                      )}
                    </div>

                    {canWrite && (
                      <form onSubmit={handleAddNote} className="pt-2 flex gap-2">
                        <input
                          type="text"
                          value={noteInput}
                          onChange={(e) => setNoteInput(e.target.value)}
                          placeholder="Add an internal investigation note..."
                          aria-label="Internal admin note"
                          className="flex-1 min-h-[42px] rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
                        />
                        <button
                          type="submit"
                          disabled={savingNote || !noteInput.trim()}
                          className="min-h-[42px] inline-flex items-center gap-1.5 rounded-xl bg-[#0F172A] hover:bg-slate-800 disabled:opacity-40 px-4 py-2 text-xs font-semibold text-white whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <Send className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Add note</span>
                        </button>
                      </form>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
