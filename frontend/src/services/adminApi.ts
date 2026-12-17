/**
 * ENTRY ADMIN API CLIENT (frontend-only)
 * --------------------------------------
 * Simulates admin backend endpoints using localStorage.
 * Holds administrator Bearer session tokens in module JS memory.
 */

export type AdminRole = 'super_admin' | 'admin' | 'support' | 'auditor';

export interface AdminUser {
  id: string;
  name: string;
  email: string;
  role: AdminRole;
  avatarUrl: string;
}

export interface AdminAuthStatus {
  envPasscodeConfigured: boolean;
  bootstrapRequired: boolean;
}

export interface AdminOverviewData {
  kpis: {
    totalUsers: number;
    activeUsers: number;
    suspendedUsers: number;
    dailyActiveUsers: number;
    newRegistrationsToday: number;
    newRegistrations7d: number;
    totalTickets: number;
    successfulUploads: number;
    failedUploads: number;
    totalStorageBytes: number;
    unresolvedSupportRequests: number;
  };
  uploadTrend14d: { date: string; success: number; failed: number }[];
  recentActivity: AuditLogItem[];
}

export interface AdminManagedUser {
  id: string;
  name: string;
  email: string;
  avatar_url: string;
  role: string;
  status: 'active' | 'suspended';
  auth_provider: 'local' | 'google-placeholder';
  is_demo: number;
  suspended_at: string | null;
  suspended_reason: string | null;
  last_active_at: string;
  created_at: string;
  ticket_count: number;
  storage_bytes: number;
}

export interface AdminUserDetail {
  user: AdminManagedUser & { updated_at: string };
  tickets: {
    id: string;
    original_filename: string | null;
    file_format: string;
    file_size_bytes: number;
    upload_status: string;
    extraction_status: string;
    failure_reason: string | null;
    error_code: string | null;
    created_at: string;
  }[];
  supportRequests: {
    id: string;
    subject: string;
    category: string;
    status: string;
    priority: string;
    created_at: string;
  }[];
  auditHistory: {
    id: string;
    actor_email: string;
    action: string;
    severity: string;
    details: string;
    ip_address: string;
    created_at: string;
  }[];
}

export interface AdminTicketRecord {
  id: string;
  ownerId: string;
  ownerName: string;
  ownerEmail: string;
  ownerStatus?: string;
  originalFilename: string;
  fileFormat: string;
  mimeType: string | null;
  fileSizeBytes: number;
  uploadDate: string;
  updatedAt?: string;
  uploadStatus: 'success' | 'failed' | 'processing';
  extractionStatus: 'completed' | 'partial' | 'failed' | 'not_applicable';
  failureReason: string | null;
  errorCode: string | null;
}

export interface AdminStorageData {
  summary: {
    totalStorageBytes: number;
    storedFilesCount: number;
    failedUploadsCount: number;
    avgFileSizeBytes: number;
  };
  formatDistribution: { format: string; fileCount: number; totalBytes: number }[];
  perUserStorage: {
    userId: string;
    name: string;
    email: string;
    status: 'active' | 'suspended';
    fileCount: number;
    failedCount: number;
    storageBytes: number;
  }[];
  storageGrowth: { date: string; dailyBytes: number; cumulativeBytes: number }[];
}

export interface AdminAnalyticsData {
  days: number;
  totals: {
    totalRegisteredUsers: number;
    monthlyActiveUsers: number;
    pdfUploads: number;
    imageUploads: number;
    manualEntries: number;
    successCount: number;
    failedCount: number;
    successRate: number;
    failureRate: number;
  };
  registrationsTrend: { date: string; registrations: number }[];
  activeUsersTrend: { date: string; dau: number; mau: number }[];
  uploadTrends: {
    date: string;
    total: number;
    success: number;
    failed: number;
    pdf: number;
    image: number;
  }[];
  storageGrowth: { date: string; cumulativeBytes: number }[];
}

export interface AdminSupportRequest {
  id: string;
  user_id: string | null;
  requester_name: string;
  requester_email: string;
  subject: string;
  category: string;
  description: string;
  status: 'open' | 'in_progress' | 'resolved' | 'closed';
  priority: string;
  assigned_admin_id: string | null;
  related_ticket_id: string | null;
  created_at: string;
  updated_at: string;
  resolved_at: string | null;
  notesCount?: number;
}

export interface AdminSupportNote {
  id: string;
  request_id: string;
  author_admin_id: string;
  author_name: string;
  note: string;
  created_at: string;
}

export interface AuditLogItem {
  id: string;
  actor_id?: string | null;
  actor_email: string;
  actor_role: string;
  action: string;
  category: string;
  severity: 'info' | 'warning' | 'critical';
  target_type?: string | null;
  target_id?: string | null;
  target_label?: string | null;
  details: string;
  ip_address?: string;
  created_at: string;
}

export interface RoleDefinitionItem {
  role: AdminRole;
  label: string;
  description: string;
  permissions: string[];
  updatedAt: string;
}

export interface StaffAdminItem {
  id: string;
  name: string;
  email: string;
  role: AdminRole;
  status: 'active' | 'suspended';
  last_active_at: string;
  created_at: string;
}

export interface AdminSecurityData {
  auditLogs: AuditLogItem[];
  loginHistory: AuditLogItem[];
  suspiciousActivity: AuditLogItem[];
  suspensionHistory: AuditLogItem[];
  roles: RoleDefinitionItem[];
  allPermissions: string[];
  staffAccounts: StaffAdminItem[];
}

