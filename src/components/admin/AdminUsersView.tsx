import { FormEvent, useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  Eye,
  RotateCcw,
  Search,
  ShieldAlert,
  Trash2,
  UserCheck,
  UserX,
  X,
} from 'lucide-react';
import {
  AdminManagedUser,
  AdminUserDetail,
  deleteAdminUser,
  fetchAdminUserDetail,
  fetchAdminUsers,
  formatBytes,
  formatDateShort,
  formatDateTimeShort,
  updateAdminUserStatus,
} from '../../services/adminApi';

interface AdminUsersViewProps {
  permissions: string[];
  onDataChanged: () => void;
}

export function AdminUsersView({ permissions, onDataChanged }: AdminUsersViewProps) {
  const canWrite = permissions.includes('users:write');
  const canDelete = permissions.includes('users:delete');

  const [users, setUsers] = useState<AdminManagedUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'suspended'>('all');

  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [detail, setDetail] = useState<AdminUserDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  // Action dialogs
  const [suspendTarget, setSuspendTarget] = useState<AdminManagedUser | null>(null);
  const [suspendReason, setSuspendReason] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<AdminManagedUser | null>(null);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [actionBusy, setActionBusy] = useState(false);
  const [actionFeedback, setActionFeedback] = useState<string | null>(null);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchAdminUsers({ search: search.trim(), status: statusFilter });
      setUsers(res.users);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load users.');
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadUsers();
    }, 150);
    return () => window.clearTimeout(timer);
  }, [loadUsers]);

  const openUserDetail = async (userId: string) => {
    setSelectedUserId(userId);
    setDetail(null);
    setDetailLoading(true);
    try {
      const data = await fetchAdminUserDetail(userId);
      setDetail(data);
    } catch (err) {
      setActionFeedback(err instanceof Error ? err.message : 'Failed to load user profile.');
    } finally {
      setDetailLoading(false);
    }
  };

  const handleSuspendSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!suspendTarget) return;
    setActionBusy(true);
    try {
      await updateAdminUserStatus(
        suspendTarget.id,
        'suspended',
        suspendReason.trim() || 'Suspended by administrator review.'
      );
      setActionFeedback(`Suspended ${suspendTarget.email} and revoked active sessions.`);
      setSuspendTarget(null);
      setSuspendReason('');
      await loadUsers();
      if (selectedUserId === suspendTarget.id) {
        await openUserDetail(suspendTarget.id);
      }
      onDataChanged();
    } catch (err) {
      setActionFeedback(err instanceof Error ? err.message : 'Failed to suspend account.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleReactivate = async (user: AdminManagedUser) => {
    setActionBusy(true);
    try {
      await updateAdminUserStatus(user.id, 'active');
      setActionFeedback(`Reactivated ${user.email}.`);
      await loadUsers();
      if (selectedUserId === user.id) {
        await openUserDetail(user.id);
      }
      onDataChanged();
    } catch (err) {
      setActionFeedback(err instanceof Error ? err.message : 'Failed to reactivate account.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleDeleteSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!deleteTarget) return;
    setActionBusy(true);
    try {
      await deleteAdminUser(deleteTarget.id, deleteConfirmText.trim());
      setActionFeedback(`Deleted user account ${deleteTarget.email} and associated records.`);
      if (selectedUserId === deleteTarget.id) {
        setSelectedUserId(null);
        setDetail(null);
      }
      setDeleteTarget(null);
      setDeleteConfirmText('');
      await loadUsers();
      onDataChanged();
    } catch (err) {
      setActionFeedback(err instanceof Error ? err.message : 'Failed to delete user.');
    } finally {
      setActionBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold tracking-tight text-[#0F172A]">
            User Management
          </h2>
          <p className="mt-1 text-sm text-[#64748B]">
            Inspect registered tocket accounts, manage status, and review per-user usage.
          </p>
        </div>

        <div className="text-xs text-[#64748B] tabular-nums">
          {users.length} {users.length === 1 ? 'account' : 'accounts'} shown
        </div>
      </div>

      {actionFeedback && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs text-[#0F172A]"
        >
          <span>{actionFeedback}</span>
          <button
            type="button"
            onClick={() => setActionFeedback(null)}
            className="min-h-[32px] min-w-[32px] flex items-center justify-center rounded-md text-[#64748B] hover:text-[#0F172A] cursor-pointer"
            aria-label="Dismiss notification"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Search + Status Filter */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search
            className="h-4 w-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by user name or email..."
            aria-label="Search registered users"
            className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-white pl-10 pr-4 py-2 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#2563EB] focus:outline-none"
          />
        </div>

        <div
          role="group"
          aria-label="Filter users by account status"
          className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white p-1 self-start"
        >
          {(['all', 'active', 'suspended'] as const).map((statusKey) => (
            <button
              key={statusKey}
              type="button"
              onClick={() => setStatusFilter(statusKey)}
              className={`min-h-[36px] rounded-lg px-3 py-1.5 text-xs font-medium capitalize transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                statusFilter === statusKey
                  ? 'bg-[#0F172A] text-white'
                  : 'text-[#64748B] hover:text-[#0F172A]'
              }`}
            >
              {statusKey}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-red-700">
          {error}
        </div>
      )}

      {/* Users Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                <th className="py-3 px-4">User</th>
                <th className="py-3 px-4">Registered</th>
                <th className="py-3 px-4 text-right">Tickets</th>
                <th className="py-3 px-4 text-right">Storage</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {loading && users.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-xs text-[#64748B]">
                    Loading registered users...
                  </td>
                </tr>
              ) : users.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-xs text-[#64748B]">
                    No users match the current filter.
                  </td>
                </tr>
              ) : (
                users.map((u) => (
                  <tr key={u.id} className="hover:bg-slate-50/60 transition-colors">
                    <td className="py-3.5 px-4">
                      <div className="min-w-0">
                        <p className="font-medium text-[#0F172A] truncate">
                          {u.name}
                          {u.is_demo ? (
                            <span className="ml-2 text-[11px] font-normal text-[#64748B]">
                              (Sample Wallet)
                            </span>
                          ) : null}
                        </p>
                        <p className="text-xs text-[#64748B] truncate">{u.email}</p>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-[#475569] tabular-nums whitespace-nowrap">
                      {formatDateShort(u.created_at)}
                    </td>
                    <td className="py-3.5 px-4 text-right text-xs font-medium text-[#0F172A] tabular-nums">
                      {u.ticket_count}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono text-xs text-[#475569] tabular-nums whitespace-nowrap">
                      {formatBytes(u.storage_bytes)}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center gap-1.5 text-xs font-medium ${
                          u.status === 'active' ? 'text-emerald-700' : 'text-red-600'
                        }`}
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            u.status === 'active' ? 'bg-emerald-600' : 'bg-red-600'
                          }`}
                        />
                        {u.status === 'active' ? 'Active' : 'Suspended'}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => void openUserDetail(u.id)}
                          className="min-h-[36px] inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-[#0F172A] hover:bg-slate-50 cursor-pointer"
                        >
                          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Profile</span>
                        </button>

                        {canWrite && (
                          u.status === 'active' ? (
                            <button
                              type="button"
                              onClick={() => {
                                setSuspendTarget(u);
                                setSuspendReason('');
                              }}
                              className="min-h-[36px] inline-flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-xs font-medium text-amber-800 hover:bg-amber-100 cursor-pointer"
                            >
                              <UserX className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Suspend</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={actionBusy}
                              onClick={() => void handleReactivate(u)}
                              className="min-h-[36px] inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-medium text-emerald-800 hover:bg-emerald-100 cursor-pointer"
                            >
                              <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Reactivate</span>
                            </button>
                          )
                        )}

                        {canDelete && (
                          <button
                            type="button"
                            onClick={() => {
                              setDeleteTarget(u);
                              setDeleteConfirmText('');
                            }}
                            aria-label={`Delete ${u.name}`}
                            className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg border border-red-200 bg-white text-red-600 hover:bg-red-50 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* User Profile Drawer/Modal */}
      {selectedUserId && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="admin-user-detail-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setSelectedUserId(null);
              setDetail(null);
            }
          }}
        >
          <div className="w-full max-w-2xl max-h-[90dvh] flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between gap-4 border-b border-slate-200 px-6 py-4">
              <div>
                <h3
                  id="admin-user-detail-title"
                  className="font-display text-lg font-bold text-[#0F172A]"
                >
                  {detail ? detail.user.name : 'Loading user profile...'}
                </h3>
                {detail && (
                  <p className="text-xs text-[#64748B]">
                    {detail.user.email} · ID <span className="font-mono">{detail.user.id}</span>
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => {
                  setSelectedUserId(null);
                  setDetail(null);
                }}
                aria-label="Close user profile"
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[#64748B] hover:text-[#0F172A] cursor-pointer"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              {detailLoading || !detail ? (
                <div className="py-12 text-center text-xs text-[#64748B]">
                  Loading user metadata...
                </div>
              ) : (
                <>
                  {detail.user.status === 'suspended' && (
                    <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800 space-y-1">
                      <p className="font-semibold">Account currently suspended</p>
                      <p>{detail.user.suspended_reason || 'No reason specified.'}</p>
                    </div>
                  )}

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                    <div className="rounded-lg border border-slate-200 p-3">
                      <p className="text-[#64748B]">Status</p>
                      <p className="mt-1 font-semibold capitalize text-[#0F172A]">
                        {detail.user.status}
                      </p>
                    </div>
                    <div className="rounded-lg border border-slate-200 p-3">
                      <p className="text-[#64748B]">Auth Provider</p>
                      <p className="mt-1 font-semibold text-[#0F172A]">
                        {detail.user.auth_provider}
                      </p>
                    </div>
                    <div className="rounded-lg border border-slate-200 p-3">
                      <p className="text-[#64748B]">Registered</p>
                      <p className="mt-1 font-semibold tabular-nums text-[#0F172A]">
                        {formatDateShort(detail.user.created_at)}
                      </p>
                    </div>
                    <div className="rounded-lg border border-slate-200 p-3">
                      <p className="text-[#64748B]">Last Active</p>
                      <p className="mt-1 font-semibold tabular-nums text-[#0F172A]">
                        {formatDateTimeShort(detail.user.last_active_at)}
                      </p>
                    </div>
                  </div>

                  {/* Privacy-redacted ticket metadata list */}
                  <div>
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-[#64748B] mb-2">
                      Uploaded Ticket Metadata ({detail.tickets.length}) — Private pass contents redacted
                    </h4>
                    <div className="rounded-xl border border-slate-200 divide-y divide-slate-100">
                      {detail.tickets.length === 0 ? (
                        <p className="p-4 text-xs text-[#64748B]">No tickets uploaded by this user.</p>
                      ) : (
                        detail.tickets.map((t) => (
                          <div
                            key={t.id}
                            className="px-4 py-2.5 flex items-center justify-between gap-3 text-xs"
                          >
                            <div className="min-w-0">
                              <p className="font-mono font-medium text-[#0F172A] truncate">
                                {t.original_filename || 'Manual ticket entry'}
                              </p>
                              <p className="text-[11px] text-[#64748B] tabular-nums">
                                {t.id} · {t.file_format.toUpperCase()} ·{' '}
                                {formatBytes(t.file_size_bytes)}
                              </p>
                            </div>
                            <span
                              className={`font-medium capitalize shrink-0 ${
                                t.upload_status === 'failed' ? 'text-red-600' : 'text-emerald-700'
                              }`}
                            >
                              {t.upload_status}
                            </span>
                          </div>
                        ))
                      )}
                    </div>
                  </div>

                  {/* Account Audit Trail */}
                  <div>
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-[#64748B] mb-2">
                      Account Security & Activity Trail
                    </h4>
                    <div className="rounded-xl border border-slate-200 divide-y divide-slate-100">
                      {detail.auditHistory.length === 0 ? (
                        <p className="p-4 text-xs text-[#64748B]">No account events logged.</p>
                      ) : (
                        detail.auditHistory.map((log) => (
                          <div key={log.id} className="px-4 py-2.5 text-xs space-y-0.5">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-mono font-semibold text-[#0F172A]">
                                {log.action}
                              </span>
                              <span className="text-[11px] text-[#64748B] tabular-nums">
                                {formatDateTimeShort(log.created_at)}
                              </span>
                            </div>
                            <p className="text-[#475569]">{log.details}</p>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>

            {detail && (canWrite || canDelete) && (
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50 px-6 py-4">
                {canWrite && (
                  detail.user.status === 'active' ? (
                    <button
                      type="button"
                      onClick={() => {
                        setSuspendTarget(detail.user);
                        setSuspendReason('');
                      }}
                      className="min-h-[40px] inline-flex items-center gap-2 rounded-lg border border-amber-300 bg-amber-50 px-4 py-2 text-xs font-semibold text-amber-800 hover:bg-amber-100 cursor-pointer"
                    >
                      <ShieldAlert className="h-4 w-4" aria-hidden="true" />
                      <span>Suspend account</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={actionBusy}
                      onClick={() => void handleReactivate(detail.user)}
                      className="min-h-[40px] inline-flex items-center gap-2 rounded-lg border border-emerald-300 bg-emerald-50 px-4 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 cursor-pointer"
                    >
                      <RotateCcw className="h-4 w-4" aria-hidden="true" />
                      <span>Reactivate account</span>
                    </button>
                  )
                )}

                {canDelete && (
                  <button
                    type="button"
                    onClick={() => {
                      setDeleteTarget(detail.user);
                      setDeleteConfirmText('');
                    }}
                    className="min-h-[40px] inline-flex items-center gap-2 rounded-lg border border-red-300 bg-white px-4 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                    <span>Delete account</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Suspend Confirmation Modal */}
      {suspendTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="suspend-user-title"
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <h3 id="suspend-user-title" className="font-display text-lg font-bold text-[#0F172A]">
              Suspend {suspendTarget.name}?
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-[#64748B]">
              Suspending <span className="font-medium text-[#0F172A]">{suspendTarget.email}</span>{' '}
              immediately revokes active user sessions and blocks sign-in until reactivated.
            </p>
            <form onSubmit={handleSuspendSubmit} className="mt-4 space-y-4">
              <div>
                <label
                  htmlFor="suspend-reason-input"
                  className="block text-xs font-medium text-[#475569] mb-1.5"
                >
                  Suspension reason (recorded in audit log)
                </label>
                <textarea
                  id="suspend-reason-input"
                  rows={3}
                  value={suspendReason}
                  onChange={(e) => setSuspendReason(e.target.value)}
                  placeholder="e.g. Upload abuse review or user-requested lock"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
                />
              </div>
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setSuspendTarget(null)}
                  className="min-h-[40px] rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-[#475569] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionBusy}
                  className="min-h-[40px] rounded-lg bg-amber-600 hover:bg-amber-700 disabled:opacity-60 px-4 py-2 text-xs font-semibold text-white cursor-pointer"
                >
                  {actionBusy ? 'Suspending...' : 'Confirm Suspension'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Safeguard Modal */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-user-title"
        >
          <div className="w-full max-w-md rounded-2xl border border-red-200 bg-white p-6 shadow-xl">
            <div className="flex items-center gap-2.5 text-red-600">
              <AlertCircle className="h-5 w-5" aria-hidden="true" />
              <h3 id="delete-user-title" className="font-display text-lg font-bold text-[#0F172A]">
                Permanently delete account?
              </h3>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-[#475569]">
              This permanently removes <strong>{deleteTarget.name}</strong> ({deleteTarget.email}),
              all {deleteTarget.ticket_count} uploaded ticket records, and stored files. This cannot
              be undone.
            </p>
            <form onSubmit={handleDeleteSubmit} className="mt-4 space-y-4">
              <div>
                <label
                  htmlFor="admin-delete-confirm"
                  className="block text-xs font-medium text-[#475569] mb-1.5"
                >
                  Type <span className="font-mono font-bold text-[#0F172A]">DELETE</span> to confirm
                </label>
                <input
                  id="admin-delete-confirm"
                  type="text"
                  autoComplete="off"
                  value={deleteConfirmText}
                  onChange={(e) => setDeleteConfirmText(e.target.value)}
                  placeholder="DELETE"
                  className="w-full min-h-[42px] rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm text-[#0F172A] focus:border-red-600 focus:outline-none"
                />
              </div>
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setDeleteTarget(null)}
                  className="min-h-[40px] rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-[#475569] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionBusy || deleteConfirmText.trim() !== 'DELETE'}
                  className="min-h-[40px] rounded-lg bg-red-600 hover:bg-red-700 disabled:opacity-40 px-4 py-2 text-xs font-semibold text-white cursor-pointer"
                >
                  {actionBusy ? 'Deleting...' : 'Delete Permanently'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
