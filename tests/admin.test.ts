import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import type { DatabaseSync } from 'node:sqlite';
import { initDatabase } from '../server/db.ts';
import { createApp } from '../server.ts';

let db: DatabaseSync;
let server: Server;
let baseUrl: string;

before(async () => {
  delete process.env.ENTRY_ADMIN_PASSCODE;
  delete process.env.ENTRY_SKIP_SEED;
  db = initDatabase(':memory:');
  const { app } = createApp(db);
  await new Promise<void>((resolve) => {
    server = app.listen(0, '127.0.0.1', () => {
      const addr = server.address() as AddressInfo;
      baseUrl = `http://127.0.0.1:${addr.port}`;
      resolve();
    });
  });
});

after(async () => {
  await new Promise<void>((resolve, reject) => {
    server.close((err) => (err ? reject(err) : resolve()));
  });
  db.close();
});

async function api(
  path: string,
  options: { method?: string; token?: string; body?: unknown } = {}
) {
  const headers: Record<string, string> = {};
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (options.token) {
    headers.Authorization = `Bearer ${options.token}`;
  }

  const res = await fetch(`${baseUrl}${path}`, {
    method: options.method ?? 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });
  const data = (await res.json().catch(() => ({}))) as Record<string, any>;
  return { status: res.status, data };
}

test('Unauthenticated admin endpoints reject requests with 401', async () => {
  const statusRes = await api('/api/admin/auth/status');
  assert.equal(statusRes.status, 200);
  assert.equal(statusRes.data.bootstrapRequired, true);

  const overviewRes = await api('/api/admin/overview');
  assert.equal(overviewRes.status, 401);

  const usersRes = await api('/api/admin/users');
  assert.equal(usersRes.status, 401);
});

