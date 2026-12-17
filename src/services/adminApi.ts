/**
 * ENTRY ADMIN API CLIENT
 * ----------------------
 * Strictly holds administrator Bearer session tokens in module JS memory.
 * Never persists admin credentials or tokens to localStorage or sessionStorage.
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

// Memory-only admin token store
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

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export function formatDateShort(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  } catch {
    return iso;
  }
}

export function formatDateTimeShort(iso: string): string {
  try {
    return new Date(iso).toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

async function adminFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (adminBearerTokenMemory) {
    headers.set('Authorization', `Bearer ${adminBearerTokenMemory}`);
  }
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(`/api/admin${path}`, {
    ...init,
    headers,
  });

  const data = await res.json().catch(() => ({}));
  if (res.status === 401) {
    if (path !== '/auth/login' && path !== '/auth/bootstrap') {
      adminBearerTokenMemory = null;
      unauthorizedHandler?.();
    }
    throw new Error(data?.error || 'Administrator session expired.');
  }

  if (!res.ok) {
    throw new Error(data?.error || `Request failed (${res.status}).`);
  }

  return data as T;
}

export async function getAdminAuthStatus(): Promise<AdminAuthStatus> {
  return adminFetch<AdminAuthStatus>('/auth/status');
}

export async function bootstrapAdminAccount(payload: {
  name: string;
  email: string;
  password: string;
}): Promise<{ token: string; admin: AdminUser; permissions: string[] }> {
  const res = await adminFetch<{ token: string; admin: AdminUser; permissions: string[] }>(
    '/auth/bootstrap',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    }
  );
  adminBearerTokenMemory = res.token;
  return res;
}

export async function loginAdminAccount(payload: {
  email: string;
  password: string;
}): Promise<{ token: string; admin: AdminUser; permissions: string[] }> {
  const res = await adminFetch<{ token: string; admin: AdminUser; permissions: string[] }>(
    '/auth/login',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    }
  );
  adminBearerTokenMemory = res.token;
  return res;
}

export async function logoutAdminAccount(): Promise<void> {
  try {
    if (adminBearerTokenMemory) {
      await adminFetch('/auth/logout', { method: 'POST' });
    }
  } finally {
    adminBearerTokenMemory = null;
  }
}

export async function fetchAdminOverview(): Promise<AdminOverviewData> {
  return adminFetch<AdminOverviewData>('/overview');
}

export async function fetchAdminUsers(params: {
  search?: string;
  status?: string;
}): Promise<{ users: AdminManagedUser[] }> {
  const query = new URLSearchParams();
  if (params.search) query.set('search', params.search);
  if (params.status) query.set('status', params.status);
  const qs = query.toString();
  return adminFetch<{ users: AdminManagedUser[] }>(`/users${qs ? `?${qs}` : ''}`);
}

export async function fetchAdminUserDetail(userId: string): Promise<AdminUserDetail> {
  return adminFetch<AdminUserDetail>(`/users/${encodeURIComponent(userId)}`);
}

export async function updateAdminUserStatus(
  userId: string,
  status: 'active' | 'suspended',
  reason?: string
): Promise<{ ok: boolean; status: string }> {
  return adminFetch<{ ok: boolean; status: string }>(
    `/users/${encodeURIComponent(userId)}/status`,
    {
      method: 'PATCH',
      body: JSON.stringify({ status, reason }),
    }
  );
}

export async function deleteAdminUser(
  userId: string,
  confirmText: string
): Promise<{ ok: boolean }> {
  return adminFetch<{ ok: boolean }>(`/users/${encodeURIComponent(userId)}`, {
    method: 'DELETE',
    body: JSON.stringify({ confirmText }),
  });
}

export async function fetchAdminTickets(params: {
  search?: string;
  uploadStatus?: string;
  format?: string;
}): Promise<{ tickets: AdminTicketRecord[] }> {
  const query = new URLSearchParams();
  if (params.search) query.set('search', params.search);
  if (params.uploadStatus) query.set('uploadStatus', params.uploadStatus);
  if (params.format) query.set('format', params.format);
  const qs = query.toString();
  return adminFetch<{ tickets: AdminTicketRecord[] }>(`/tickets${qs ? `?${qs}` : ''}`);
}

export async function fetchAdminTicketDetail(
  ticketId: string
): Promise<{ ticket: AdminTicketRecord; privacyNotice: string }> {
  return adminFetch<{ ticket: AdminTicketRecord; privacyNotice: string }>(
    `/tickets/${encodeURIComponent(ticketId)}`
  );
}

export async function fetchAdminStorage(): Promise<AdminStorageData> {
  return adminFetch<AdminStorageData>('/storage');
}

export async function fetchAdminAnalytics(days: 7 | 30 | 90): Promise<AdminAnalyticsData> {
  return adminFetch<AdminAnalyticsData>(`/analytics?days=${days}`);
}

export async function fetchAdminSupportRequests(params: {
  status?: string;
  search?: string;
}): Promise<{
  requests: AdminSupportRequest[];
  counts: { total: number; unresolved: number; resolved: number };
}> {
  const query = new URLSearchParams();
  if (params.status) query.set('status', params.status);
  if (params.search) query.set('search', params.search);
  const qs = query.toString();
  return adminFetch(`/support${qs ? `?${qs}` : ''}`);
}

export async function fetchAdminSupportDetail(
  requestId: string
): Promise<{ request: AdminSupportRequest; notes: AdminSupportNote[] }> {
  return adminFetch(`/support/${encodeURIComponent(requestId)}`);
}

export async function updateAdminSupportStatus(
  requestId: string,
  status: AdminSupportRequest['status']
): Promise<{ ok: boolean; status: string }> {
  return adminFetch(`/support/${encodeURIComponent(requestId)}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });
}

export async function addAdminSupportNote(
  requestId: string,
  note: string
): Promise<{ note: AdminSupportNote }> {
  return adminFetch(`/support/${encodeURIComponent(requestId)}/notes`, {
    method: 'POST',
    body: JSON.stringify({ note }),
  });
}

export async function fetchAdminSecurity(category = 'all'): Promise<AdminSecurityData> {
  return adminFetch<AdminSecurityData>(`/security?category=${encodeURIComponent(category)}`);
}

export async function createStaffAdmin(payload: {
  name: string;
  email: string;
  password: string;
  role: AdminRole;
}): Promise<{ staff: StaffAdminItem }> {
  return adminFetch('/roles/staff', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateStaffAdminRole(
  staffId: string,
  role: AdminRole
): Promise<{ ok: boolean; role: AdminRole }> {
  return adminFetch(`/roles/staff/${encodeURIComponent(staffId)}`, {
    method: 'PATCH',
    body: JSON.stringify({ role }),
  });
}

export async function updateRolePermissions(
  role: AdminRole,
  permissions: string[]
): Promise<{ ok: boolean; permissions: string[] }> {
  return adminFetch(`/roles/permissions/${encodeURIComponent(role)}`, {
    method: 'PATCH',
    body: JSON.stringify({ permissions }),
  });
}
