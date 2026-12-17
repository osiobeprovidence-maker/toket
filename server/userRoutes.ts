import express from 'express';
import type { DatabaseSync } from 'node:sqlite';
import {
  type AuthedRequest,
  createSession,
  extractBearerToken,
  generateId,
  getClientIp,
  hashPassword,
  hashToken,
  recordAuditLog,
  requireUserAuth,
  verifyPassword,
} from './security.ts';

const DEFAULT_AVATAR = '/src/assets/images/profile_avatar_user_1797503799438.jpg';
const MIN_PASSWORD_LENGTH = 8;

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

function inferFileFormat(mimeType?: string | null, filename?: string | null): string {
  const mime = (mimeType || '').toLowerCase();
  const name = (filename || '').toLowerCase();
  if (mime === 'application/pdf' || name.endsWith('.pdf')) return 'pdf';
  if (mime === 'image/png' || name.endsWith('.png')) return 'png';
  if (mime === 'image/webp' || name.endsWith('.webp')) return 'webp';
  if (mime === 'image/jpeg' || name.endsWith('.jpg') || name.endsWith('.jpeg')) return 'jpg';
  return 'none';
}

interface DbUserRow {
  id: string;
  name: string;
  email: string;
  avatar_url: string;
  role: string;
  status: 'active' | 'suspended';
  auth_provider: 'local' | 'google-placeholder';
  is_demo: number;
  password_salt: string;
  password_hash: string;
  suspended_reason: string | null;
}

interface DbTicketRow {
  id: string;
  user_id: string;
  event_name: string;
  event_date: string;
  event_time: string;
  venue: string;
  city: string;
  ticket_type: string;
  ticket_holder: string;
  booking_reference: string;
  cover_image_url: string | null;
  original_file_id: string | null;
  original_filename: string | null;
  file_format: string;
  mime_type: string | null;
  file_size_bytes: number;
  original_file_data_url: string | null;
  attended: number;
  is_sample: number;
  created_at: string;
  updated_at: string;
}

function mapUserToClientProfile(row: DbUserRow) {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    avatarUrl: row.avatar_url,
    isDemoAccount: Boolean(row.is_demo),
    authProvider: row.auth_provider,
  };
}

function mapTicketRowToClient(row: DbTicketRow) {
  return {
    id: row.id,
    eventName: row.event_name,
    eventDate: row.event_date,
    eventTime: row.event_time,
    venue: row.venue,
    city: row.city,
    ticketType: row.ticket_type,
    ticketHolder: row.ticket_holder,
    bookingReference: row.booking_reference,
    coverImageUrl: row.cover_image_url ?? undefined,
    originalFile:
      row.original_file_id && row.original_filename
        ? {
            id: row.original_file_id,
            name: row.original_filename,
            mimeType: row.mime_type ?? 'application/octet-stream',
            size: row.file_size_bytes,
            dataUrl: row.original_file_data_url ?? undefined,
          }
        : undefined,
    attended: Boolean(row.attended),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    isSample: Boolean(row.is_sample),
  };
}