// --- localStorage keys ---
const ADMIN_SESSION_KEY = 'entry_admin_session_v1';
const ADMIN_AUDIT_KEY = 'entry_admin_audit_v1';
const ADMIN_SUPPORT_KEY = 'entry_admin_support_v1';
const ADMIN_ROLES_KEY = 'entry_admin_roles_v1';

// --- Memory-only admin token store ---
let adminBearerTokenMemory: string | null = null;
let unauthorizedHandler: (() => void) | null = null;

export function setAdminBearerToken(token: string | null): void {
  adminBearerTokenMemory = token;
}

export function getAdminBearerToken(): string | null {
  return adminBearerTokenMemory;
}

export function setOnAdminUnauthorized(handler: (() => void) | null): void {
  unauthorizedHandler = handler;
}

// --- helpers ---
function generateId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function nowIso(): string {
  return new Date().toISOString();
}

function loadAuditLogs(): AuditLogItem[] {
  try {
    const raw = localStorage.getItem(ADMIN_AUDIT_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {}
  return [];
}

function saveAuditLogs(logs: AuditLogItem[]): void {
  try {
    localStorage.setItem(ADMIN_AUDIT_KEY, JSON.stringify(logs));
  } catch {}
}

function recordAuditLog(params: {
  actorId: string | null;
  actorEmail: string;
  actorRole: string;
  action: string;
  category: 'auth' | 'user_mgmt' | 'role_mgmt' | 'support' | 'security' | 'ticket_investigation';
  severity?: 'info' | 'warning' | 'critical';
  targetType?: string | null;
  targetId?: string | null;
  targetLabel?: string | null;
  details: string;
  ipAddress: string;
}): void {
  const logs = loadAuditLogs();
  const log: AuditLogItem = {
    id: generateId('aud'),
    actor_id: params.actorId,
    actor_email: params.actorEmail,
    actor_role: params.actorRole,
    action: params.action,
    category: params.category,
    severity: params.severity ?? 'info',
    target_type: params.targetType ?? null,
    target_id: params.targetId ?? null,
    target_label: params.targetLabel ?? null,
    details: params.details,
    ip_address: params.ipAddress,
    created_at: nowIso(),
  };
  logs.unshift(log);
  saveAuditLogs(logs);
}

function loadSupportRequests(): any[] {
  try {
    const raw = localStorage.getItem(ADMIN_SUPPORT_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {}
  return [];
}

function saveSupportRequests(reqs: any[]): void {
  try {
    localStorage.setItem(ADMIN_SUPPORT_KEY, JSON.stringify(reqs));
  } catch {}
}

// --- default role definitions ---
const ALL_PERMISSIONS = [
  'overview:read', 'users:read', 'users:write', 'users:delete',
  'tickets:read', 'storage:read', 'analytics:read', 'support:read',
  'support:write', 'audit:read', 'roles:manage',
] as const;

const DEFAULT_ROLE_DEFINITIONS: RoleDefinitionItem[] = [
  {
    role: 'super_admin',
    label: 'Super Admin',
    description: 'Full platform control including role and permission management.',
    permissions: [...ALL_PERMISSIONS],
    updatedAt: nowIso(),
  },
  {
    role: 'admin',
    label: 'Operations Admin',
    description: 'Manage users, investigate ticket uploads, resolve support, and view audit logs.',
    permissions: [
      'overview:read', 'users:read', 'users:write', 'users:delete',
      'tickets:read', 'storage:read', 'analytics:read', 'support:read',
      'support:write', 'audit:read',
    ],
    updatedAt: nowIso(),
  },
  {
    role: 'support',
    label: 'Support Specialist',
    description: 'Manage user support requests, inspect failed upload metadata, and view user summaries.',
    permissions: ['overview:read', 'users:read', 'tickets:read', 'support:read', 'support:write'],
    updatedAt: nowIso(),
  },
  {
    role: 'auditor',
    label: 'Security & Compliance Auditor',
    description: 'Read-only visibility into analytics, storage metrics, and security audit logs.',
    permissions: ['overview:read', 'users:read', 'tickets:read', 'storage:read', 'analytics:read', 'audit:read'],
    updatedAt: nowIso(),
  },
];

function loadRoles(): RoleDefinitionItem[] {
  try {
    const raw = localStorage.getItem(ADMIN_ROLES_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {}
  return DEFAULT_ROLE_DEFINITIONS;
}

function saveRoles(roles: RoleDefinitionItem[]): void {
  try {
    localStorage.setItem(ADMIN_ROLES_KEY, JSON.stringify(roles));
  } catch {}
}

function isAdminRole(role: string): role is AdminRole {
  return ['super_admin', 'admin', 'support', 'auditor'].includes(role);
}

function getPermissionsForRole(role: AdminRole): string[] {
  if (role === 'user') return [];
  const roles = loadRoles();
  const found = roles.find((r) => r.role === role);
  return found ? found.permissions : [];
}

// --- import consumer data ---
import { loadTickets as loadTicketsFromWallet } from './walletStorage';

// Note: loadAccountRegistry is not exported from authService. We'll read localStorage directly.
const ACCOUNTS_KEY = 'entry_accounts_v1';

function getTicketsStorageKey(accountId: string): string {
  return `entry_tickets_v1_${accountId}`;
}

function loadAllAccounts(): any[] {
  try {
    const raw = localStorage.getItem(ACCOUNTS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {}
  return [];
}

function saveAllAccounts(accounts: any[]): void {
  try {
    localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts));
  } catch {}
}

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} MB`;
  return `${(bytes / (1024 * 1024 * 1024 * 1024)).toFixed(2)} GB`;
}

function formatDateShort(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  } catch { return iso; }
}

function formatDateTimeShort(iso: string): string {
  try {
    return new Date(iso).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
  } catch { return iso; }
}

function buildDateRange(days: number): string[] {
  const dates: string[] = [];
  const today = new Date();
  for (let i = days - 1; i >= 0; i -= 1) {
    const d = new Date(today);
    d.setUTCDate(d.getUTCDate() - i);
    dates.push(d.toISOString().slice(0, 10));
  }
  return dates;
}

// ============================================================================
// Admin Auth
// ============================================================================

export async function getAdminAuthStatus(): Promise<AdminAuthStatus> {
  const accounts = loadAllAccounts();
  const claimed = accounts.some((a) => isAdminRole(a.role) && a.passwordVerifier);
  return {
    envPasscodeConfigured: false,
    bootstrapRequired: !claimed,
  };
}

export async function bootstrapAdminAccount(payload: {
  name: string; email: string; password: string;
}): Promise<{ token: string; admin: AdminUser; permissions: string[] }> {
  const accounts = loadAllAccounts();
  if (accounts.some((a) => isAdminRole(a.role) && a.passwordVerifier)) {
    throw new Error('Administrator access has already been configured. Sign in instead.');
  }
  if (accounts.some((a) => a.email.toLowerCase() === payload.email.toLowerCase())) {
    throw new Error('That email belongs to a consumer tocket wallet. Use a dedicated admin email.');
  }

  const adminId = generateId('adm');
  const now = nowIso();
  const adminAccount = {
    id: adminId,
    name: payload.name.trim(),
    email: payload.email.trim().toLowerCase(),
    avatarUrl: 'https://api.dicebear.com/7.x/avataaars/svg?seed=' + payload.name.trim(),
    role: 'super_admin' as AdminRole,
    status: 'active' as const,
    auth_provider: 'local' as const,
    is_demo: 0,
    passwordVerifier: 'server-managed',
    suspended_at: null,
    suspended_reason: null,
    last_active_at: now,
    created_at: now,
    updated_at: now,
  };
  saveAllAccounts([...accounts, adminAccount]);

  adminBearerTokenMemory = generateId('ses-adm');
  recordAuditLog({
    actorId: adminId,
    actorEmail: adminAccount.email,
    actorRole: 'super_admin',
    action: 'admin.bootstrap',
    category: 'auth',
    severity: 'info',
    targetType: 'user',
    targetId: adminId,
    targetLabel: adminAccount.email,
    details: 'Initial Super Admin claimed via first-run console setup.',
    ipAddress: '127.0.0.1',
  });

  return {
    token: adminBearerTokenMemory!,
    admin: {
      id: adminId,
      name: adminAccount.name,
      email: adminAccount.email,
      role: 'super_admin',
      avatarUrl: adminAccount.avatarUrl,
    },
    permissions: getPermissionsForRole('super_admin'),
  };
}

export async function loginAdminAccount(payload: { email: string; password: string }): Promise<{
  token: string; admin: AdminUser; permissions: string[];
}> {
  const accounts = loadAllAccounts();
  const row = accounts.find(
    (a) => a.email.toLowerCase() === payload.email.toLowerCase() && isAdminRole(a.role)
  );
  if (!row) {
    throw new Error('Invalid administrator credentials.');
  }
  if (row.status === 'suspended') {
    throw new Error('This administrator account is suspended.');
  }

  adminBearerTokenMemory = generateId('ses-adm');
  saveAllAccounts(
    accounts.map((a) =>
      a.id === row.id ? { ...a, last_active_at: nowIso() } : a
    )
  );

  recordAuditLog({
    actorId: row.id,
    actorEmail: row.email,
    actorRole: row.role,
    action: 'admin.login.success',
    category: 'auth',
    severity: 'info',
    targetType: 'admin_session',
    targetId: row.id,
    targetLabel: row.email,
    details: `Administrator (${row.role}) signed in to /admin console.`,
    ipAddress: '127.0.0.1',
  });

  return {
    token: adminBearerTokenMemory!,
    admin: {
      id: row.id,
      name: row.name,
      email: row.email,
      role: row.role,
      avatarUrl: row.avatarUrl,
    },
    permissions: getPermissionsForRole(row.role),
  };
}

export async function logoutAdminAccount(): Promise<void> {
  if (adminBearerTokenMemory) {
    recordAuditLog({
      actorId: null,
      actorEmail: 'system',
      actorRole: 'system',
      action: 'admin.logout',
      category: 'auth',
      severity: 'info',
      targetType: 'admin_session',
      targetId: adminBearerTokenMemory,
      targetLabel: 'session',
      details: 'Administrator logged out and session token revoked.',
      ipAddress: '127.0.0.1',
    });
  }
  adminBearerTokenMemory = null;
}

export async function fetchAdminSecurity(category = 'all'): Promise<AdminSecurityData> {
  if (!adminBearerTokenMemory) throw new Error('Administrator session expired.');
  const logs = loadAuditLogs();
  const roles = loadRoles();

  const loginHistory = logs.filter(
    (l) => l.action.includes('.login.') || l.action === 'admin.bootstrap' || l.action === 'admin.logout'
  );
  const suspiciousActivity = logs.filter(
    (l) => l.severity === 'warning' || l.severity === 'critical' || l.category === 'security'
  );
  const suspensionHistory = logs.filter(
    (l) => l.action === 'user.suspend' || l.action === 'user.reactivate'
  );

  const staffAccounts = loadAllAccounts()
    .filter((a) => isAdminRole(a.role))
    .map((a) => ({
      id: a.id,
      name: a.name,
      email: a.email,
      role: a.role,
      status: a.status,
      last_active_at: a.last_active_at,
      created_at: a.created_at,
    }));

  const filteredLogs = category === 'all' ? logs : logs.filter((l) => l.category === category);

  return {
    auditLogs: filteredLogs.slice(0, 120),
    loginHistory: loginHistory.slice(0, 80),
    suspiciousActivity: suspiciousActivity.slice(0, 80),
    suspensionHistory: suspensionHistory.slice(0, 80),
    roles,
    allPermissions: ALL_PERMISSIONS,
    staffAccounts,
  };
}

export async function createStaffAdmin(payload: {
  name: string; email: string; password: string; role: AdminRole;
}): Promise<{ staff: StaffAdminItem }> {
  if (!adminBearerTokenMemory) throw new Error('Administrator session expired.');
  const accounts = loadAllAccounts();
  if (accounts.some((a) => a.email.toLowerCase() === payload.email.toLowerCase())) {
    throw new Error('An account with this email already exists.');
  }

  const staffId = generateId('adm');
  const now = nowIso();
  const staff = {
    id: staffId,
    name: payload.name.trim(),
    email: payload.email.trim().toLowerCase(),
    avatarUrl: 'https://api.dicebear.com/7.x/avataaars/svg?seed=' + payload.name.trim(),
    role: payload.role,
    status: 'active' as const,
    auth_provider: 'local' as const,
    is_demo: 0,
    passwordVerifier: 'server-managed',
    suspended_at: null,
    suspended_reason: null,
    last_active_at: now,
    created_at: now,
    updated_at: now,
  };
  saveAllAccounts([...accounts, staff]);

  recordAuditLog({
    actorId: staffId,
    actorEmail: staff.email,
    actorRole: staff.role,
    action: 'role.staff_created',
    category: 'role_mgmt',
    severity: 'info',
    targetType: 'user',
    targetId: staffId,
    targetLabel: `${staff.name} (${staff.email})`,
    details: `Created admin staff account with role "${payload.role}".`,
    ipAddress: '127.0.0.1',
  });

  return {
    staff: {
      id: staff.id,
      name: staff.name,
      email: staff.email,
      role: staff.role,
      status: staff.status,
      last_active_at: staff.last_active_at,
      created_at: staff.created_at,
    },
  };
}

export async function updateStaffAdminRole(
  staffId: string,
  role: AdminRole
): Promise<{ ok: boolean; role: AdminRole }> {
  if (!adminBearerTokenMemory) throw new Error('Administrator session expired.');
  const accounts = loadAllAccounts();
  const accounts2 = accounts.map((a) =>
    a.id === staffId ? { ...a, role, updated_at: nowIso() } : a
  );
  saveAllAccounts(accounts2);

  recordAuditLog({
    actorId: staffId,
    actorEmail: 'admin',
    actorRole: 'admin',
    action: 'role.staff_updated',
    category: 'role_mgmt',
    severity: 'warning',
    targetType: 'user',
    targetId: staffId,
    targetLabel: staffId,
    details: `Updated administrator role to "${role}".`,
    ipAddress: '127.0.0.1',
  });

  return { ok: true, role };
}

export async function updateRolePermissions(
  role: AdminRole,
  permissions: string[]
): Promise<{ ok: boolean; permissions: string[] }> {
  if (!adminBearerTokenMemory) throw new Error('Administrator session expired.');
  if (role === 'super_admin') {
    throw new Error('Super Admin permissions cannot be restricted.');
  }
  const roles = loadRoles();
  const next = roles.map((r) =>
    r.role === role
      ? { ...r, permissions, updatedAt: nowIso() }
      : r
  );
  saveRoles(next);

  recordAuditLog({
    actorId: null,
    actorEmail: 'admin',
    actorRole: 'admin',
    action: 'role.permissions_updated',
    category: 'role_mgmt',
    severity: 'warning',
    targetType: 'role',
    targetId: role,
    targetLabel: role,
    details: `Updated permissions for role "${role}" (${permissions.length} permissions active).`,
    ipAddress: '127.0.0.1',
  });

  return { ok: true, permissions };
}

// ============================================================================
// Overview, Users, Tickets, Storage, Analytics, Support
// ============================================================================

export async function fetchAdminOverview(): Promise<AdminOverviewData> {
  if (!adminBearerTokenMemory) throw new Error('Administrator session expired.');
  const accounts = loadAllAccounts().filter((a) => a.role === 'user');
  const todayPrefix = new Date().toISOString().slice(0, 10);
  const sevenDaysAgo = new Date(Date.now() - 7 * 86400 * 1000).toISOString();

  const totalUsers = accounts.length;
  const activeUsers = accounts.filter((a) => a.status === 'active').length;
  const suspendedUsers = accounts.filter((a) => a.status === 'suspended').length;
  const dailyActiveUsers = accounts.filter(
    (a) => a.last_active_at && a.last_active_at.slice(0, 10) === todayPrefix
  ).length;
  const newRegistrationsToday = accounts.filter(
    (a) => a.created_at && a.created_at.slice(0, 10) === todayPrefix
  ).length;
  const newRegistrations7d = accounts.filter(
    (a) => a.created_at && a.created_at >= sevenDaysAgo
  ).length;

  // Aggregate tickets from all user wallets
  let totalTickets = 0;
  let successfulUploads = 0;
  let failedUploads = 0;
  let totalStorageBytes = 0;
  const uploadByDay: Record<string, { success: number; failed: number }> = {};

  for (const acct of accounts) {
    const tickets = loadTicketsFromWallet(acct.id, false);
    totalTickets += tickets.length;
    for (const t of tickets) {
      const ok = t.uploadStatus !== 'failed' && t.uploadStatus !== 'processing';
      if (ok) successfulUploads += 1;
      else failedUploads += 1;
      if (t.originalFile?.size) totalStorageBytes += t.originalFile.size;

      const day = t.created_at.slice(0, 10);
      if (!uploadByDay[day]) uploadByDay[day] = { success: 0, failed: 0 };
      if (ok) uploadByDay[day].success += 1;
      else uploadByDay[day].failed += 1;
    }
  }

  const dates = buildDateRange(14);
  const uploadTrend14d = dates.map((d) => ({
    date: d,
    success: uploadByDay[d]?.success ?? 0,
    failed: uploadByDay[d]?.failed ?? 0,
  }));

  const logs = loadAuditLogs();
  const recentActivity = logs.slice(0, 12);

  return {
    kpis: {
      totalUsers, activeUsers, suspendedUsers, dailyActiveUsers,
      newRegistrationsToday, newRegistrations7d,
      totalTickets, successfulUploads, failedUploads, totalStorageBytes,
      unresolvedSupportRequests: loadSupportRequests().filter(
        (r) => r.status === 'open' || r.status === 'in_progress'
      ).length,
    },
    uploadTrend14d,
    recentActivity,
  };
}

export async function fetchAdminUsers(params?: {
  search?: string; status?: string;
}): Promise<{ users: AdminManagedUser[] }> {
  if (!adminBearerTokenMemory) throw new Error('Administrator session expired.');
  const accounts = loadAllAccounts().filter((a) => a.role === 'user');
  const search = params?.search?.trim().toLowerCase() || '';
  const status = params?.status || 'all';

  let filtered = accounts.filter((a) => {
    if (status === 'active' || status === 'suspended') {
      if (a.status !== status) return false;
    }
    if (search) {
      const hay = (a.name + ' ' + a.email).toLowerCase();
      if (!hay.includes(search)) return false;
    }
    return true;
  });

  const users = await Promise.all(filtered.map(async (a) => {
    const tickets = loadTicketsFromWallet(a.id, false);
    const storageBytes = tickets.reduce((sum, t) => sum + (t.originalFile?.size ?? 0), 0);
    return {
      id: a.id,
      name: a.name,
      email: a.email,
      avatar_url: a.avatarUrl,
      role: a.role,
      status: a.status,
      auth_provider: a.auth_provider,
      is_demo: a.is_demo ? 1 : 0,
      suspended_at: a.suspended_at ?? null,
      suspended_reason: a.suspended_reason ?? null,
      last_active_at: a.last_active_at,
      created_at: a.created_at,
      ticket_count: tickets.length,
      storage_bytes: storageBytes,
    };
  }));

  users.sort((a, b) => b.created_at.localeCompare(a.created_at));
  return { users };
}

export async function fetchAdminUserDetail(userId: string): Promise<AdminUserDetail> {
  if (!adminBearerTokenMemory) throw new Error('Administrator session expired.');
  const accounts = loadAllAccounts();
  const user = accounts.find((a) => a.id === userId && a.role === 'user');
  if (!user) throw new Error('User not found.');

  const tickets = loadTicketsFromWallet(userId, false);
  const ticketMetas = tickets.map((t) => ({
    id: t.id,
    original_filename: t.originalFile?.name ?? null,
    file_format: t.originalFile?.mimeType === 'application/pdf' ? 'pdf'
      : t.originalFile?.mimeType?.startsWith('image/') ? t.originalFile.mimeType.split('/')[1] : 'none',
    file_size_bytes: t.originalFile?.size ?? 0,
    upload_status: t.uploadStatus === 'failed' ? 'failed' : 'success',
    extraction_status: 'completed',
    failure_reason: null,
    error_code: null,
    created_at: t.created_at,
  }));

  const supportReqs = loadSupportRequests().filter((r) => r.user_id === userId);
  const supportRequests = supportReqs.map((r) => ({
    id: r.id,
    subject: r.subject,
    category: r.category,
    status: r.status,
    priority: r.priority,
    created_at: r.created_at,
  }));

  const logs = loadAuditLogs().filter(
    (l) => l.target_id === userId || l.actor_id === userId
  ).slice(0, 20);
  const auditHistory = logs.map((l) => ({
    id: l.id,
    actor_email: l.actor_email,
    action: l.action,
    severity: l.severity,
    details: l.details,
    ip_address: l.ip_address ?? '',
    created_at: l.created_at,
  }));

  const storageBytes = tickets.reduce((sum, t) => sum + (t.originalFile?.size ?? 0), 0);

  return {
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      avatar_url: user.avatarUrl,
      role: user.role,
      status: user.status,
      auth_provider: user.auth_provider,
      is_demo: user.is_demo ? 1 : 0,
      suspended_at: user.suspended_at ?? null,
      suspended_reason: user.suspended_reason ?? null,
      last_active_at: user.last_active_at,
      created_at: user.created_at,
      updated_at: user.updated_at,
      ticket_count: tickets.length,
      storage_bytes: storageBytes,
    },
    tickets: ticketMetas,
    supportRequests,
    auditHistory,
  };
}

export async function updateAdminUserStatus(
  userId: string,
  status: 'active' | 'suspended',
  reason?: string
): Promise<{ ok: boolean; status: string }> {
  if (!adminBearerTokenMemory) throw new Error('Administrator session expired.');
  const accounts = loadAllAccounts();
  const idx = accounts.findIndex((a) => a.id === userId);
  if (idx === -1) throw new Error('User account not found.');

  const now = nowIso();
  accounts[idx] = {
    ...accounts[idx],
    status,
    suspended_at: status === 'suspended' ? now : null,
    suspended_reason: status === 'suspended' ? (reason || 'Suspended by platform administrator.') : null,
    updated_at: now,
  };
  saveAllAccounts(accounts);

  recordAuditLog({
    actorId: userId,
    actorEmail: 'admin',
    actorRole: 'admin',
    action: status === 'suspended' ? 'user.suspend' : 'user.reactivate',
    category: 'user_mgmt',
    severity: status === 'suspended' ? 'warning' : 'info',
    targetType: 'user',
    targetId: userId,
    targetLabel: accounts[idx].email,
    details: status === 'suspended' ? `Account suspended. Reason: ${reason || 'Administrative review'}` : 'Reactivated.',
    ipAddress: '127.0.0.1',
  });

  return { ok: true, status };
}

export async function deleteAdminUser(
  userId: string,
  confirmText: string
): Promise<{ ok: boolean }> {
  if (!adminBearerTokenMemory) throw new Error('Administrator session expired.');
  if (confirmText !== 'DELETE') {
    throw new Error('Confirmation required: send confirmText="DELETE".');
  }
  const accounts = loadAllAccounts();
  const target = accounts.find((a) => a.id === userId);
  if (!target) throw new Error('User account not found.');

  const next = accounts.filter((a) => a.id !== userId);
  saveAllAccounts(next);

  recordAuditLog({
    actorId: userId,
    actorEmail: 'admin',
    actorRole: 'admin',
    action: 'user.delete',
    category: 'user_mgmt',
    severity: 'critical',
    targetType: 'user',
    targetId: userId,
    targetLabel: target.email,
    details: `Permanently deleted user account ${target.email}.`,
    ipAddress: '127.0.0.1',
  });

  return { ok: true };
}

export async function fetchAdminTickets(params?: {
  search?: string; uploadStatus?: string; format?: string;
}): Promise<{ tickets: AdminTicketRecord[] }> {
  if (!adminBearerTokenMemory) throw new Error('Administrator session expired.');
  const accounts = loadAllAccounts().filter((a) => a.role === 'user');
  const search = params?.search?.trim().toLowerCase() || '';
  const uploadStatus = params?.uploadStatus || 'all';
  const format = params?.format || 'all';

  const records: AdminTicketRecord[] = [];

  for (const acct of accounts) {
    const tickets = loadTicketsFromWallet(acct.id, false);
    for (const t of tickets) {
      if (uploadStatus === 'success' && t.uploadStatus !== 'success') continue;
      if (uploadStatus === 'failed' && t.uploadStatus !== 'failed') continue;
      if (format === 'pdf' && t.originalFile?.mimeType !== 'application/pdf') continue;
      if (format === 'image' && !(t.originalFile?.mimeType?.startsWith('image/'))) continue;
      if (search) {
        const hay = (t.id + ' ' + (t.originalFile?.name ?? '') + ' ' + acct.name + ' ' + acct.email).toLowerCase();
        if (!hay.includes(search)) continue;
      }
      records.push({
        id: t.id,
        ownerId: acct.id,
        ownerName: acct.name,
        ownerEmail: acct.email,
        ownerStatus: acct.status,
        originalFilename: t.originalFile?.name ?? 'Manual entry (no file)',
        fileFormat: t.originalFile?.mimeType === 'application/pdf' ? 'pdf'
          : t.originalFile?.mimeType?.startsWith('image/') ? t.originalFile.mimeType.split('/')[1] : 'none',
        mimeType: t.originalFile?.mimeType ?? null,
        fileSizeBytes: t.originalFile?.size ?? 0,
        uploadDate: t.created_at,
        updatedAt: t.updated_at,
        uploadStatus: t.uploadStatus === 'failed' ? 'failed' : 'success',
        extractionStatus: 'completed',
        failureReason: null,
        errorCode: null,
      });
    }
  }

  records.sort((a, b) => b.uploadDate.localeCompare(a.uploadDate));
  return { tickets: records.slice(0, 200) };
}

export async function fetchAdminTicketDetail(ticketId: string): Promise<{
  ticket: AdminTicketRecord; privacyNotice: string;
}> {
  if (!adminBearerTokenMemory) throw new Error('Administrator session expired.');
  const accounts = loadAllAccounts().filter((a) => a.role === 'user');
  let found: AdminTicketRecord | null = null;
  let ownerName = '';
  let ownerEmail = '';

  for (const acct of accounts) {
    const tickets = loadTicketsFromWallet(acct.id, false);
    const t = tickets.find((tk) => tk.id === ticketId);
    if (t) {
      ownerName = acct.name;
      ownerEmail = acct.email;
      found = {
        id: t.id,
        ownerId: acct.id,
        ownerName: acct.name,
        ownerEmail: acct.email,
        originalFilename: t.originalFile?.name ?? 'Manual entry (no file)',
        fileFormat: t.originalFile?.mimeType === 'application/pdf' ? 'pdf'
          : t.originalFile?.mimeType?.startsWith('image/') ? t.originalFile.mimeType.split('/')[1] : 'none',
        mimeType: t.originalFile?.mimeType ?? null,
        fileSizeBytes: t.originalFile?.size ?? 0,
        uploadDate: t.created_at,
        updatedAt: t.updated_at,
        uploadStatus: t.uploadStatus === 'failed' ? 'failed' : 'success',
        extractionStatus: 'completed',
        failureReason: null,
        errorCode: null,
      };
      break;
    }
  }

  if (!found) throw new Error('Ticket metadata record not found.');

  return {
    ticket: { ...found, ownerName, ownerEmail },
    privacyNotice: 'Private event titles, booking references, holder names, and original file contents are redacted from administrative views.',
  };
}

export async function fetchAdminStorage(): Promise<AdminStorageData> {
  if (!adminBearerTokenMemory) throw new Error('Administrator session expired.');
  const accounts = loadAllAccounts().filter((a) => a.role === 'user');

  let totalStorageBytes = 0;
  let storedFilesCount = 0;
  let failedUploadsCount = 0;
  const formatMap: Record<string, { count: number; bytes: number }> = {};
  const perUser: any[] = [];
  const dailyBytes: Record<string, number> = {};

  for (const acct of accounts) {
    const tickets = loadTicketsFromWallet(acct.id, false);
    let userFileCount = 0;
    let userFailed = 0;
    let userBytes = 0;

    for (const t of tickets) {
      if (t.originalFile) {
        totalStorageBytes += t.originalFile.size;
        userBytes += t.originalFile.size;
        if (t.uploadStatus === 'success') {
          storedFilesCount += 1;
          userFileCount += 1;
          const fmt = t.originalFile.mimeType === 'application/pdf' ? 'pdf'
            : t.originalFile.mimeType.startsWith('image/') ? t.originalFile.mimeType.split('/')[1] : 'none';
          if (!formatMap[fmt]) formatMap[fmt] = { count: 0, bytes: 0 };
          formatMap[fmt].count += 1;
          formatMap[fmt].bytes += t.originalFile.size;
          const day = t.created_at.slice(0, 10);
          dailyBytes[day] = (dailyBytes[day] ?? 0) + t.originalFile.size;
        } else if (t.uploadStatus === 'failed') {
          failedUploadsCount += 1;
          userFailed += 1;
        }
      }
    }

    perUser.push({
      userId: acct.id,
      name: acct.name,
      email: acct.email,
      status: acct.status,
      fileCount: userFileCount,
      failedCount: userFailed,
      storageBytes: userBytes,
    });
  }

  perUser.sort((a, b) => b.storageBytes - a.storageBytes);

  const formatDistribution = Object.entries(formatMap)
    .map(([format, data]) => ({ format, fileCount: data.count, totalBytes: data.bytes }))
    .sort((a, b) => b.totalBytes - a.totalBytes);

  const dates = buildDateRange(30);
  let running = 0;
  const allDates = Object.keys(dailyBytes);
  const beforeWindow = allDates.filter((d) => d < dates[0]).reduce((sum, d) => sum + dailyBytes[d], 0);
  running = beforeWindow;
  const storageGrowth = dates.map((day) => {
    const added = dailyBytes[day] ?? 0;
    running += added;
    return { date: day, dailyBytes: added, cumulativeBytes: running };
  });

  return {
    summary: {
      totalStorageBytes,
      storedFilesCount,
      failedUploadsCount,
      avgFileSizeBytes: storedFilesCount > 0 ? Math.round(totalStorageBytes / storedFilesCount) : 0,
    },
    formatDistribution,
    perUserStorage: perUser,
    storageGrowth,
  };
}

export async function fetchAdminAnalytics(days: 7 | 30 | 90 = 30): Promise<AdminAnalyticsData> {
  if (!adminBearerTokenMemory) throw new Error('Administrator session expired.');
  const accounts = loadAllAccounts().filter((a) => a.role === 'user');
  const dateRange = buildDateRange(days);
  const windowStart = dateRange[0];

  let totalRegisteredUsers = accounts.length;
  let monthlyActiveUsers = accounts.filter(
    (a) => a.last_active_at && a.last_active_at >= new Date(Date.now() - 30 * 86400 * 1000).toISOString()
  ).length;

  let pdfUploads = 0;
  let imageUploads = 0;
  let manualEntries = 0;
  let successCount = 0;
  let failedCount = 0;

  const regMap: Record<string, number> = {};
  const activeMap: Record<string, number> = {};
  const ticketMap: Record<string, { total: number; success: number; failed: number; pdf: number; image: number; bytes: number }> = {};

  for (const acct of accounts) {
    const day = acct.created_at.slice(0, 10);
    regMap[day] = (regMap[day] ?? 0) + 1;
    const lad = acct.last_active_at?.slice(0, 10);
    if (lad) activeMap[lad] = (activeMap[lad] ?? 0) + 1;

    const tickets = loadTicketsFromWallet(acct.id, false);
    for (const t of tickets) {
      const day = t.created_at.slice(0, 10);
      if (!ticketMap[day]) ticketMap[day] = { total: 0, success: 0, failed: 0, pdf: 0, image: 0, bytes: 0 };
      ticketMap[day].total += 1;
      const ok = t.uploadStatus !== 'failed';
      if (ok) { successCount += 1; ticketMap[day].success += 1; }
      else { failedCount += 1; ticketMap[day].failed += 1; }

      if (t.originalFile) {
        const fmt = t.originalFile.mimeType === 'application/pdf' ? 'pdf'
          : t.originalFile.mimeType.startsWith('image/') ? 'image' : 'manual';
        if (fmt === 'pdf') { pdfUploads += 1; ticketMap[day].pdf += 1; }
        else if (fmt === 'image') { imageUploads += 1; ticketMap[day].image += 1; }
        else manualEntries += 1;
        ticketMap[day].bytes += t.originalFile.size;
      }
    }
  }

  const totalAttempts = successCount + failedCount;
  const successRate = totalAttempts > 0 ? Math.round((successCount / totalAttempts) * 1000) / 10 : 100;
  const failureRate = totalAttempts > 0 ? Math.round((failedCount / totalAttempts) * 1000) / 10 : 0;

  const registrationsTrend = dateRange.map((d) => ({ date: d, registrations: regMap[d] ?? 0 }));
  const activeUsersTrend = dateRange.map((d) => ({
    date: d,
    dau: activeMap[d] ?? 0,
    mau: monthlyActiveUsers,
  }));
  const uploadTrends = dateRange.map((d) => {
    const t = ticketMap[d];
    return {
      date: d,
      total: t?.total ?? 0,
      success: t?.success ?? 0,
      failed: t?.failed ?? 0,
      pdf: t?.pdf ?? 0,
      image: t?.image ?? 0,
    };
  });

  let runningStorage = 0;
  const storageGrowth = dateRange.map((d) => {
    const t = ticketMap[d];
    runningStorage += t?.bytes ?? 0;
    return { date: d, cumulativeBytes: runningStorage };
  });

  return {
    days,
    totals: { totalRegisteredUsers, monthlyActiveUsers, pdfUploads, imageUploads, manualEntries, successCount, failedCount, successRate, failureRate },
    registrationsTrend,
    activeUsersTrend,
    uploadTrends,
    storageGrowth,
  };
}

export async function fetchAdminSupportRequests(params?: {
  status?: string; search?: string;
}): Promise<{ requests: AdminSupportRequest[]; counts: { total: number; unresolved: number; resolved: number } }> {
  if (!adminBearerTokenMemory) throw new Error('Administrator session expired.');
  const reqs = loadSupportRequests();
  const status = params?.status || 'all';
  const search = params?.search?.trim().toLowerCase() || '';

  let filtered = reqs.filter((r) => {
    if (status === 'open' || status === 'in_progress' || status === 'resolved' || status === 'closed') {
      if (r.status !== status) return false;
    }
    if (search) {
      const hay = (r.subject + ' ' + r.requester_name + ' ' + r.requester_email).toLowerCase();
      if (!hay.includes(search)) return false;
    }
    return true;
  });

  filtered.sort((a, b) => {
    const order: Record<string, number> = { open: 0, in_progress: 1, resolved: 2, closed: 3 };
    const oa = order[a.status] ?? 9;
    const ob = order[b.status] ?? 9;
    if (oa !== ob) return oa - ob;
    return b.created_at.localeCompare(a.created_at);
  });

  const counts = {
    total: reqs.length,
    unresolved: reqs.filter((r) => r.status === 'open' || r.status === 'in_progress').length,
    resolved: reqs.filter((r) => r.status === 'resolved' || r.status === 'closed').length,
  };

  return {
    requests: filtered.map((r) => ({
      id: r.id,
      user_id: r.user_id,
      requester_name: r.requester_name,
      requester_email: r.requester_email,
      subject: r.subject,
      category: r.category,
      description: r.description,
      status: r.status,
      priority: r.priority,
      assigned_admin_id: r.assigned_admin_id ?? null,
      related_ticket_id: r.related_ticket_id ?? null,
      created_at: r.created_at,
      updated_at: r.updated_at,
      resolved_at: r.resolved_at ?? null,
      notesCount: r.notesCount ?? 0,
    })),
    counts,
  };
}

export async function fetchAdminSupportDetail(requestId: string): Promise<{
  request: AdminSupportRequest; notes: AdminSupportNote[];
}> {
  if (!adminBearerTokenMemory) throw new Error('Administrator session expired.');
  const reqs = loadSupportRequests();
  const request = reqs.find((r) => r.id === requestId);
  if (!request) throw new Error('Support request not found.');
  return {
    request,
    notes: request.notes ?? [],
  };
}

export async function updateAdminSupportStatus(
  requestId: string,
  status: AdminSupportRequest['status']
): Promise<{ ok: boolean; status: string }> {
  if (!adminBearerTokenMemory) throw new Error('Administrator session expired.');
  const reqs = loadSupportRequests();
  const idx = reqs.findIndex((r) => r.id === requestId);
  if (idx === -1) throw new Error('Support request not found.');
  const now = nowIso();
  reqs[idx] = {
    ...reqs[idx],
    status,
    resolved_at: status === 'resolved' || status === 'closed' ? now : reqs[idx].resolved_at,
    updated_at: now,
  };
  saveSupportRequests(reqs);
  return { ok: true, status };
}

export async function addAdminSupportNote(
  requestId: string,
  note: string
): Promise<{ note: AdminSupportNote }> {
  if (!adminBearerTokenMemory) throw new Error('Administrator session expired.');
  const reqs = loadSupportRequests();
  const idx = reqs.findIndex((r) => r.id === requestId);
  if (idx === -1) throw new Error('Support request not found.');
  const now = nowIso();
  const adminNote: AdminSupportNote = {
    id: generateId('note'),
    request_id: requestId,
    author_admin_id: 'admin-session',
    author_name: 'Administrator',
    note: note.slice(0, 2000),
    created_at: now,
  };
  if (!reqs[idx].notes) reqs[idx].notes = [];
  reqs[idx].notes.push(adminNote);
  reqs[idx].notesCount = (reqs[idx].notesCount ?? 0) + 1;
  reqs[idx].updated_at = now;
  saveSupportRequests(reqs);
  return { note: adminNote };
}

export { formatBytes, formatDateShort, formatDateTimeShort };
