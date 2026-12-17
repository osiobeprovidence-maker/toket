import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import {
  ADMIN_ROLES,
  type AdminPermission,
  ALL_PERMISSIONS,
  type UserRole,
} from './db.ts';

export interface AuthenticatedSessionUser {
  id: string;
  name: string;
  email: string;
  avatarUrl: string;
  role: UserRole;
  status: 'active' | 'suspended';
  authProvider: 'local' | 'google-placeholder';
  isDemoAccount: boolean;
  permissions: AdminPermission[];
  sessionId: string;
}

export interface AuthedRequest extends Request {
  authUser?: AuthenticatedSessionUser;
  rawToken?: string;
}

export function generateId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${crypto.randomBytes(4).toString('hex')}`;
}

export function hashPassword(password: string): { salt: string; hash: string } {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return { salt, hash: derived };
}

export function verifyPassword(password: string, salt: string, expectedHash: string): boolean {
  if (!salt || !expectedHash) return false;
  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const expected = Buffer.from(expectedHash, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

export function safeEqualStrings(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function hashToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

export function generateBearerToken(): { rawToken: string; tokenHash: string } {
  const rawToken = crypto.randomBytes(32).toString('hex');
  return { rawToken, tokenHash: hashToken(rawToken) };
}

export function getClientIp(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim().slice(0, 64);
  }
  return (req.ip || req.socket.remoteAddress || 'unknown').slice(0, 64);
}

export function getPermissionsForRole(db: DatabaseSync, role: UserRole): AdminPermission[] {
  if (role === 'user') return [];
  const row = db
    .prepare('SELECT permissions_json FROM role_permissions WHERE role = ?')
    .get(role) as { permissions_json: string } | undefined;
  if (!row) return [];
  try {
    const parsed = JSON.parse(row.permissions_json);
    if (!Array.isArray(parsed)) return [];
    const allowedSet = new Set<string>(ALL_PERMISSIONS);
    return parsed.filter((p): p is AdminPermission => typeof p === 'string' && allowedSet.has(p));
  } catch {
    return [];
  }
}

export function isAdminRole(role: string): role is Exclude<UserRole, 'user'> {
  return (ADMIN_ROLES as readonly string[]).includes(role);
}

export function recordAuditLog(
  db: DatabaseSync,
  params: {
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
  }
): void {
  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO audit_logs (
      id, actor_id, actor_email, actor_role, action, category, severity,
      target_type, target_id, target_label, details, ip_address, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    generateId('aud'),
    params.actorId,
    params.actorEmail,
    params.actorRole,
    params.action,
    params.category,
    params.severity ?? 'info',
    params.targetType ?? null,
    params.targetId ?? null,
    params.targetLabel ?? null,
    params.details,
    params.ipAddress,
    now
  );
}

export function createSession(
  db: DatabaseSync,
  params: {
    userId: string;
    scope: 'user' | 'admin';
    ipAddress: string;
    userAgent: string;
    ttlHours?: number;
  }
): string {
  const { rawToken, tokenHash } = generateBearerToken();
  const now = new Date();
  const expiresAt = new Date(
    now.getTime() + (params.ttlHours ?? (params.scope === 'admin' ? 8 : 24 * 14)) * 3600 * 1000
  );

  db.prepare(`
    INSERT INTO sessions (id, user_id, token_hash, scope, ip_address, user_agent, created_at, expires_at, revoked_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, NULL)
  `).run(
    generateId('ses'),
    params.userId,
    tokenHash,
    params.scope,
    params.ipAddress,
    params.userAgent.slice(0, 240),
    now.toISOString(),
    expiresAt.toISOString()
  );

  return rawToken;
}

export function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  const token = header.slice('Bearer '.length).trim();
  return token.length > 0 ? token : null;
}

interface SessionUserRow {
  session_id: string;
  scope: string;
  expires_at: string;
  revoked_at: string | null;
  id: string;
  name: string;
  email: string;
  avatar_url: string;
  role: UserRole;
  status: 'active' | 'suspended';
  auth_provider: 'local' | 'google-placeholder';
  is_demo: number;
}

function lookupSession(db: DatabaseSync, rawToken: string): SessionUserRow | undefined {
  const tokenHash = hashToken(rawToken);
  return db
    .prepare(`
      SELECT
        s.id AS session_id,
        s.scope,
        s.expires_at,
        s.revoked_at,
        u.id,
        u.name,
        u.email,
        u.avatar_url,
        u.role,
        u.status,
        u.auth_provider,
        u.is_demo
      FROM sessions s
      JOIN users u ON u.id = s.user_id
      WHERE s.token_hash = ?
    `)
    .get(tokenHash) as unknown as SessionUserRow | undefined;
}

export function requireUserAuth(db: DatabaseSync) {
  return (req: AuthedRequest, res: Response, next: NextFunction): void => {
    const rawToken = extractBearerToken(req);
    if (!rawToken) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }

    const row = lookupSession(db, rawToken);
    if (!row || row.revoked_at || row.expires_at <= new Date().toISOString()) {
      res.status(401).json({ error: 'Session is invalid or expired.' });
      return;
    }

    if (row.status === 'suspended') {
      res.status(403).json({
        code: 'ACCOUNT_SUSPENDED',
        error: 'This account has been suspended by an administrator.',
      });
      return;
    }

    db.prepare('UPDATE users SET last_active_at = ? WHERE id = ?').run(
      new Date().toISOString(),
      row.id
    );

    req.rawToken = rawToken;
    req.authUser = {
      id: row.id,
      name: row.name,
      email: row.email,
      avatarUrl: row.avatar_url,
      role: row.role,
      status: row.status,
      authProvider: row.auth_provider,
      isDemoAccount: Boolean(row.is_demo),
      permissions: getPermissionsForRole(db, row.role),
      sessionId: row.session_id,
    };
    next();
  };
}

export function requireAdminAuth(db: DatabaseSync, requiredPermission?: AdminPermission) {
  return (req: AuthedRequest, res: Response, next: NextFunction): void => {
    const rawToken = extractBearerToken(req);
    const ip = getClientIp(req);

    if (!rawToken) {
      res.status(401).json({ error: 'Administrator authentication required.' });
      return;
    }

    const row = lookupSession(db, rawToken);
    if (!row || row.revoked_at || row.expires_at <= new Date().toISOString()) {
      res.status(401).json({ error: 'Administrator session is invalid or expired.' });
      return;
    }

    // Explicitly block non-admin tokens or standard user-scoped sessions from accessing /api/admin/*
    if (row.scope !== 'admin' || !isAdminRole(row.role)) {
      recordAuditLog(db, {
        actorId: row.id,
        actorEmail: row.email,
        actorRole: row.role,
        action: 'security.unauthorized_access',
        category: 'security',
        severity: 'critical',
        targetType: 'route',
        targetId: req.originalUrl,
        targetLabel: req.method,
        details: `Non-admin account attempted to access protected admin endpoint (${req.method} ${req.originalUrl}).`,
        ipAddress: ip,
      });
      res.status(403).json({ error: 'Forbidden: Administrator role required.' });
      return;
    }

    if (row.status === 'suspended') {
      res.status(403).json({ error: 'Administrator account is suspended.' });
      return;
    }

    const permissions = getPermissionsForRole(db, row.role);
    if (requiredPermission && !permissions.includes(requiredPermission)) {
      recordAuditLog(db, {
        actorId: row.id,
        actorEmail: row.email,
        actorRole: row.role,
        action: 'security.permission_denied',
        category: 'security',
        severity: 'warning',
        targetType: 'permission',
        targetId: requiredPermission,
        targetLabel: req.originalUrl,
        details: `Admin role "${row.role}" lacked required permission "${requiredPermission}".`,
        ipAddress: ip,
      });
      res.status(403).json({ error: `Forbidden: Missing permission ${requiredPermission}.` });
      return;
    }

    db.prepare('UPDATE users SET last_active_at = ? WHERE id = ?').run(
      new Date().toISOString(),
      row.id
    );

    req.rawToken = rawToken;
    req.authUser = {
      id: row.id,
      name: row.name,
      email: row.email,
      avatarUrl: row.avatar_url,
      role: row.role,
      status: row.status,
      authProvider: row.auth_provider,
      isDemoAccount: Boolean(row.is_demo),
      permissions,
      sessionId: row.session_id,
    };
    next();
  };
}

// Track recent failed admin login attempts in memory for suspicious activity alerting
const failedAdminAttempts = new Map<string, number[]>();

export function trackFailedAdminAttempt(
  db: DatabaseSync,
  email: string,
  ipAddress: string,
  reason: string
): void {
  const now = Date.now();
  const windowMs = 15 * 60 * 1000;
  const key = `${ipAddress}:${email.toLowerCase()}`;
  const history = (failedAdminAttempts.get(key) ?? []).filter((ts) => now - ts < windowMs);
  history.push(now);
  failedAdminAttempts.set(key, history);

  recordAuditLog(db, {
    actorId: null,
    actorEmail: email || 'unknown',
    actorRole: 'anonymous',
    action: 'admin.login.failed',
    category: 'auth',
    severity: history.length >= 3 ? 'critical' : 'warning',
    targetType: 'admin_auth',
    targetId: email || 'unknown',
    targetLabel: ipAddress,
    details: reason,
    ipAddress,
  });

  if (history.length >= 4) {
    recordAuditLog(db, {
      actorId: null,
      actorEmail: email || 'unknown',
      actorRole: 'anonymous',
      action: 'security.suspicious_activity',
      category: 'security',
      severity: 'critical',
      targetType: 'ip_address',
      targetId: ipAddress,
      targetLabel: email || 'unknown',
      details: `Detected ${history.length} failed administrator login attempts within 15 minutes from ${ipAddress}.`,
      ipAddress,
    });
  }
}

export function clearFailedAdminAttempts(email: string, ipAddress: string): void {
  failedAdminAttempts.delete(`${ipAddress}:${email.toLowerCase()}`);
}