test('Consumer flow, admin RBAC, suspension revocation, and privacy redaction', async () => {
  // 1. Register consumer user
  const regRes = await api('/api/auth/register', {
    method: 'POST',
    body: {
      name: 'Adaeze Nwosu',
      email: 'adaeze@example.com',
      password: 'StrongPassword123!',
    },
  });
  assert.equal(regRes.status, 201);
  assert.ok(regRes.data.token);
  const userToken = regRes.data.token as string;
  const userId = regRes.data.profile.id as string;

  // 2. Consumer cannot access admin routes (403 + security audit log)
  const forbiddenAdmin = await api('/api/admin/overview', { token: userToken });
  assert.equal(forbiddenAdmin.status, 403);

  // 3. Consumer saves a ticket with sensitive fields and submits a failed upload + support request
  const createTicket = await api('/api/tickets', {
    method: 'POST',
    token: userToken,
    body: {
      eventName: 'Private Jazz Gala',
      eventDate: '2026-11-18',
      eventTime: '20:00',
      venue: 'Muson Centre',
      city: 'Lagos',
      ticketType: 'Front Row',
      ticketHolder: 'Adaeze Nwosu',
      bookingReference: 'SECRET-REF-9941',
      originalFile: {
        id: 'file-jazz-1',
        name: 'jazz-gala-secret.pdf',
        mimeType: 'application/pdf',
        size: 145000,
        dataUrl: 'data:application/pdf;base64,JVBERi0xLjQK',
      },
    },
  });
  assert.equal(createTicket.status, 201);
  const createdTicketId = createTicket.data.ticket.id as string;

  const failReport = await api('/api/tickets/report-failure', {
    method: 'POST',
    token: userToken,
    body: {
      filename: 'corrupt-scan.heic',
      mimeType: 'image/heic',
      size: 2048000,
      reason: 'Unsupported HEIC file format.',
      errorCode: 'UNSUPPORTED_FORMAT',
    },
  });
  assert.equal(failReport.status, 201);

  const supportCreate = await api('/api/support/requests', {
    method: 'POST',
    token: userToken,
    body: {
      subject: 'Unable to upload HEIC ticket screenshot',
      category: 'upload_issue',
      description: 'My phone saved the pass as HEIC and it was rejected.',
    },
  });
  assert.equal(supportCreate.status, 201);
  const supportId = supportCreate.data.request.id as string;

  // 4. First-run Super Admin bootstrap works once and rejects duplicate bootstrap
  const bootstrapRes = await api('/api/admin/auth/bootstrap', {
    method: 'POST',
    body: {
      name: 'Chief Admin',
      email: 'ops@tocket.example',
      password: 'AdminRootPassword!9',
    },
  });
  assert.equal(bootstrapRes.status, 201);
  assert.equal(bootstrapRes.data.admin.role, 'super_admin');
  const adminToken = bootstrapRes.data.token as string;

  const dupBootstrap = await api('/api/admin/auth/bootstrap', {
    method: 'POST',
    body: {
      name: 'Attacker',
      email: 'attacker@tocket.example',
      password: 'AdminRootPassword!9',
    },
  });
  assert.equal(dupBootstrap.status, 409);

  // 5. Admin overview, storage, analytics return live DB figures
  const overview = await api('/api/admin/overview', { token: adminToken });
  assert.equal(overview.status, 200);
  assert.ok(overview.data.kpis.totalUsers >= 5);
  assert.ok(overview.data.kpis.failedUploads >= 1);
  assert.ok(overview.data.kpis.unresolvedSupportRequests >= 1);

  const storage = await api('/api/admin/storage', { token: adminToken });
  assert.equal(storage.status, 200);
  assert.ok(storage.data.summary.totalStorageBytes >= 145000);

  const analytics = await api('/api/admin/analytics?days=7', { token: adminToken });
  assert.equal(analytics.status, 200);
  assert.equal(analytics.data.days, 7);
  assert.equal(analytics.data.uploadTrends.length, 7);

  // 6. Privacy redaction check on /api/admin/tickets and /api/admin/tickets/:id
  const ticketsList = await api('/api/admin/tickets', { token: adminToken });
  assert.equal(ticketsList.status, 200);
  const foundMeta = (ticketsList.data.tickets as Record<string, any>[]).find(
    (t) => t.id === createdTicketId
  );
  assert.ok(foundMeta);
  assert.equal(foundMeta.originalFilename, 'jazz-gala-secret.pdf');
  assert.equal(foundMeta.eventName, undefined);
  assert.equal(foundMeta.bookingReference, undefined);
  assert.equal(foundMeta.ticketHolder, undefined);
  assert.equal(foundMeta.originalFileDataUrl, undefined);

  const ticketDetail = await api(`/api/admin/tickets/${createdTicketId}`, {
    token: adminToken,
  });
  assert.equal(ticketDetail.status, 200);
  assert.equal(ticketDetail.data.ticket.bookingReference, undefined);
  assert.equal(ticketDetail.data.ticket.eventName, undefined);
  assert.equal(ticketDetail.data.ticket.originalFileDataUrl, undefined);

  // 7. Create a Support staff member and verify RBAC restrictions
  const staffCreate = await api('/api/admin/roles/staff', {
    method: 'POST',
    token: adminToken,
    body: {
      name: 'Support Specialist',
      email: 'support@tocket.example',
      password: 'SupportPass!2026',
      role: 'support',
    },
  });
  assert.equal(staffCreate.status, 201);

  const supportLogin = await api('/api/admin/auth/login', {
    method: 'POST',
    body: {
      email: 'support@tocket.example',
      password: 'SupportPass!2026',
    },
  });
  assert.equal(supportLogin.status, 200);
  const supportToken = supportLogin.data.token as string;

  // Support can update support request status & add internal note
  const noteRes = await api(`/api/admin/support/${supportId}/notes`, {
    method: 'POST',
    token: supportToken,
    body: { note: 'Advised user to export Apple Wallet screenshot as PNG.' },
  });
  assert.equal(noteRes.status, 201);

  const statusRes = await api(`/api/admin/support/${supportId}/status`, {
    method: 'PATCH',
    token: supportToken,
    body: { status: 'resolved' },
  });
  assert.equal(statusRes.status, 200);

  // Support CANNOT delete users or alter RBAC permissions
  const blockedDelete = await api(`/api/admin/users/${userId}`, {
    method: 'DELETE',
    token: supportToken,
    body: { confirmText: 'DELETE' },
  });
  assert.equal(blockedDelete.status, 403);

  const blockedRoles = await api('/api/admin/roles/permissions/support', {
    method: 'PATCH',
    token: supportToken,
    body: { permissions: ['overview:read', 'users:delete'] },
  });
  assert.equal(blockedRoles.status, 403);

  // 8. Suspend user -> active token is immediately invalidated & login blocked; reactivate -> login restored
  const suspendRes = await api(`/api/admin/users/${userId}/status`, {
    method: 'PATCH',
    token: adminToken,
    body: { status: 'suspended', reason: 'Automated test suspension check' },
  });
  assert.equal(suspendRes.status, 200);

  const revokedUserTickets = await api('/api/tickets', { token: userToken });
  assert.equal(revokedUserTickets.status, 401);

  const blockedUserLogin = await api('/api/auth/signin', {
    method: 'POST',
    body: { email: 'adaeze@example.com', password: 'StrongPassword123!' },
  });
  assert.equal(blockedUserLogin.status, 403);
  assert.equal(blockedUserLogin.data.code, 'ACCOUNT_SUSPENDED');

  const reactivateRes = await api(`/api/admin/users/${userId}/status`, {
    method: 'PATCH',
    token: adminToken,
    body: { status: 'active' },
  });
  assert.equal(reactivateRes.status, 200);

  const restoredLogin = await api('/api/auth/signin', {
    method: 'POST',
    body: { email: 'adaeze@example.com', password: 'StrongPassword123!' },
  });
  assert.equal(restoredLogin.status, 200);

  // 9. Security audit logs captured unauthorized access, suspension, and role actions
  const securityRes = await api('/api/admin/security', { token: adminToken });
  assert.equal(securityRes.status, 200);
  const actions = (securityRes.data.auditLogs as { action: string }[]).map((l) => l.action);
  assert.ok(actions.includes('security.unauthorized_access'));
  assert.ok(actions.includes('user.suspend'));
  assert.ok(actions.includes('user.reactivate'));

  // 10. Admin logout revokes admin token
  const logoutRes = await api('/api/admin/auth/logout', {
    method: 'POST',
    token: adminToken,
  });
  assert.equal(logoutRes.status, 200);

  const afterLogoutMe = await api('/api/admin/auth/me', { token: adminToken });
  assert.equal(afterLogoutMe.status, 401);
});
