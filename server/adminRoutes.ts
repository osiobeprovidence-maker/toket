import express from 'express';
import type { DatabaseSync } from 'node:sqlite';
import { ADMIN_ROLES, type AdminPermission, ALL_PERMISSIONS, type UserRole } from './db.ts';
import {
  type AuthedRequest,
  clearFailedAdminAttempts,
  createSession,
  generateId,
  getClientIp,
  getPermissionsForRole,
  hashPassword,
  isAdminRole,
  recordAuditLog,
  requireAdminAuth,
  safeEqualStrings,
  trackFailedAdminAttempt,
  verifyPassword,
} from './security.ts';

const DEFAULT_AVATAR = '/src/assets/images/profile_avatar_user_1797503799438.jpg';
const MIN_ADMIN_PASSWORD_LENGTH = 8;

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

function getEnvAdminCredentials(): { email: string; passcode: string } | null {
  const passcode = (process.env.ENTRY_ADMIN_PASSCODE || '').trim();
  if (!passcode) return null;
  const email = (process.env.ENTRY_ADMIN_EMAIL || 'admin@entry.local').trim().toLowerCase();
  return { email, passcode };
}

function hasClaimedAdminInDb(db: DatabaseSync): boolean {
  const row = db
    .prepare(
      "SELECT COUNT(*) AS count FROM users WHERE role IN ('super_admin', 'admin', 'support', 'auditor') AND password_hash != ''"
    )
    .get() as { count: number };
  return row.count > 0;
}

interface DbAdminUserRow {
  id: string;
  name: string;
  email: string;
  avatar_url: string;
  role: UserRole;
  status: 'active' | 'suspended';
  password_salt: string;
  password_hash: string;
  created_at: string;
  last_active_at: string;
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

export function createAdminRouter(db: DatabaseSync): express.Router {
  const router = express.Router();

  // 1. Admin Auth Status & First-Run Setup Bootstrap
  router.get('/auth/status', (_req, res) => {
    const envCreds = getEnvAdminCredentials();
    const claimed = hasClaimedAdminInDb(db);
    res.json({
      envPasscodeConfigured: Boolean(envCreds),
      bootstrapRequired: !envCreds && !claimed,
    });
  });

  router.post('/auth/bootstrap', (req, res) => {
    const ip = getClientIp(req);
    const envCreds = getEnvAdminCredentials();
    if (envCreds || hasClaimedAdminInDb(db)) {
      res.status(409).json({
        error: 'Administrator access has already been configured. Sign in instead.',
      });
      return;
    }

    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const email =
      typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!name) {
      res.status(400).json({ error: 'Enter the administrator name.' });
      return;
    }
    if (!isValidEmail(email)) {
      res.status(400).json({ error: 'Enter a valid administrator email address.' });
      return;
    }
    if (password.length < MIN_ADMIN_PASSWORD_LENGTH) {
      res.status(400).json({
        error: `Password must be at least ${MIN_ADMIN_PASSWORD_LENGTH} characters long.`,
      });
      return;
    }

    const existingConflict = db
      .prepare('SELECT id FROM users WHERE LOWER(email) = ?')
      .get(email) as { id: string } | undefined;
    if (existingConflict) {
      res.status(409).json({
        error: 'That email belongs to a consumer tocket wallet. Use a dedicated admin email.',
      });
      return;
    }

    const { salt, hash } = hashPassword(password);
    const now = new Date().toISOString();
    const adminId = generateId('adm');

    db.exec('BEGIN IMMEDIATE;');
    try {
      if (hasClaimedAdminInDb(db)) {
        db.exec('ROLLBACK;');
        res.status(409).json({ error: 'Initial administrator already claimed.' });
        return;
      }

      db.prepare(`
        INSERT INTO users (
          id, name, email, avatar_url, role, status, auth_provider, is_demo,
          password_salt, password_hash, last_active_at, created_at, updated_at
        ) VALUES (?, ?, ?, ?, 'super_admin', 'active', 'local', 0, ?, ?, ?, ?, ?)
      `).run(adminId, name, email, DEFAULT_AVATAR, salt, hash, now, now, now);

      db.exec('COMMIT;');
    } catch (err) {
      db.exec('ROLLBACK;');
      throw err;
    }

    const token = createSession(db, {
      userId: adminId,
      scope: 'admin',
      ipAddress: ip,
      userAgent: req.get('user-agent') ?? 'unknown',
    });

    recordAuditLog(db, {
      actorId: adminId,
      actorEmail: email,
      actorRole: 'super_admin',
      action: 'admin.bootstrap',
      category: 'auth',
      severity: 'info',
      targetType: 'user',
      targetId: adminId,
      targetLabel: email,
      details: 'Initial Super Admin claimed via first-run console setup.',
      ipAddress: ip,
    });

    const permissions = getPermissionsForRole(db, 'super_admin');
    res.status(201).json({
      token,
      admin: { id: adminId, name, email, role: 'super_admin', avatarUrl: DEFAULT_AVATAR },
      permissions,
    });
  });