export function createUserRouter(db: DatabaseSync): express.Router {
  const router = express.Router();
  const userAuth = requireUserAuth(db);

  router.post('/auth/register', (req, res) => {
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const email =
      typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const ip = getClientIp(req);

    if (!name) {
      res.status(400).json({ error: 'Please enter your full name.' });
      return;
    }
    if (!isValidEmail(email)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    if (password.length < MIN_PASSWORD_LENGTH) {
      res.status(400).json({
        error: `Password must be at least ${MIN_PASSWORD_LENGTH} characters long.`,
      });
      return;
    }

    const existing = db
      .prepare('SELECT id FROM users WHERE LOWER(email) = ?')
      .get(email) as { id: string } | undefined;
    if (existing) {
      res.status(409).json({
        error: 'An account with this email address already exists. Sign in instead.',
      });
      return;
    }

    const { salt, hash } = hashPassword(password);
    const now = new Date().toISOString();
    const userId = generateId('usr');

    db.prepare(`
      INSERT INTO users (
        id, name, email, avatar_url, role, status, auth_provider, is_demo,
        password_salt, password_hash, last_active_at, created_at, updated_at
      ) VALUES (?, ?, ?, ?, 'user', 'active', 'local', 0, ?, ?, ?, ?, ?)
    `).run(userId, name, email, DEFAULT_AVATAR, salt, hash, now, now, now);

    const token = createSession(db, {
      userId,
      scope: 'user',
      ipAddress: ip,
      userAgent: req.get('user-agent') ?? 'unknown',
    });

    recordAuditLog(db, {
      actorId: userId,
      actorEmail: email,
      actorRole: 'user',
      action: 'user.register',
      category: 'auth',
      severity: 'info',
      targetType: 'user',
      targetId: userId,
      targetLabel: name,
      details: 'New tocket user account registered.',
      ipAddress: ip,
    });

    const created = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as unknown as DbUserRow;
    res.status(201).json({
      token,
      profile: mapUserToClientProfile(created),
    });
  });

  router.post('/auth/signin', (req, res) => {
    const email =
      typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const ip = getClientIp(req);

    if (!isValidEmail(email)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    if (!password) {
      res.status(400).json({ error: 'Please enter your password.' });
      return;
    }

    const row = db
      .prepare('SELECT * FROM users WHERE LOWER(email) = ?')
      .get(email) as DbUserRow | undefined;

    if (!row) {
      recordAuditLog(db, {
        actorId: null,
        actorEmail: email,
        actorRole: 'user',
        action: 'user.login.failed',
        category: 'auth',
        severity: 'warning',
        targetType: 'user',
        targetId: null,
        targetLabel: email,
        details: 'Sign-in attempted with unknown email address.',
        ipAddress: ip,
      });
      res.status(401).json({ error: 'No account found with that email or password.' });
      return;
    }

    if (row.status === 'suspended') {
      recordAuditLog(db, {
        actorId: row.id,
        actorEmail: row.email,
        actorRole: row.role,
        action: 'user.login.blocked_suspended',
        category: 'security',
        severity: 'warning',
        targetType: 'user',
        targetId: row.id,
        targetLabel: row.email,
        details: 'Suspended user attempted sign-in.',
        ipAddress: ip,
      });
      res.status(403).json({
        code: 'ACCOUNT_SUSPENDED',
        error: row.suspended_reason
          ? `Account suspended: ${row.suspended_reason}`
          : 'This account has been suspended by an administrator.',
      });
      return;
    }

    if (!row.password_hash) {
      res.status(401).json({
        error:
          'This account has no password configured. Use "Continue with sample wallet" or "Continue with Google (Placeholder)", or set a password via Forgot password.',
      });
      return;
    }

    if (!verifyPassword(password, row.password_salt, row.password_hash)) {
      recordAuditLog(db, {
        actorId: row.id,
        actorEmail: row.email,
        actorRole: row.role,
        action: 'user.login.failed',
        category: 'auth',
        severity: 'warning',
        targetType: 'user',
        targetId: row.id,
        targetLabel: row.email,
        details: 'Invalid password supplied during user sign-in.',
        ipAddress: ip,
      });
      res.status(401).json({ error: 'Incorrect email address or password.' });
      return;
    }

    const now = new Date().toISOString();
    db.prepare('UPDATE users SET last_active_at = ? WHERE id = ?').run(now, row.id);

    const token = createSession(db, {
      userId: row.id,
      scope: 'user',
      ipAddress: ip,
      userAgent: req.get('user-agent') ?? 'unknown',
    });

    recordAuditLog(db, {
      actorId: row.id,
      actorEmail: row.email,
      actorRole: row.role,
      action: 'user.login.success',
      category: 'auth',
      severity: 'info',
      targetType: 'user',
      targetId: row.id,
      targetLabel: row.name,
      details: 'User signed in to personal ticket wallet.',
      ipAddress: ip,
    });

    res.json({
      token,
      profile: mapUserToClientProfile(row),
    });
  });

  router.post('/auth/demo', (req, res) => {
    const ip = getClientIp(req);
    const demo = db
      .prepare("SELECT * FROM users WHERE id = 'demo-amara'")
      .get() as DbUserRow | undefined;

    if (!demo) {
      res.status(404).json({ error: 'Sample demo wallet is not available.' });
      return;
    }
    if (demo.status === 'suspended') {
      res.status(403).json({
        code: 'ACCOUNT_SUSPENDED',
        error: 'The sample account is currently suspended by an administrator.',
      });
      return;
    }

    db.prepare('UPDATE users SET last_active_at = ? WHERE id = ?').run(
      new Date().toISOString(),
      demo.id
    );

    const token = createSession(db, {
      userId: demo.id,
      scope: 'user',
      ipAddress: ip,
      userAgent: req.get('user-agent') ?? 'unknown',
    });

    recordAuditLog(db, {
      actorId: demo.id,
      actorEmail: demo.email,
      actorRole: demo.role,
      action: 'user.login.success',
      category: 'auth',
      severity: 'info',
      targetType: 'user',
      targetId: demo.id,
      targetLabel: demo.name,
      details: 'Signed in via sample demo wallet.',
      ipAddress: ip,
    });

    res.json({ token, profile: mapUserToClientProfile(demo) });
  });

  router.post('/auth/google-placeholder', (req, res) => {
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const email =
      typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const ip = getClientIp(req);

    if (!name) {
      res.status(400).json({ error: 'Please enter a display name for the simulated profile.' });
      return;
    }
    if (!isValidEmail(email)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }

    let user = db
      .prepare('SELECT * FROM users WHERE LOWER(email) = ?')
      .get(email) as DbUserRow | undefined;

    if (user) {
      if (user.status === 'suspended') {
        res.status(403).json({
          code: 'ACCOUNT_SUSPENDED',
          error: user.suspended_reason
            ? `Account suspended: ${user.suspended_reason}`
            : 'This account has been suspended by an administrator.',
        });
        return;
      }
      if (user.role !== 'user') {
        res.status(403).json({
          error: 'Administrator accounts must sign in through the /admin console.',
        });
        return;
      }
      db.prepare('UPDATE users SET last_active_at = ? WHERE id = ?').run(
        new Date().toISOString(),
        user.id
      );
    } else {
      const now = new Date().toISOString();
      const userId = generateId('usr-gp');
      db.prepare(`
        INSERT INTO users (
          id, name, email, avatar_url, role, status, auth_provider, is_demo,
          password_salt, password_hash, last_active_at, created_at, updated_at
        ) VALUES (?, ?, ?, ?, 'user', 'active', 'google-placeholder', 0, '', '', ?, ?, ?)
      `).run(userId, name, email, DEFAULT_AVATAR, now, now, now);

      user = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as unknown as DbUserRow;
      recordAuditLog(db, {
        actorId: user.id,
        actorEmail: user.email,
        actorRole: 'user',
        action: 'user.register',
        category: 'auth',
        severity: 'info',
        targetType: 'user',
        targetId: user.id,
        targetLabel: user.name,
        details: 'Account created via frontend Google sign-in placeholder.',
        ipAddress: ip,
      });
    }

    const token = createSession(db, {
      userId: user.id,
      scope: 'user',
      ipAddress: ip,
      userAgent: req.get('user-agent') ?? 'unknown',
    });

    res.json({ token, profile: mapUserToClientProfile(user) });
  });

  router.post('/auth/reset-password-local', (req, res) => {
    const email =
      typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';
    const ip = getClientIp(req);

    if (!isValidEmail(email)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    if (newPassword.length < MIN_PASSWORD_LENGTH) {
      res.status(400).json({
        error: `Password must be at least ${MIN_PASSWORD_LENGTH} characters long.`,
      });
      return;
    }

    const user = db
      .prepare('SELECT * FROM users WHERE LOWER(email) = ?')
      .get(email) as DbUserRow | undefined;
    if (!user) {
      res.status(404).json({
        error: 'No account matches that email address.',
      });
      return;
    }
    if (user.role !== 'user') {
      recordAuditLog(db, {
        actorId: null,
        actorEmail: email,
        actorRole: 'anonymous',
        action: 'security.blocked_admin_reset',
        category: 'security',
        severity: 'critical',
        targetType: 'user',
        targetId: user.id,
        targetLabel: user.email,
        details: 'Blocked attempt to reset administrator password via public user reset endpoint.',
        ipAddress: ip,
      });
      res.status(403).json({
        error: 'Administrator accounts cannot be reset through the user self-service flow.',
      });
      return;
    }

    const { salt, hash } = hashPassword(newPassword);
    db.prepare(
      'UPDATE users SET password_salt = ?, password_hash = ?, updated_at = ? WHERE id = ?'
    ).run(salt, hash, new Date().toISOString(), user.id);

    recordAuditLog(db, {
      actorId: user.id,
      actorEmail: user.email,
      actorRole: 'user',
      action: 'user.password_reset_local',
      category: 'auth',
      severity: 'info',
      targetType: 'user',
      targetId: user.id,
      targetLabel: user.email,
      details: 'User updated password via simulated local reset flow.',
      ipAddress: ip,
    });

    res.json({ ok: true });
  });

  router.post('/auth/logout', (req, res) => {
    const rawToken = extractBearerToken(req);
    if (rawToken) {
      db.prepare('UPDATE sessions SET revoked_at = ? WHERE token_hash = ?').run(
        new Date().toISOString(),
        hashToken(rawToken)
      );
    }
    res.json({ ok: true });
  });

  router.get('/auth/me', userAuth, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    res.json({
      profile: {
        id: user.id,
        name: user.name,
        email: user.email,
        avatarUrl: user.avatarUrl,
        isDemoAccount: user.isDemoAccount,
        authProvider: user.authProvider,
      },
    });
  });

  router.patch('/auth/profile', userAuth, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const email =
      typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';

    if (!name) {
      res.status(400).json({ error: 'Name cannot be empty.' });
      return;
    }
    if (!isValidEmail(email)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }

    const conflict = db
      .prepare('SELECT id FROM users WHERE LOWER(email) = ? AND id != ?')
      .get(email, user.id) as { id: string } | undefined;
    if (conflict) {
      res.status(409).json({ error: 'Another account already uses that email address.' });
      return;
    }

    db.prepare('UPDATE users SET name = ?, email = ?, updated_at = ? WHERE id = ?').run(
      name,
      email,
      new Date().toISOString(),
      user.id
    );

    const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(user.id) as unknown as DbUserRow;
    res.json({ profile: mapUserToClientProfile(updated) });
  });

  router.post('/auth/change-password', userAuth, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const currentPassword =
      typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
    const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';

    if (newPassword.length < MIN_PASSWORD_LENGTH) {
      res.status(400).json({
        error: `New password must be at least ${MIN_PASSWORD_LENGTH} characters long.`,
      });
      return;
    }

    const row = db.prepare('SELECT * FROM users WHERE id = ?').get(user.id) as unknown as DbUserRow;
    if (row.password_hash && !verifyPassword(currentPassword, row.password_salt, row.password_hash)) {
      res.status(400).json({ error: 'Current password is incorrect.' });
      return;
    }

    const { salt, hash } = hashPassword(newPassword);
    db.prepare(
      'UPDATE users SET password_salt = ?, password_hash = ?, updated_at = ? WHERE id = ?'
    ).run(salt, hash, new Date().toISOString(), user.id);

    res.json({ ok: true });
  });

  router.delete('/auth/account', userAuth, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const ip = getClientIp(req);

    if (user.role !== 'user') {
      res.status(403).json({
        error: 'Administrator accounts cannot be self-deleted from the consumer wallet.',
      });
      return;
    }

    db.prepare('DELETE FROM users WHERE id = ?').run(user.id);
    recordAuditLog(db, {
      actorId: user.id,
      actorEmail: user.email,
      actorRole: 'user',
      action: 'user.self_delete',
      category: 'user_mgmt',
      severity: 'info',
      targetType: 'user',
      targetId: user.id,
      targetLabel: user.email,
      details: 'User deleted their own account and associated wallet tickets.',
      ipAddress: ip,
    });

    res.json({ ok: true });
  });

  // User ticket operations
  router.get('/tickets', userAuth, (req: AuthedRequest, res) => {
    const rows = db
      .prepare(
        "SELECT * FROM tickets WHERE user_id = ? AND upload_status = 'success' ORDER BY created_at DESC"
      )
      .all(req.authUser!.id) as unknown as DbTicketRow[];
    res.json({ tickets: rows.map(mapTicketRowToClient) });
  });

  router.post('/tickets', userAuth, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const body = req.body ?? {};
    const id = typeof body.id === 'string' && body.id.trim() ? body.id.trim() : generateId('tkt');
    const eventName = typeof body.eventName === 'string' ? body.eventName.trim() : '';
    const eventDate = typeof body.eventDate === 'string' ? body.eventDate.trim() : '';
    const eventTime = typeof body.eventTime === 'string' ? body.eventTime.trim() : '';
    const venue = typeof body.venue === 'string' ? body.venue.trim() : '';
    const city = typeof body.city === 'string' ? body.city.trim() : '';
    const ticketType = typeof body.ticketType === 'string' ? body.ticketType.trim() : '';
    const ticketHolder = typeof body.ticketHolder === 'string' ? body.ticketHolder.trim() : '';
    const bookingReference =
      typeof body.bookingReference === 'string' ? body.bookingReference.trim() : '';

    if (!eventName || !eventDate || !venue) {
      res.status(400).json({ error: 'Missing required ticket fields.' });
      return;
    }

    const file = body.originalFile;
    const fileId = file && typeof file.id === 'string' ? file.id : null;
    const fileName = file && typeof file.name === 'string' ? file.name : null;
    const mimeType = file && typeof file.mimeType === 'string' ? file.mimeType : null;
    const fileSize =
      file && typeof file.size === 'number' && Number.isFinite(file.size) ? Math.max(0, Math.round(file.size)) : 0;
    const dataUrl =
      file && typeof file.dataUrl === 'string' && file.dataUrl.length <= 2_500_000
        ? file.dataUrl
        : null;
    const fileFormat = file ? inferFileFormat(mimeType, fileName) : 'none';
    const extractionStatus = file ? 'completed' : 'not_applicable';
    const now = new Date().toISOString();

    db.prepare(`
      INSERT OR REPLACE INTO tickets (
        id, user_id, event_name, event_date, event_time, venue, city,
        ticket_type, ticket_holder, booking_reference, cover_image_url,
        original_file_id, original_filename, file_format, mime_type,
        file_size_bytes, original_file_data_url, upload_status,
        extraction_status, failure_reason, error_code, attended, is_sample,
        created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'success', ?, NULL, NULL, ?, ?, ?, ?)
    `).run(
      id,
      user.id,
      eventName,
      eventDate,
      eventTime,
      venue,
      city,
      ticketType,
      ticketHolder,
      bookingReference,
      typeof body.coverImageUrl === 'string' ? body.coverImageUrl : null,
      fileId,
      fileName,
      fileFormat,
      mimeType,
      fileSize,
      dataUrl,
      extractionStatus,
      body.attended ? 1 : 0,
      body.isSample ? 1 : 0,
      typeof body.createdAt === 'string' ? body.createdAt : now,
      now
    );

    const saved = db.prepare('SELECT * FROM tickets WHERE id = ?').get(id) as unknown as DbTicketRow;
    res.status(201).json({ ticket: mapTicketRowToClient(saved) });
  });

  router.post('/tickets/report-failure', userAuth, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const filename =
      typeof req.body?.filename === 'string' ? req.body.filename.slice(0, 180) : 'unknown-file';
    const mimeType =
      typeof req.body?.mimeType === 'string' ? req.body.mimeType.slice(0, 80) : null;
    const fileSize =
      typeof req.body?.size === 'number' && Number.isFinite(req.body.size)
        ? Math.max(0, Math.round(req.body.size))
        : 0;
    const reason =
      typeof req.body?.reason === 'string'
        ? req.body.reason.slice(0, 400)
        : 'Client upload validation failed.';
    const errorCode =
      typeof req.body?.errorCode === 'string' ? req.body.errorCode.slice(0, 64) : 'UPLOAD_VALIDATION_FAILED';
    const now = new Date().toISOString();
    const id = generateId('tkt-fail');

    db.prepare(`
      INSERT INTO tickets (
        id, user_id, event_name, event_date, event_time, venue, city,
        ticket_type, ticket_holder, booking_reference, cover_image_url,
        original_file_id, original_filename, file_format, mime_type,
        file_size_bytes, original_file_data_url, upload_status,
        extraction_status, failure_reason, error_code, attended, is_sample,
        created_at, updated_at
      ) VALUES (?, ?, ?, ?, '00:00', 'Pending', '', 'Upload Error', ?, 'N/A', NULL, ?, ?, ?, ?, ?, NULL, 'failed', 'failed', ?, ?, 0, 0, ?, ?)
    `).run(
      id,
      user.id,
      `Failed upload: ${filename}`,
      now.slice(0, 10),
      user.name,
      generateId('file-err'),
      filename,
      inferFileFormat(mimeType, filename),
      mimeType,
      fileSize,
      reason,
      errorCode,
      now,
      now
    );

    res.status(201).json({ ok: true, id });
  });

  router.patch('/tickets/:id', userAuth, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const existing = db
      .prepare('SELECT * FROM tickets WHERE id = ? AND user_id = ?')
      .get(req.params.id, user.id) as DbTicketRow | undefined;

    if (!existing) {
      res.status(404).json({ error: 'Ticket not found.' });
      return;
    }

    const body = req.body ?? {};
    const file = body.originalFile;
    const fileId = file && typeof file.id === 'string' ? file.id : existing.original_file_id;
    const fileName = file && typeof file.name === 'string' ? file.name : existing.original_filename;
    const mimeType = file && typeof file.mimeType === 'string' ? file.mimeType : existing.mime_type;
    const fileSize =
      file && typeof file.size === 'number' ? Math.max(0, Math.round(file.size)) : existing.file_size_bytes;
    const dataUrl =
      file === null
        ? null
        : file && typeof file.dataUrl === 'string' && file.dataUrl.length <= 2_500_000
          ? file.dataUrl
          : existing.original_file_data_url;
    const fileFormat = file === null ? 'none' : file ? inferFileFormat(mimeType, fileName) : existing.file_format;
    const now = new Date().toISOString();

    db.prepare(`
      UPDATE tickets
      SET event_name = ?, event_date = ?, event_time = ?, venue = ?, city = ?,
          ticket_type = ?, ticket_holder = ?, booking_reference = ?,
          original_file_id = ?, original_filename = ?, file_format = ?,
          mime_type = ?, file_size_bytes = ?, original_file_data_url = ?,
          attended = ?, updated_at = ?
      WHERE id = ? AND user_id = ?
    `).run(
      typeof body.eventName === 'string' ? body.eventName.trim() : existing.event_name,
      typeof body.eventDate === 'string' ? body.eventDate : existing.event_date,
      typeof body.eventTime === 'string' ? body.eventTime : existing.event_time,
      typeof body.venue === 'string' ? body.venue.trim() : existing.venue,
      typeof body.city === 'string' ? body.city.trim() : existing.city,
      typeof body.ticketType === 'string' ? body.ticketType.trim() : existing.ticket_type,
      typeof body.ticketHolder === 'string' ? body.ticketHolder.trim() : existing.ticket_holder,
      typeof body.bookingReference === 'string'
        ? body.bookingReference.trim()
        : existing.booking_reference,
      file === null ? null : fileId,
      file === null ? null : fileName,
      fileFormat,
      file === null ? null : mimeType,
      file === null ? 0 : fileSize,
      dataUrl,
      typeof body.attended === 'boolean' ? (body.attended ? 1 : 0) : existing.attended,
      now,
      existing.id,
      user.id
    );

    const updated = db.prepare('SELECT * FROM tickets WHERE id = ?').get(existing.id) as unknown as DbTicketRow;
    res.json({ ticket: mapTicketRowToClient(updated) });
  });

  router.delete('/tickets/:id', userAuth, (req: AuthedRequest, res) => {
    const result = db
      .prepare('DELETE FROM tickets WHERE id = ? AND user_id = ?')
      .run(req.params.id, req.authUser!.id);
    if (result.changes === 0) {
      res.status(404).json({ error: 'Ticket not found.' });
      return;
    }
    res.json({ ok: true });
  });

  // Consumer support requests
  router.get('/support/my-requests', userAuth, (req: AuthedRequest, res) => {
    const rows = db
      .prepare(
        'SELECT id, subject, category, status, priority, created_at, updated_at, resolved_at FROM support_requests WHERE user_id = ? ORDER BY created_at DESC'
      )
      .all(req.authUser!.id);
    res.json({ requests: rows });
  });

  router.post('/support/requests', userAuth, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const subject = typeof req.body?.subject === 'string' ? req.body.subject.trim() : '';
    const description =
      typeof req.body?.description === 'string' ? req.body.description.trim() : '';
    const category = typeof req.body?.category === 'string' ? req.body.category : 'other';
    const allowedCategories = new Set([
      'upload_issue',
      'account_access',
      'file_retrieval',
      'privacy',
      'other',
    ]);

    if (!subject || !description) {
      res.status(400).json({ error: 'Please enter both a subject and description.' });
      return;
    }

    const id = generateId('sup');
    const now = new Date().toISOString();
    db.prepare(`
      INSERT INTO support_requests (
        id, user_id, requester_name, requester_email, subject, category,
        description, status, priority, related_ticket_id, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 'open', 'normal', ?, ?, ?)
    `).run(
      id,
      user.id,
      user.name,
      user.email,
      subject.slice(0, 160),
      allowedCategories.has(category) ? category : 'other',
      description.slice(0, 2000),
      typeof req.body?.relatedTicketId === 'string' ? req.body.relatedTicketId.slice(0, 80) : null,
      now,
      now
    );

    res.status(201).json({
      request: {
        id,
        subject,
        status: 'open',
        created_at: now,
      },
    });
  });

  return router;
}
