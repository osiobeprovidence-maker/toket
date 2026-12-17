import { FormEvent, useCallback, useEffect, useState } from 'react';
import { ShieldAlert, UserPlus } from 'lucide-react';
import {
  AdminRole,
  AdminSecurityData,
  AuditLogItem,
  createStaffAdmin,
  fetchAdminSecurity,
  formatDateTimeShort,
  updateRolePermissions,
  updateStaffAdminRole,
} from '../../services/adminApi';

interface AdminSecurityViewProps {
  permissions: string[];
  currentAdminId: string;
}

type SecuritySubTab = 'audit' | 'logins' | 'suspicious' | 'suspensions' | 'roles';

function AuditTable({ logs, emptyLabel }: { logs: AuditLogItem[]; emptyLabel: string }) {
  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
              <th className="py-3 px-4">Timestamp</th>
              <th className="py-3 px-4">Action</th>
              <th className="py-3 px-4">Actor</th>
              <th className="py-3 px-4">Details</th>
              <th className="py-3 px-4">Severity</th>
              <th className="py-3 px-4">IP</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-xs">
            {logs.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-10 text-center text-[#64748B]">
                  {emptyLabel}
                </td>
              </tr>
            ) : (
              logs.map((log) => (
                <tr key={log.id} className="hover:bg-slate-50/60">
                  <td className="py-3 px-4 tabular-nums text-[#475569] whitespace-nowrap">
                    {formatDateTimeShort(log.created_at)}
                  </td>
                  <td className="py-3 px-4 font-mono text-[11px] font-semibold text-[#0F172A] whitespace-nowrap">
                    {log.action}
                  </td>
                  <td className="py-3 px-4">
                    <p className="font-medium text-[#0F172A]">{log.actor_email}</p>
                    <p className="text-[11px] text-[#64748B] capitalize">
                      {log.actor_role.replace('_', ' ')}
                    </p>
                  </td>
                  <td className="py-3 px-4 text-[#334155] max-w-md">{log.details}</td>
                  <td className="py-3 px-4 whitespace-nowrap">
                    <span
                      className={`font-semibold uppercase text-[11px] ${
                        log.severity === 'critical'
                          ? 'text-red-600'
                          : log.severity === 'warning'
                            ? 'text-amber-700'
                            : 'text-[#64748B]'
                      }`}
                    >
                      {log.severity}
                    </span>
                  </td>
                  <td className="py-3 px-4 font-mono text-[11px] text-[#64748B] whitespace-nowrap">
                    {log.ip_address || '—'}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function AdminSecurityView({ permissions, currentAdminId }: AdminSecurityViewProps) {
  const canManageRoles = permissions.includes('roles:manage');

  const [subTab, setSubTab] = useState<SecuritySubTab>('audit');
  const [data, setData] = useState<AdminSecurityData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Add staff admin form
  const [staffName, setStaffName] = useState('');
  const [staffEmail, setStaffEmail] = useState('');
  const [staffPassword, setStaffPassword] = useState('');
  const [staffRole, setStaffRole] = useState<AdminRole>('support');
  const [creatingStaff, setCreatingStaff] = useState(false);

  const loadSecurity = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchAdminSecurity();
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load security & audit records.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSecurity();
  }, [loadSecurity]);

  const handleTogglePermission = async (role: AdminRole, permission: string, current: string[]) => {
    if (!canManageRoles || role === 'super_admin') return;
    const next = current.includes(permission)
      ? current.filter((p) => p !== permission)
      : [...current, permission];
    try {
      await updateRolePermissions(role, next);
      setFeedback(`Updated "${permission}" for role ${role}.`);
      await loadSecurity();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update role permissions.');
    }
  };

  const handleStaffRoleChange = async (staffId: string, nextRole: AdminRole) => {
    if (!canManageRoles) return;
    try {
      await updateStaffAdminRole(staffId, nextRole);
      setFeedback('Administrator role assignment updated.');
      await loadSecurity();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not change staff role.');
    }
  };

  const handleCreateStaff = async (e: FormEvent) => {
    e.preventDefault();
    if (!canManageRoles) return;
    setError(null);
    setFeedback(null);
    setCreatingStaff(true);
    try {
      await createStaffAdmin({
        name: staffName.trim(),
        email: staffEmail.trim(),
        password: staffPassword,
        role: staffRole,
      });
      setStaffName('');
      setStaffEmail('');
      setStaffPassword('');
      setFeedback('Added new administrator account.');
      await loadSecurity();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create administrator.');
    } finally {
      setCreatingStaff(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-bold tracking-tight text-[#0F172A]">
          Security & Audit Logs
        </h2>
        <p className="mt-1 text-sm text-[#64748B]">
          Admin activity trails, authentication history, suspicious access alerts, and RBAC controls.
        </p>
      </div>

      {feedback && (
        <div
          role="status"
          className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-800"
        >
          {feedback}
        </div>
      )}

      {error && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
          {error}
        </div>
      )}

      {/* Sub-navigation */}
      <div
        role="tablist"
        aria-label="Security views"
        className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-slate-200 bg-white p-1"
      >
        {(
          [
            { id: 'audit', label: 'Activity Logs' },
            { id: 'logins', label: 'Login History' },
            { id: 'suspicious', label: 'Suspicious Activity' },
            { id: 'suspensions', label: 'Suspension History' },
            { id: 'roles', label: 'Roles & Permissions' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={subTab === tab.id}
            onClick={() => setSubTab(tab.id)}
            className={`min-h-[38px] rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              subTab === tab.id
                ? 'bg-[#0F172A] text-white'
                : 'text-[#64748B] hover:text-[#0F172A]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {loading && !data ? (
        <div className="h-64 rounded-xl border border-slate-200 bg-white animate-pulse" />
      ) : data ? (
        <>
          {subTab === 'audit' && (
            <AuditTable logs={data.auditLogs} emptyLabel="No audit activity recorded yet." />
          )}
          {subTab === 'logins' && (
            <AuditTable logs={data.loginHistory} emptyLabel="No login events logged yet." />
          )}
          {subTab === 'suspicious' && (
            <div className="space-y-4">
              <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
                <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  Repeated failed administrator logins, unauthorized non-admin access attempts on{' '}
                  <code className="font-mono">/api/admin/*</code>, and blocked privilege escalations
                  are automatically flagged here.
                </span>
              </div>
              <AuditTable
                logs={data.suspiciousActivity}
                emptyLabel="No suspicious activity flagged."
              />
            </div>
          )}
          {subTab === 'suspensions' && (
            <AuditTable
              logs={data.suspensionHistory}
              emptyLabel="No account suspension or reactivation actions recorded."
            />
          )}
          {subTab === 'roles' && (
            <div className="space-y-6">
              {/* Staff Accounts */}
              <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
                <div className="border-b border-slate-200 px-5 py-4">
                  <h3 className="font-display text-sm font-semibold text-[#0F172A]">
                    Administrator Accounts ({data.staffAccounts.length})
                  </h3>
                  <p className="text-xs text-[#64748B]">
                    Server-enforced roles governing access to tocket Admin endpoints.
                  </p>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                        <th className="py-3 px-4">Administrator</th>
                        <th className="py-3 px-4">Role</th>
                        <th className="py-3 px-4">Status</th>
                        <th className="py-3 px-4">Last Active</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-xs">
                      {data.staffAccounts.map((staff) => (
                        <tr key={staff.id}>
                          <td className="py-3 px-4">
                            <p className="font-medium text-[#0F172A]">{staff.name}</p>
                            <p className="text-[11px] text-[#64748B]">{staff.email}</p>
                          </td>
                          <td className="py-3 px-4">
                            {canManageRoles && staff.id !== currentAdminId ? (
                              <select
                                aria-label={`Role for ${staff.email}`}
                                value={staff.role}
                                onChange={(e) =>
                                  void handleStaffRoleChange(staff.id, e.target.value as AdminRole)
                                }
                                className="min-h-[34px] rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-[#0F172A]"
                              >
                                <option value="super_admin">Super Admin</option>
                                <option value="admin">Operations Admin</option>
                                <option value="support">Support Specialist</option>
                                <option value="auditor">Auditor</option>
                              </select>
                            ) : (
                              <span className="font-medium capitalize text-[#0F172A]">
                                {staff.role.replace('_', ' ')}
                                {staff.id === currentAdminId ? ' (You)' : ''}
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-4 capitalize text-emerald-700">{staff.status}</td>
                          <td className="py-3 px-4 tabular-nums text-[#64748B]">
                            {formatDateTimeShort(staff.last_active_at)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Add Staff Admin */}
              {canManageRoles && (
                <form
                  onSubmit={handleCreateStaff}
                  className="rounded-xl border border-slate-200 bg-white p-5 space-y-4"
                >
                  <div className="flex items-center gap-2">
                    <UserPlus className="h-4 w-4 text-[#0F172A]" aria-hidden="true" />
                    <h3 className="font-display text-sm font-semibold text-[#0F172A]">
                      Add Staff Administrator
                    </h3>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    <input
                      type="text"
                      required
                      value={staffName}
                      onChange={(e) => setStaffName(e.target.value)}
                      placeholder="Full name"
                      aria-label="Staff full name"
                      className="min-h-[42px] rounded-lg border border-slate-300 px-3 py-2 text-xs text-[#0F172A]"
                    />
                    <input
                      type="email"
                      required
                      value={staffEmail}
                      onChange={(e) => setStaffEmail(e.target.value)}
                      placeholder="staff@tocket.example"
                      aria-label="Staff email"
                      className="min-h-[42px] rounded-lg border border-slate-300 px-3 py-2 text-xs text-[#0F172A]"
                    />
                    <input
                      type="password"
                      required
                      minLength={8}
                      value={staffPassword}
                      onChange={(e) => setStaffPassword(e.target.value)}
                      placeholder="Password (min 8 chars)"
                      aria-label="Staff password"
                      className="min-h-[42px] rounded-lg border border-slate-300 px-3 py-2 text-xs text-[#0F172A]"
                    />
                    <div className="flex gap-2">
                      <select
                        value={staffRole}
                        onChange={(e) => setStaffRole(e.target.value as AdminRole)}
                        aria-label="Staff role"
                        className="flex-1 min-h-[42px] rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-[#0F172A]"
                      >
                        <option value="support">Support</option>
                        <option value="admin">Admin</option>
                        <option value="auditor">Auditor</option>
                        <option value="super_admin">Super Admin</option>
                      </select>
                      <button
                        type="submit"
                        disabled={creatingStaff}
                        className="min-h-[42px] rounded-lg bg-[#0F172A] hover:bg-slate-800 disabled:opacity-50 px-4 py-2 text-xs font-semibold text-white whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        {creatingStaff ? 'Adding...' : 'Add'}
                      </button>
                    </div>
                  </div>
                </form>
              )}

              {/* Permission Matrix */}
              <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
                <div className="border-b border-slate-200 px-5 py-4">
                  <h3 className="font-display text-sm font-semibold text-[#0F172A]">
                    Role Permission Matrix
                  </h3>
                  <p className="text-xs text-[#64748B]">
                    {canManageRoles
                      ? 'Toggle capabilities for non-Super-Admin roles. Changes apply immediately on the backend.'
                      : 'Read-only view. Super Admin permission is required to edit roles.'}
                  </p>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                        <th className="py-3 px-4">Permission</th>
                        {data.roles.map((r) => (
                          <th key={r.role} className="py-3 px-4 text-center whitespace-nowrap">
                            {r.label}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {data.allPermissions.map((perm) => (
                        <tr key={perm} className="hover:bg-slate-50/50">
                          <td className="py-2.5 px-4 font-mono text-[11px] text-[#0F172A]">
                            {perm}
                          </td>
                          {data.roles.map((r) => {
                            const hasPerm = r.permissions.includes(perm);
                            const editable = canManageRoles && r.role !== 'super_admin';
                            return (
                              <td key={r.role} className="py-2.5 px-4 text-center">
                                <input
                                  type="checkbox"
                                  checked={hasPerm}
                                  disabled={!editable}
                                  aria-label={`${r.label} ${perm}`}
                                  onChange={() =>
                                    void handleTogglePermission(r.role, perm, r.permissions)
                                  }
                                  className="h-4 w-4 rounded border-slate-300 text-[#2563EB] disabled:opacity-60 cursor-pointer disabled:cursor-not-allowed"
                                />
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </>
      ) : null}
    </div>
  );
}