  router.post('/auth/login', (req, res) => {
    const ip = getClientIp(req);
    const email =
      typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!isValidEmail(email) || !password) {
      trackFailedAdminAttempt(db, email, ip, 'Missing or malformed admin credentials.');
      res.status(400).json({ error: 'Enter a valid administrator email and password.' });
      return;
    }

    const envCreds = getEnvAdminCredentials();
    if (envCreds && email === envCreds.email && safeEqualStrings(password, envCreds.passcode)) {
      let envAdmin = db
        .prepare('SELECT * FROM users WHERE LOWER(email) = ?')
        .get(envCreds.email) as DbAdminUserRow | undefined;

      const now = new Date().toISOString();
      if (!envAdmin) {
        const adminId = generateId('adm-env');
        db.prepare(`
          INSERT INTO users (
            id, name, email, avatar_url, role, status, auth_provider, is_demo,
            password_salt, password_hash, last_active_at, created_at, updated_at
          ) VALUES (?, 'Platform Super Admin', ?, ?, 'super_admin', 'active', 'local', 0, '', '', ?, ?, ?)
        `).run(adminId, envCreds.email, DEFAULT_AVATAR, now, now, now);
        envAdmin = db
          .prepare('SELECT * FROM users WHERE id = ?')
          .get(adminId) as unknown as DbAdminUserRow;
      } else if (envAdmin.status === 'suspended') {
        res.status(403).json({ error: 'This administrator account is suspended.' });
        return;
      }

      clearFailedAdminAttempts(email, ip);
      const token = createSession(db, {
        userId: envAdmin.id,
        scope: 'admin',
        ipAddress: ip,
        userAgent: req.get('user-agent') ?? 'unknown',
      });

      recordAuditLog(db, {
        actorId: envAdmin.id,
        actorEmail: envAdmin.email,
        actorRole: envAdmin.role,
        action: 'admin.login.success',
        category: 'auth',
        severity: 'info',
        targetType: 'admin_session',
        targetId: envAdmin.id,
        targetLabel: envAdmin.email,
        details: 'Administrator signed in via server environment credentials.',
        ipAddress: ip,
      });

      res.json({
        token,
        admin: {
          id: envAdmin.id,
          name: envAdmin.name,
          email: envAdmin.email,
          role: envAdmin.role,
          avatarUrl: envAdmin.avatar_url,
        },
        permissions: getPermissionsForRole(db, envAdmin.role),
      });
      return;
    }

    const row = db
      .prepare('SELECT * FROM users WHERE LOWER(email) = ?')
      .get(email) as DbAdminUserRow | undefined;

    if (!row || !isAdminRole(row.role)) {
      trackFailedAdminAttempt(
        db,
        email,
        ip,
        row ? 'Non-admin account attempted to sign into /admin.' : 'Unknown admin email.'
      );
      res.status(401).json({ error: 'Invalid administrator credentials.' });
      return;
    }

    if (row.status === 'suspended') {
      trackFailedAdminAttempt(db, email, ip, 'Suspended admin attempted sign-in.');
      res.status(403).json({ error: 'This administrator account is suspended.' });
      return;
    }

    if (!verifyPassword(password, row.password_salt, row.password_hash)) {
      trackFailedAdminAttempt(db, email, ip, 'Incorrect administrator password.');
      res.status(401).json({ error: 'Invalid administrator credentials.' });
      return;
    }

    clearFailedAdminAttempts(email, ip);
    db.prepare('UPDATE users SET last_active_at = ? WHERE id = ?').run(
      new Date().toISOString(),
      row.id
    );

    const token = createSession(db, {
      userId: row.id,
      scope: 'admin',
      ipAddress: ip,
      userAgent: req.get('user-agent') ?? 'unknown',
    });

    recordAuditLog(db, {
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
      ipAddress: ip,
    });

    res.json({
      token,
      admin: {
        id: row.id,
        name: row.name,
        email: row.email,
        role: row.role,
        avatarUrl: row.avatar_url,
      },
      permissions: getPermissionsForRole(db, row.role),
    });
  });

  router.post('/auth/logout', requireAdminAuth(db), (req: AuthedRequest, res) => {
    const admin = req.authUser!;
    const ip = getClientIp(req);
    db.prepare('UPDATE sessions SET revoked_at = ? WHERE id = ?').run(
      new Date().toISOString(),
      admin.sessionId
    );

    recordAuditLog(db, {
      actorId: admin.id,
      actorEmail: admin.email,
      actorRole: admin.role,
      action: 'admin.logout',
      category: 'auth',
      severity: 'info',
      targetType: 'admin_session',
      targetId: admin.sessionId,
      targetLabel: admin.email,
      details: 'Administrator logged out and session token revoked.',
      ipAddress: ip,
    });

    res.json({ ok: true });
  });

  router.get('/auth/me', requireAdminAuth(db), (req: AuthedRequest, res) => {
    const admin = req.authUser!;
    res.json({
      admin: {
        id: admin.id,
        name: admin.name,
        email: admin.email,
        role: admin.role,
        avatarUrl: admin.avatarUrl,
      },
      permissions: admin.permissions,
    });
  });

  // 2. Dashboard Overview (100% live DB queries)
  router.get('/overview', requireAdminAuth(db, 'overview:read'), (_req, res) => {
    const todayPrefix = new Date().toISOString().slice(0, 10);
    const sevenDaysAgo = new Date(Date.now() - 7 * 86400 * 1000).toISOString();

    const userStats = db
      .prepare(`
        SELECT
          COUNT(*) AS totalUsers,
          SUM(CASE WHEN status = 'active' THEN 1 ELSE 0 END) AS activeUsers,
          SUM(CASE WHEN status = 'suspended' THEN 1 ELSE 0 END) AS suspendedUsers,
          SUM(CASE WHEN substr(last_active_at, 1, 10) = ? THEN 1 ELSE 0 END) AS dailyActiveUsers,
          SUM(CASE WHEN substr(created_at, 1, 10) = ? THEN 1 ELSE 0 END) AS newRegistrationsToday,
          SUM(CASE WHEN created_at >= ? THEN 1 ELSE 0 END) AS newRegistrations7d
        FROM users
        WHERE role = 'user'
      `)
      .get(todayPrefix, todayPrefix, sevenDaysAgo) as Record<string, number>;

    const ticketStats = db
      .prepare(`
        SELECT
          COUNT(*) AS totalTickets,
          SUM(CASE WHEN upload_status = 'success' THEN 1 ELSE 0 END) AS successfulUploads,
          SUM(CASE WHEN upload_status = 'failed' THEN 1 ELSE 0 END) AS failedUploads,
          COALESCE(SUM(file_size_bytes), 0) AS totalStorageBytes
        FROM tickets
      `)
      .get() as Record<string, number>;

    const supportStats = db
      .prepare(`
        SELECT
          COUNT(*) AS totalRequests,
          SUM(CASE WHEN status IN ('open', 'in_progress') THEN 1 ELSE 0 END) AS unresolvedRequests
        FROM support_requests
      `)
      .get() as Record<string, number>;

    const recentActivity = db
      .prepare(`
        SELECT id, actor_email, actor_role, action, category, severity, target_label, details, created_at
        FROM audit_logs
        ORDER BY created_at DESC
        LIMIT 12
      `)
      .all();

    const dates = buildDateRange(14);
    const uploadRows = db
      .prepare(`
        SELECT substr(created_at, 1, 10) AS day,
               SUM(CASE WHEN upload_status = 'success' THEN 1 ELSE 0 END) AS successCount,
               SUM(CASE WHEN upload_status = 'failed' THEN 1 ELSE 0 END) AS failedCount
        FROM tickets
        WHERE created_at >= ?
        GROUP BY day
      `)
      .all(`${dates[0]}T00:00:00`) as { day: string; successCount: number; failedCount: number }[];

    const uploadMap = new Map(uploadRows.map((r) => [r.day, r]));
    const uploadTrend14d = dates.map((day) => ({
      date: day,
      success: uploadMap.get(day)?.successCount ?? 0,
      failed: uploadMap.get(day)?.failedCount ?? 0,
    }));

    res.json({
      kpis: {
        totalUsers: userStats.totalUsers ?? 0,
        activeUsers: userStats.activeUsers ?? 0,
        suspendedUsers: userStats.suspendedUsers ?? 0,
        dailyActiveUsers: userStats.dailyActiveUsers ?? 0,
        newRegistrationsToday: userStats.newRegistrationsToday ?? 0,
        newRegistrations7d: userStats.newRegistrations7d ?? 0,
        totalTickets: ticketStats.totalTickets ?? 0,
        successfulUploads: ticketStats.successfulUploads ?? 0,
        failedUploads: ticketStats.failedUploads ?? 0,
        totalStorageBytes: ticketStats.totalStorageBytes ?? 0,
        unresolvedSupportRequests: supportStats.unresolvedRequests ?? 0,
      },
      uploadTrend14d,
      recentActivity,
    });
  });

  // 3. User Management
  router.get('/users', requireAdminAuth(db, 'users:read'), (req, res) => {
    const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';
    const status = typeof req.query.status === 'string' ? req.query.status : 'all';

    const whereClauses: string[] = ["u.role = 'user'"];
    const params: (string | number)[] = [];

    if (status === 'active' || status === 'suspended') {
      whereClauses.push('u.status = ?');
      params.push(status);
    }

    if (search) {
      whereClauses.push('(LOWER(u.name) LIKE ? OR LOWER(u.email) LIKE ?)');
      params.push(`%${search}%`, `%${search}%`);
    }

    const sql = `
      SELECT
        u.id,
        u.name,
        u.email,
        u.avatar_url,
        u.role,
        u.status,
        u.auth_provider,
        u.is_demo,
        u.suspended_at,
        u.suspended_reason,
        u.last_active_at,
        u.created_at,
        COUNT(t.id) AS ticket_count,
        COALESCE(SUM(t.file_size_bytes), 0) AS storage_bytes
      FROM users u
      LEFT JOIN tickets t ON t.user_id = u.id
      WHERE ${whereClauses.join(' AND ')}
      GROUP BY u.id
      ORDER BY u.created_at DESC
    `;

    const users = db.prepare(sql).all(...params);
    res.json({ users });
  });

  router.get('/users/:id', requireAdminAuth(db, 'users:read'), (req, res) => {
    const user = db
      .prepare(`
        SELECT id, name, email, avatar_url, role, status, auth_provider, is_demo,
               suspended_at, suspended_reason, last_active_at, created_at, updated_at
        FROM users
        WHERE id = ? AND role = 'user'
      `)
      .get(req.params.id);

    if (!user) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }

    // Privacy-safe ticket metadata only (no private pass contents / booking refs)
    const tickets = db
      .prepare(`
        SELECT id, original_filename, file_format, file_size_bytes, upload_status,
               extraction_status, failure_reason, error_code, created_at
        FROM tickets
        WHERE user_id = ?
        ORDER BY created_at DESC
      `)
      .all(req.params.id);

    const supportRequests = db
      .prepare(`
        SELECT id, subject, category, status, priority, created_at
        FROM support_requests
        WHERE user_id = ?
        ORDER BY created_at DESC
      `)
      .all(req.params.id);

    const auditHistory = db
      .prepare(`
        SELECT id, actor_email, action, severity, details, ip_address, created_at
        FROM audit_logs
        WHERE target_id = ? OR actor_id = ?
        ORDER BY created_at DESC
        LIMIT 20
      `)
      .all(req.params.id, req.params.id);

    res.json({ user, tickets, supportRequests, auditHistory });
  });

  router.patch('/users/:id/status', requireAdminAuth(db, 'users:write'), (req: AuthedRequest, res) => {
    const admin = req.authUser!;
    const ip = getClientIp(req);
    const targetId = req.params.id;
    const nextStatus = req.body?.status;
    const reason =
      typeof req.body?.reason === 'string' ? req.body.reason.trim().slice(0, 300) : '';

    if (nextStatus !== 'active' && nextStatus !== 'suspended') {
      res.status(400).json({ error: 'Invalid status. Expected "active" or "suspended".' });
      return;
    }

    if (targetId === admin.id) {
      res.status(400).json({ error: 'You cannot suspend your own administrator account.' });
      return;
    }

    const target = db
      .prepare("SELECT id, name, email, role, status FROM users WHERE id = ? AND role = 'user'")
      .get(targetId) as { id: string; name: string; email: string; role: string; status: string } | undefined;

    if (!target) {
      res.status(404).json({ error: 'User account not found.' });
      return;
    }

    const now = new Date().toISOString();
    if (nextStatus === 'suspended') {
      db.prepare(`
        UPDATE users
        SET status = 'suspended', suspended_at = ?, suspended_reason = ?, updated_at = ?
        WHERE id = ?
      `).run(now, reason || 'Suspended by platform administrator.', now, targetId);

      // Immediately revoke active sessions for suspended user
      db.prepare('UPDATE sessions SET revoked_at = ? WHERE user_id = ? AND revoked_at IS NULL').run(
        now,
        targetId
      );
    } else {
      db.prepare(`
        UPDATE users
        SET status = 'active', suspended_at = NULL, suspended_reason = NULL, updated_at = ?
        WHERE id = ?
      `).run(now, targetId);
    }

    recordAuditLog(db, {
      actorId: admin.id,
      actorEmail: admin.email,
      actorRole: admin.role,
      action: nextStatus === 'suspended' ? 'user.suspend' : 'user.reactivate',
      category: 'user_mgmt',
      severity: nextStatus === 'suspended' ? 'warning' : 'info',
      targetType: 'user',
      targetId: target.id,
      targetLabel: `${target.name} (${target.email})`,
      details:
        nextStatus === 'suspended'
          ? `Account suspended. Reason: ${reason || 'Administrative review'}`
          : 'Suspended account reactivated by administrator.',
      ipAddress: ip,
    });

    res.json({ ok: true, status: nextStatus });
  });

  router.delete('/users/:id', requireAdminAuth(db, 'users:delete'), (req: AuthedRequest, res) => {
    const admin = req.authUser!;
    const ip = getClientIp(req);
    const targetId = req.params.id;
    const confirmText =
      typeof req.body?.confirmText === 'string' ? req.body.confirmText.trim() : '';

    if (targetId === admin.id) {
      res.status(400).json({ error: 'Cannot delete the active administrator account.' });
      return;
    }

    const target = db
      .prepare("SELECT id, name, email, role FROM users WHERE id = ? AND role = 'user'")
      .get(targetId) as { id: string; name: string; email: string; role: string } | undefined;

    if (!target) {
      res.status(404).json({ error: 'User account not found.' });
      return;
    }

    if (confirmText !== 'DELETE' && confirmText.toLowerCase() !== target.email.toLowerCase()) {
      res.status(400).json({
        error: 'Confirmation required: send confirmText="DELETE" or the exact user email.',
      });
      return;
    }

    db.prepare('DELETE FROM users WHERE id = ?').run(targetId);

    recordAuditLog(db, {
      actorId: admin.id,
      actorEmail: admin.email,
      actorRole: admin.role,
      action: 'user.delete',
      category: 'user_mgmt',
      severity: 'critical',
      targetType: 'user',
      targetId: target.id,
      targetLabel: `${target.name} (${target.email})`,
      details: `Permanently deleted user account ${target.email} and cascaded wallet records.`,
      ipAddress: ip,
    });

    res.json({ ok: true });
  });

  // 4. Ticket Monitoring (Strictly Privacy-Protected: no private pass contents returned)
  router.get('/tickets', requireAdminAuth(db, 'tickets:read'), (req, res) => {
    const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';
    const uploadStatus =
      typeof req.query.uploadStatus === 'string' ? req.query.uploadStatus : 'all';
    const format = typeof req.query.format === 'string' ? req.query.format : 'all';

    const where: string[] = ['1=1'];
    const params: string[] = [];

    if (uploadStatus === 'success' || uploadStatus === 'failed' || uploadStatus === 'processing') {
      where.push('t.upload_status = ?');
      params.push(uploadStatus);
    }

    if (format === 'pdf') {
      where.push("t.file_format = 'pdf'");
    } else if (format === 'image') {
      where.push("t.file_format IN ('png', 'jpg', 'webp')");
    }

    if (search) {
      where.push(
        '(LOWER(t.id) LIKE ? OR LOWER(COALESCE(t.original_filename, \'\')) LIKE ? OR LOWER(u.name) LIKE ? OR LOWER(u.email) LIKE ?)'
      );
      params.push(`%${search}%`, `%${search}%`, `%${search}%`, `%${search}%`);
    }

    const tickets = db
      .prepare(`
        SELECT
          t.id,
          t.user_id AS ownerId,
          u.name AS ownerName,
          u.email AS ownerEmail,
          COALESCE(t.original_filename, 'Manual entry (no file)') AS originalFilename,
          t.file_format AS fileFormat,
          t.mime_type AS mimeType,
          t.file_size_bytes AS fileSizeBytes,
          t.created_at AS uploadDate,
          t.upload_status AS uploadStatus,
          t.extraction_status AS extractionStatus,
          t.failure_reason AS failureReason,
          t.error_code AS errorCode
        FROM tickets t
        JOIN users u ON u.id = t.user_id
        WHERE ${where.join(' AND ')}
        ORDER BY t.created_at DESC
        LIMIT 200
      `)
      .all(...params);

    res.json({ tickets });
  });

  router.get('/tickets/:id', requireAdminAuth(db, 'tickets:read'), (req: AuthedRequest, res) => {
    const ticket = db
      .prepare(`
        SELECT
          t.id,
          t.user_id AS ownerId,
          u.name AS ownerName,
          u.email AS ownerEmail,
          u.status AS ownerStatus,
          COALESCE(t.original_filename, 'Manual entry (no file)') AS originalFilename,
          t.file_format AS fileFormat,
          t.mime_type AS mimeType,
          t.file_size_bytes AS fileSizeBytes,
          t.created_at AS uploadDate,
          t.updated_at AS updatedAt,
          t.upload_status AS uploadStatus,
          t.extraction_status AS extractionStatus,
          t.failure_reason AS failureReason,
          t.error_code AS errorCode
        FROM tickets t
        JOIN users u ON u.id = t.user_id
        WHERE t.id = ?
      `)
      .get(req.params.id) as { id: string; uploadStatus: string; originalFilename: string } | undefined;

    if (!ticket) {
      res.status(404).json({ error: 'Ticket metadata record not found.' });
      return;
    }

    if (ticket.uploadStatus === 'failed') {
      recordAuditLog(db, {
        actorId: req.authUser!.id,
        actorEmail: req.authUser!.email,
        actorRole: req.authUser!.role,
        action: 'ticket.investigate',
        category: 'ticket_investigation',
        severity: 'info',
        targetType: 'ticket',
        targetId: ticket.id,
        targetLabel: ticket.originalFilename,
        details: 'Administrator inspected failed upload diagnostics (private content redacted).',
        ipAddress: getClientIp(req),
      });
    }

    res.json({
      ticket,
      privacyNotice:
        'Private event titles, booking references, holder names, and original file contents are redacted from administrative views.',
    });
  });

  // 5. Storage Monitoring (Read-only, never auto-deletes user files)
  router.get('/storage', requireAdminAuth(db, 'storage:read'), (_req, res) => {
    const summary = db
      .prepare(`
        SELECT
          COALESCE(SUM(file_size_bytes), 0) AS totalStorageBytes,
          SUM(CASE WHEN file_format != 'none' AND upload_status = 'success' THEN 1 ELSE 0 END) AS storedFilesCount,
          SUM(CASE WHEN upload_status = 'failed' THEN 1 ELSE 0 END) AS failedUploadsCount,
          COALESCE(AVG(CASE WHEN file_size_bytes > 0 THEN file_size_bytes END), 0) AS avgFileSizeBytes
        FROM tickets
      `)
      .get() as Record<string, number>;

    const formatDistribution = db
      .prepare(`
        SELECT
          file_format AS format,
          COUNT(*) AS fileCount,
          COALESCE(SUM(file_size_bytes), 0) AS totalBytes
        FROM tickets
        WHERE file_format != 'none'
        GROUP BY file_format
        ORDER BY totalBytes DESC
      `)
      .all();

    const perUserStorage = db
      .prepare(`
        SELECT
          u.id AS userId,
          u.name,
          u.email,
          u.status,
          SUM(CASE WHEN t.file_format != 'none' AND t.upload_status = 'success' THEN 1 ELSE 0 END) AS fileCount,
          SUM(CASE WHEN t.upload_status = 'failed' THEN 1 ELSE 0 END) AS failedCount,
          COALESCE(SUM(t.file_size_bytes), 0) AS storageBytes
        FROM users u
        LEFT JOIN tickets t ON t.user_id = u.id
        WHERE u.role = 'user'
        GROUP BY u.id
        ORDER BY storageBytes DESC
      `)
      .all();

    const dates = buildDateRange(30);
    const dailyRows = db
      .prepare(`
        SELECT substr(created_at, 1, 10) AS day, COALESCE(SUM(file_size_bytes), 0) AS bytes
        FROM tickets
        GROUP BY day
        ORDER BY day ASC
      `)
      .all() as { day: string; bytes: number }[];

    const beforeWindowBytes = dailyRows
      .filter((r) => r.day < dates[0])
      .reduce((acc, r) => acc + r.bytes, 0);
    const dailyMap = new Map(dailyRows.map((r) => [r.day, r.bytes]));

    let running = beforeWindowBytes;
    const storageGrowth = dates.map((day) => {
      const added = dailyMap.get(day) ?? 0;
      running += added;
      return {
        date: day,
        dailyBytes: added,
        cumulativeBytes: running,
      };
    });

    res.json({
      summary: {
        totalStorageBytes: summary.totalStorageBytes ?? 0,
        storedFilesCount: summary.storedFilesCount ?? 0,
        failedUploadsCount: summary.failedUploadsCount ?? 0,
        avgFileSizeBytes: Math.round(summary.avgFileSizeBytes ?? 0),
      },
      formatDistribution,
      perUserStorage,
      storageGrowth,
    });
  });

  // 6. Analytics Reports
  router.get('/analytics', requireAdminAuth(db, 'analytics:read'), (req, res) => {
    const rawDays = Number(req.query.days);
    const days = rawDays === 7 || rawDays === 90 ? rawDays : 30;
    const dates = buildDateRange(days);
    const windowStart = `${dates[0]}T00:00:00`;

    const regRows = db
      .prepare(`
        SELECT substr(created_at, 1, 10) AS day, COUNT(*) AS count
        FROM users
        WHERE role = 'user' AND created_at >= ?
        GROUP BY day
      `)
      .all(windowStart) as { day: string; count: number }[];
    const regMap = new Map(regRows.map((r) => [r.day, r.count]));

    const activeRows = db
      .prepare(`
        SELECT substr(last_active_at, 1, 10) AS day, COUNT(*) AS count
        FROM users
        WHERE role = 'user' AND last_active_at >= ?
        GROUP BY day
      `)
      .all(windowStart) as { day: string; count: number }[];
    const activeMap = new Map(activeRows.map((r) => [r.day, r.count]));

    const ticketRows = db
      .prepare(`
        SELECT
          substr(created_at, 1, 10) AS day,
          COUNT(*) AS total,
          SUM(CASE WHEN upload_status = 'success' THEN 1 ELSE 0 END) AS success,
          SUM(CASE WHEN upload_status = 'failed' THEN 1 ELSE 0 END) AS failed,
          SUM(CASE WHEN file_format = 'pdf' THEN 1 ELSE 0 END) AS pdfCount,
          SUM(CASE WHEN file_format IN ('png', 'jpg', 'webp') THEN 1 ELSE 0 END) AS imageCount,
          COALESCE(SUM(file_size_bytes), 0) AS bytes
        FROM tickets
        WHERE created_at >= ?
        GROUP BY day
      `)
      .all(windowStart) as {
      day: string;
      total: number;
      success: number;
      failed: number;
      pdfCount: number;
      imageCount: number;
      bytes: number;
    }[];
    const ticketMap = new Map(ticketRows.map((r) => [r.day, r]));

    const allPriorBytesRow = db
      .prepare('SELECT COALESCE(SUM(file_size_bytes), 0) AS bytes FROM tickets WHERE created_at < ?')
      .get(windowStart) as { bytes: number };
    let runningStorage = allPriorBytesRow.bytes ?? 0;

    const totalUsersToDateRow = db
      .prepare("SELECT COUNT(*) AS count FROM users WHERE role = 'user'")
      .get() as { count: number };

    const registrationsTrend: { date: string; registrations: number }[] = [];
    const activeUsersTrend: { date: string; dau: number; mau: number }[] = [];
    const uploadTrends: {
      date: string;
      total: number;
      success: number;
      failed: number;
      pdf: number;
      image: number;
    }[] = [];
    const storageGrowth: { date: string; cumulativeBytes: number }[] = [];

    const mauBaselineRow = db
      .prepare(`
        SELECT COUNT(*) AS count
        FROM users
        WHERE role = 'user' AND last_active_at >= ?
      `)
      .get(new Date(Date.now() - 30 * 86400 * 1000).toISOString()) as { count: number };

    for (const day of dates) {
      const reg = regMap.get(day) ?? 0;
      const t = ticketMap.get(day);
      const dau = Math.max(activeMap.get(day) ?? 0, t ? 1 : 0);
      runningStorage += t?.bytes ?? 0;

      registrationsTrend.push({ date: day, registrations: reg });
      activeUsersTrend.push({
        date: day,
        dau,
        mau: Math.max(mauBaselineRow.count ?? 0, dau),
      });
      uploadTrends.push({
        date: day,
        total: t?.total ?? 0,
        success: t?.success ?? 0,
        failed: t?.failed ?? 0,
        pdf: t?.pdfCount ?? 0,
        image: t?.imageCount ?? 0,
      });
      storageGrowth.push({
        date: day,
        cumulativeBytes: runningStorage,
      });
    }

    const formatTotals = db
      .prepare(`
        SELECT
          SUM(CASE WHEN file_format = 'pdf' THEN 1 ELSE 0 END) AS pdf,
          SUM(CASE WHEN file_format IN ('png', 'jpg', 'webp') THEN 1 ELSE 0 END) AS image,
          SUM(CASE WHEN file_format = 'none' THEN 1 ELSE 0 END) AS manual,
          SUM(CASE WHEN upload_status = 'success' THEN 1 ELSE 0 END) AS success,
          SUM(CASE WHEN upload_status = 'failed' THEN 1 ELSE 0 END) AS failed
        FROM tickets
      `)
      .get() as Record<string, number>;

    const totalAttempts = (formatTotals.success ?? 0) + (formatTotals.failed ?? 0);

    res.json({
      days,
      totals: {
        totalRegisteredUsers: totalUsersToDateRow.count ?? 0,
        monthlyActiveUsers: mauBaselineRow.count ?? 0,
        pdfUploads: formatTotals.pdf ?? 0,
        imageUploads: formatTotals.image ?? 0,
        manualEntries: formatTotals.manual ?? 0,
        successCount: formatTotals.success ?? 0,
        failedCount: formatTotals.failed ?? 0,
        successRate: totalAttempts > 0 ? Math.round(((formatTotals.success ?? 0) / totalAttempts) * 1000) / 10 : 100,
        failureRate: totalAttempts > 0 ? Math.round(((formatTotals.failed ?? 0) / totalAttempts) * 1000) / 10 : 0,
      },
      registrationsTrend,
      activeUsersTrend,
      uploadTrends,
      storageGrowth,
    });
  });

  // 7. Support Management
  router.get('/support', requireAdminAuth(db, 'support:read'), (req, res) => {
    const status = typeof req.query.status === 'string' ? req.query.status : 'all';
    const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';

    const where: string[] = ['1=1'];
    const params: string[] = [];

    if (status === 'open' || status === 'in_progress' || status === 'resolved' || status === 'closed') {
      where.push('sr.status = ?');
      params.push(status);
    }

    if (search) {
      where.push(
        '(LOWER(sr.subject) LIKE ? OR LOWER(sr.requester_name) LIKE ? OR LOWER(sr.requester_email) LIKE ?)'
      );
      params.push(`%${search}%`, `%${search}%`, `%${search}%`);
    }

    const requests = db
      .prepare(`
        SELECT
          sr.*,
          (SELECT COUNT(*) FROM support_notes sn WHERE sn.request_id = sr.id) AS notesCount
        FROM support_requests sr
        WHERE ${where.join(' AND ')}
        ORDER BY
          CASE sr.status WHEN 'open' THEN 0 WHEN 'in_progress' THEN 1 WHEN 'resolved' THEN 2 ELSE 3 END,
          sr.created_at DESC
      `)
      .all(...params);

    const counts = db
      .prepare(`
        SELECT
          COUNT(*) AS total,
          SUM(CASE WHEN status IN ('open', 'in_progress') THEN 1 ELSE 0 END) AS unresolved,
          SUM(CASE WHEN status IN ('resolved', 'closed') THEN 1 ELSE 0 END) AS resolved
        FROM support_requests
      `)
      .get();

    res.json({ requests, counts });
  });

  router.get('/support/:id', requireAdminAuth(db, 'support:read'), (req, res) => {
    const request = db
      .prepare('SELECT * FROM support_requests WHERE id = ?')
      .get(req.params.id);

    if (!request) {
      res.status(404).json({ error: 'Support request not found.' });
      return;
    }

    const notes = db
      .prepare('SELECT * FROM support_notes WHERE request_id = ? ORDER BY created_at ASC')
      .all(req.params.id);

    res.json({ request, notes });
  });

  router.patch('/support/:id/status', requireAdminAuth(db, 'support:write'), (req: AuthedRequest, res) => {
    const admin = req.authUser!;
    const nextStatus = req.body?.status;
    if (!['open', 'in_progress', 'resolved', 'closed'].includes(nextStatus)) {
      res.status(400).json({ error: 'Invalid support status.' });
      return;
    }

    const existing = db
      .prepare('SELECT id, subject, status FROM support_requests WHERE id = ?')
      .get(req.params.id) as { id: string; subject: string; status: string } | undefined;

    if (!existing) {
      res.status(404).json({ error: 'Support request not found.' });
      return;
    }

    const now = new Date().toISOString();
    const resolvedAt =
      nextStatus === 'resolved' || nextStatus === 'closed' ? now : null;

    db.prepare(`
      UPDATE support_requests
      SET status = ?, assigned_admin_id = ?, resolved_at = ?, updated_at = ?
      WHERE id = ?
    `).run(nextStatus, admin.id, resolvedAt, now, existing.id);

    recordAuditLog(db, {
      actorId: admin.id,
      actorEmail: admin.email,
      actorRole: admin.role,
      action: 'support.status_change',
      category: 'support',
      severity: 'info',
      targetType: 'support_request',
      targetId: existing.id,
      targetLabel: existing.subject,
      details: `Support status changed from ${existing.status} to ${nextStatus}.`,
      ipAddress: getClientIp(req),
    });

    res.json({ ok: true, status: nextStatus });
  });

  router.post('/support/:id/notes', requireAdminAuth(db, 'support:write'), (req: AuthedRequest, res) => {
    const admin = req.authUser!;
    const noteText = typeof req.body?.note === 'string' ? req.body.note.trim() : '';

    if (!noteText) {
      res.status(400).json({ error: 'Internal note cannot be empty.' });
      return;
    }

    const existing = db
      .prepare('SELECT id, subject FROM support_requests WHERE id = ?')
      .get(req.params.id) as { id: string; subject: string } | undefined;

    if (!existing) {
      res.status(404).json({ error: 'Support request not found.' });
      return;
    }

    const now = new Date().toISOString();
    const noteId = generateId('note');
    db.prepare(`
      INSERT INTO support_notes (id, request_id, author_admin_id, author_name, note, created_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(noteId, existing.id, admin.id, admin.name, noteText.slice(0, 2000), now);

    db.prepare('UPDATE support_requests SET updated_at = ? WHERE id = ?').run(now, existing.id);

    recordAuditLog(db, {
      actorId: admin.id,
      actorEmail: admin.email,
      actorRole: admin.role,
      action: 'support.note_added',
      category: 'support',
      severity: 'info',
      targetType: 'support_request',
      targetId: existing.id,
      targetLabel: existing.subject,
      details: 'Internal administrator note added to support request.',
      ipAddress: getClientIp(req),
    });

    res.status(201).json({
      note: {
        id: noteId,
        request_id: existing.id,
        author_admin_id: admin.id,
        author_name: admin.name,
        note: noteText.slice(0, 2000),
        created_at: now,
      },
    });
  });

  // 8. Security, Audit Logs & Role/Permission Management
  router.get('/security', requireAdminAuth(db, 'audit:read'), (req, res) => {
    const category = typeof req.query.category === 'string' ? req.query.category : 'all';

    const auditLogs =
      category !== 'all'
        ? db
            .prepare('SELECT * FROM audit_logs WHERE category = ? ORDER BY created_at DESC LIMIT 120')
            .all(category)
        : db
            .prepare('SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 120')
            .all();

    const loginHistory = db
      .prepare(`
        SELECT * FROM audit_logs
        WHERE action LIKE '%.login.%' OR action = 'admin.bootstrap' OR action = 'admin.logout'
        ORDER BY created_at DESC
        LIMIT 80
      `)
      .all();

    const suspiciousActivity = db
      .prepare(`
        SELECT * FROM audit_logs
        WHERE severity IN ('warning', 'critical') OR category = 'security'
        ORDER BY created_at DESC
        LIMIT 80
      `)
      .all();

    const suspensionHistory = db
      .prepare(`
        SELECT * FROM audit_logs
        WHERE action IN ('user.suspend', 'user.reactivate')
        ORDER BY created_at DESC
        LIMIT 80
      `)
      .all();

    const rolesRaw = db
      .prepare('SELECT role, label, description, permissions_json, updated_at FROM role_permissions')
      .all() as {
      role: string;
      label: string;
      description: string;
      permissions_json: string;
      updated_at: string;
    }[];

    const roles = rolesRaw.map((r) => ({
      role: r.role,
      label: r.label,
      description: r.description,
      permissions: JSON.parse(r.permissions_json),
      updatedAt: r.updated_at,
    }));

    const staffAccounts = db
      .prepare(`
        SELECT id, name, email, role, status, last_active_at, created_at
        FROM users
        WHERE role IN ('super_admin', 'admin', 'support', 'auditor')
        ORDER BY created_at ASC
      `)
      .all();

    res.json({
      auditLogs,
      loginHistory,
      suspiciousActivity,
      suspensionHistory,
      roles,
      allPermissions: ALL_PERMISSIONS,
      staffAccounts,
    });
  });

  router.post('/roles/staff', requireAdminAuth(db, 'roles:manage'), (req: AuthedRequest, res) => {
    const admin = req.authUser!;
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const email =
      typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const role = req.body?.role;

    if (!name || !isValidEmail(email)) {
      res.status(400).json({ error: 'Valid staff name and email address are required.' });
      return;
    }
    if (password.length < MIN_ADMIN_PASSWORD_LENGTH) {
      res.status(400).json({
        error: `Staff password must be at least ${MIN_ADMIN_PASSWORD_LENGTH} characters long.`,
      });
      return;
    }
    if (!isAdminRole(role)) {
      res.status(400).json({ error: 'Select a valid administrator role.' });
      return;
    }

    const exists = db
      .prepare('SELECT id FROM users WHERE LOWER(email) = ?')
      .get(email) as { id: string } | undefined;
    if (exists) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }

    const { salt, hash } = hashPassword(password);
    const now = new Date().toISOString();
    const staffId = generateId('adm');

    db.prepare(`
      INSERT INTO users (
        id, name, email, avatar_url, role, status, auth_provider, is_demo,
        password_salt, password_hash, last_active_at, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, 'active', 'local', 0, ?, ?, ?, ?, ?)
    `).run(staffId, name, email, DEFAULT_AVATAR, role, salt, hash, now, now, now);

    recordAuditLog(db, {
      actorId: admin.id,
      actorEmail: admin.email,
      actorRole: admin.role,
      action: 'role.staff_created',
      category: 'role_mgmt',
      severity: 'info',
      targetType: 'user',
      targetId: staffId,
      targetLabel: `${name} (${email})`,
      details: `Created admin staff account with role "${role}".`,
      ipAddress: getClientIp(req),
    });

    res.status(201).json({
      staff: { id: staffId, name, email, role, status: 'active', created_at: now },
    });
  });

  router.patch('/roles/staff/:id', requireAdminAuth(db, 'roles:manage'), (req: AuthedRequest, res) => {
    const admin = req.authUser!;
    const targetId = req.params.id;
    const nextRole = req.body?.role;

    if (!isAdminRole(nextRole)) {
      res.status(400).json({ error: 'Invalid role selected.' });
      return;
    }

    if (targetId === admin.id) {
      res.status(400).json({ error: 'You cannot change your own active role.' });
      return;
    }

    const target = db
      .prepare('SELECT id, name, email, role FROM users WHERE id = ?')
      .get(targetId) as { id: string; name: string; email: string; role: string } | undefined;

    if (!target || !isAdminRole(target.role)) {
      res.status(404).json({ error: 'Staff administrator not found.' });
      return;
    }

    if (target.role === 'super_admin' && nextRole !== 'super_admin') {
      const superCount = db
        .prepare("SELECT COUNT(*) AS count FROM users WHERE role = 'super_admin' AND status = 'active'")
        .get() as { count: number };
      if (superCount.count <= 1) {
        res.status(400).json({ error: 'Cannot demote the last active Super Admin.' });
        return;
      }
    }

    db.prepare('UPDATE users SET role = ?, updated_at = ? WHERE id = ?').run(
      nextRole,
      new Date().toISOString(),
      targetId
    );

    recordAuditLog(db, {
      actorId: admin.id,
      actorEmail: admin.email,
      actorRole: admin.role,
      action: 'role.staff_updated',
      category: 'role_mgmt',
      severity: 'warning',
      targetType: 'user',
      targetId: target.id,
      targetLabel: `${target.name} (${target.email})`,
      details: `Updated administrator role from "${target.role}" to "${nextRole}".`,
      ipAddress: getClientIp(req),
    });

    res.json({ ok: true, role: nextRole });
  });

  router.patch('/roles/permissions/:role', requireAdminAuth(db, 'roles:manage'), (req: AuthedRequest, res) => {
    const admin = req.authUser!;
    const targetRole = req.params.role;
    const rawPermissions = req.body?.permissions;

    if (!ADMIN_ROLES.includes(targetRole as UserRole)) {
      res.status(400).json({ error: 'Unknown role.' });
      return;
    }
    if (targetRole === 'super_admin') {
      res.status(400).json({ error: 'Super Admin permissions cannot be restricted.' });
      return;
    }
    if (!Array.isArray(rawPermissions)) {
      res.status(400).json({ error: 'Expected permissions array.' });
      return;
    }

    const validSet = new Set<string>(ALL_PERMISSIONS);
    const sanitized: AdminPermission[] = Array.from(
      new Set(
        rawPermissions.filter(
          (p): p is AdminPermission => typeof p === 'string' && validSet.has(p)
        )
      )
    );

    db.prepare('UPDATE role_permissions SET permissions_json = ?, updated_at = ? WHERE role = ?').run(
      JSON.stringify(sanitized),
      new Date().toISOString(),
      targetRole
    );

    recordAuditLog(db, {
      actorId: admin.id,
      actorEmail: admin.email,
      actorRole: admin.role,
      action: 'role.permissions_updated',
      category: 'role_mgmt',
      severity: 'warning',
      targetType: 'role',
      targetId: targetRole,
      targetLabel: targetRole,
      details: `Updated permissions for role "${targetRole}" (${sanitized.length} permissions active).`,
      ipAddress: getClientIp(req),
    });

    res.json({ ok: true, permissions: sanitized });
  });

  return router;
}
