import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

export type UserRole = 'user' | 'support' | 'admin' | 'super_admin' | 'auditor';
export type AccountStatus = 'active' | 'suspended';

export const ADMIN_ROLES: readonly UserRole[] = [
  'super_admin',
  'admin',
  'support',
  'auditor',
] as const;

export const ALL_PERMISSIONS = [
  'overview:read',
  'users:read',
  'users:write',
  'users:delete',
  'tickets:read',
  'storage:read',
  'analytics:read',
  'support:read',
  'support:write',
  'audit:read',
  'roles:manage',
] as const;

export type AdminPermission = (typeof ALL_PERMISSIONS)[number];

const DEFAULT_ROLE_DEFINITIONS: {
  role: Exclude<UserRole, 'user'>;
  label: string;
  description: string;
  permissions: AdminPermission[];
}[] = [
  {
    role: 'super_admin',
    label: 'Super Admin',
    description: 'Full platform control including role and permission management.',
    permissions: [...ALL_PERMISSIONS],
  },
  {
    role: 'admin',
    label: 'Operations Admin',
    description: 'Manage users, investigate ticket uploads, resolve support, and view audit logs.',
    permissions: [
      'overview:read',
      'users:read',
      'users:write',
      'users:delete',
      'tickets:read',
      'storage:read',
      'analytics:read',
      'support:read',
      'support:write',
      'audit:read',
    ],
  },
  {
    role: 'support',
    label: 'Support Specialist',
    description: 'Manage user support requests, inspect failed upload metadata, and view user summaries.',
    permissions: [
      'overview:read',
      'users:read',
      'tickets:read',
      'support:read',
      'support:write',
    ],
  },
  {
    role: 'auditor',
    label: 'Security & Compliance Auditor',
    description: 'Read-only visibility into analytics, storage metrics, and security audit logs.',
    permissions: [
      'overview:read',
      'users:read',
      'tickets:read',
      'storage:read',
      'analytics:read',
      'audit:read',
    ],
  },
];

function isoDaysAgo(daysAgo: number, hourOffset = 14): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - daysAgo);
  d.setUTCHours(hourOffset, 15, 0, 0);
  return d.toISOString();
}

function dateDaysFromNow(daysOffset: number): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + daysOffset);
  return d.toISOString().slice(0, 10);
}

export function initDatabase(dbPath?: string): DatabaseSync {
  const resolvedPath =
    dbPath ??
    process.env.ENTRY_DB_PATH ??
    path.resolve(process.cwd(), '.data', 'entry.db');

  if (resolvedPath !== ':memory:') {
    fs.mkdirSync(path.dirname(resolvedPath), { recursive: true });
  }

  const db = new DatabaseSync(resolvedPath);
  db.exec('PRAGMA foreign_keys = ON;');
  if (resolvedPath !== ':memory:') {
    db.exec('PRAGMA journal_mode = WAL;');
  }

  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      avatar_url TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'user',
      status TEXT NOT NULL DEFAULT 'active',
      auth_provider TEXT NOT NULL DEFAULT 'local',
      is_demo INTEGER NOT NULL DEFAULT 0,
      password_salt TEXT NOT NULL DEFAULT '',
      password_hash TEXT NOT NULL DEFAULT '',
      suspended_at TEXT,
      suspended_reason TEXT,
      last_active_at TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sessions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      token_hash TEXT NOT NULL UNIQUE,
      scope TEXT NOT NULL,
      ip_address TEXT NOT NULL,
      user_agent TEXT NOT NULL,
      created_at TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      revoked_at TEXT
    );

    CREATE TABLE IF NOT EXISTS tickets (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      event_name TEXT NOT NULL,
      event_date TEXT NOT NULL,
      event_time TEXT NOT NULL,
      venue TEXT NOT NULL,
      city TEXT NOT NULL,
      ticket_type TEXT NOT NULL,
      ticket_holder TEXT NOT NULL,
      booking_reference TEXT NOT NULL,
      cover_image_url TEXT,
      original_file_id TEXT,
      original_filename TEXT,
      file_format TEXT NOT NULL DEFAULT 'none',
      mime_type TEXT,
      file_size_bytes INTEGER NOT NULL DEFAULT 0,
      original_file_data_url TEXT,
      upload_status TEXT NOT NULL DEFAULT 'success',
      extraction_status TEXT NOT NULL DEFAULT 'not_applicable',
      failure_reason TEXT,
      error_code TEXT,
      attended INTEGER NOT NULL DEFAULT 0,
      is_sample INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS support_requests (
      id TEXT PRIMARY KEY,
      user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      requester_name TEXT NOT NULL,
      requester_email TEXT NOT NULL,
      subject TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'other',
      description TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'open',
      priority TEXT NOT NULL DEFAULT 'normal',
      assigned_admin_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      related_ticket_id TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      resolved_at TEXT
    );

    CREATE TABLE IF NOT EXISTS support_notes (
      id TEXT PRIMARY KEY,
      request_id TEXT NOT NULL REFERENCES support_requests(id) ON DELETE CASCADE,
      author_admin_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      author_name TEXT NOT NULL,
      note TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id TEXT PRIMARY KEY,
      actor_id TEXT,
      actor_email TEXT NOT NULL,
      actor_role TEXT NOT NULL,
      action TEXT NOT NULL,
      category TEXT NOT NULL,
      severity TEXT NOT NULL DEFAULT 'info',
      target_type TEXT,
      target_id TEXT,
      target_label TEXT,
      details TEXT NOT NULL,
      ip_address TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS role_permissions (
      role TEXT PRIMARY KEY,
      label TEXT NOT NULL,
      description TEXT NOT NULL,
      permissions_json TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_tickets_user_id ON tickets(user_id);
    CREATE INDEX IF NOT EXISTS idx_tickets_created_at ON tickets(created_at);
    CREATE INDEX IF NOT EXISTS idx_tickets_upload_status ON tickets(upload_status);
    CREATE INDEX IF NOT EXISTS idx_sessions_token_hash ON sessions(token_hash);
    CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON audit_logs(created_at);
    CREATE INDEX IF NOT EXISTS idx_support_requests_status ON support_requests(status);

    CREATE TABLE IF NOT EXISTS waitlist_registrations (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      phone TEXT,
      referral_code TEXT,
      referred_by TEXT,
      status TEXT NOT NULL DEFAULT 'pending',
      queue_position INTEGER NOT NULL DEFAULT 0,
      invitation_code TEXT,
      invited_at TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS invitations (
      id TEXT PRIMARY KEY,
      code TEXT NOT NULL UNIQUE,
      email TEXT,
      status TEXT NOT NULL DEFAULT 'pending',
      created_by TEXT,
      created_at TEXT NOT NULL,
      expires_at TEXT,
      redeemed_at TEXT,
      redeemed_by TEXT
    );

    CREATE INDEX IF NOT EXISTS idx_waitlist_email ON waitlist_registrations(email);
    CREATE INDEX IF NOT EXISTS idx_waitlist_status ON waitlist_registrations(status);
    CREATE INDEX IF NOT EXISTS idx_invitations_code ON invitations(code);
    CREATE INDEX IF NOT EXISTS idx_invitations_status ON invitations(status);
  `);

  seedRoleDefinitions(db);
  if (process.env.ENTRY_SKIP_SEED !== 'true') {
    seedInitialPlatformData(db);
  }

  return db;
}

function seedRoleDefinitions(db: DatabaseSync): void {
  const now = new Date().toISOString();
  const upsert = db.prepare(`
    INSERT OR IGNORE INTO role_permissions (role, label, description, permissions_json, updated_at)
    VALUES (?, ?, ?, ?, ?)
  `);
  for (const def of DEFAULT_ROLE_DEFINITIONS) {
    upsert.run(def.role, def.label, def.description, JSON.stringify(def.permissions), now);
  }
}

function seedInitialPlatformData(db: DatabaseSync): void {
  const row = db.prepare('SELECT COUNT(*) AS count FROM users').get() as { count: number };
  if (row.count > 0) return;

  const defaultAvatar = '/src/assets/images/profile_avatar_user_1797503799438.jpg';

  const insertUser = db.prepare(`
    INSERT INTO users (
      id, name, email, avatar_url, role, status, auth_provider, is_demo,
      password_salt, password_hash, suspended_at, suspended_reason,
      last_active_at, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, '', '', ?, ?, ?, ?, ?)
  `);

  const seededUsers = [
    {
      id: 'demo-amara',
      name: 'Amara Okafor',
      email: 'amara.okafor@example.com',
      status: 'active',
      provider: 'local',
      isDemo: 1,
      suspendedAt: null,
      suspendedReason: null,
      lastActive: isoDaysAgo(0, 10),
      created: isoDaysAgo(28, 9),
    },
    {
      id: 'usr-chidi-nwosu',
      name: 'Chidi Nwosu',
      email: 'chidi.nwosu@example.com',
      status: 'active',
      provider: 'local',
      isDemo: 0,
      suspendedAt: null,
      suspendedReason: null,
      lastActive: isoDaysAgo(0, 12),
      created: isoDaysAgo(24, 15),
    },
    {
      id: 'usr-maya-lin',
      name: 'Maya Lin',
      email: 'maya.lin@example.com',
      status: 'active',
      provider: 'google-placeholder',
      isDemo: 0,
      suspendedAt: null,
      suspendedReason: null,
      lastActive: isoDaysAgo(0, 15),
      created: isoDaysAgo(18, 11),
    },
    {
      id: 'usr-tunde-bakare',
      name: 'Tunde Bakare',
      email: 'tunde.bakare@example.com',
      status: 'active',
      provider: 'local',
      isDemo: 0,
      suspendedAt: null,
      suspendedReason: null,
      lastActive: isoDaysAgo(1, 18),
      created: isoDaysAgo(14, 16),
    },
    {
      id: 'usr-sofia-mendez',
      name: 'Sofia Mendez',
      email: 'sofia.mendez@example.com',
      status: 'active',
      provider: 'google-placeholder',
      isDemo: 0,
      suspendedAt: null,
      suspendedReason: null,
      lastActive: isoDaysAgo(2, 9),
      created: isoDaysAgo(9, 13),
    },
    {
      id: 'usr-david-kim',
      name: 'David Kim',
      email: 'david.kim@example.com',
      status: 'suspended',
      provider: 'local',
      isDemo: 0,
      suspendedAt: isoDaysAgo(3, 17),
      suspendedReason: 'Repeated automated upload abuse flagged during diagnostics review.',
      lastActive: isoDaysAgo(3, 16),
      created: isoDaysAgo(7, 10),
    },
    {
      id: 'usr-elena-vance',
      name: 'Elena Vance',
      email: 'elena.vance@example.com',
      status: 'active',
      provider: 'local',
      isDemo: 0,
      suspendedAt: null,
      suspendedReason: null,
      lastActive: isoDaysAgo(0, 8),
      created: isoDaysAgo(1, 19),
    },
    {
      id: 'usr-noah-patel',
      name: 'Noah Patel',
      email: 'noah.patel@example.com',
      status: 'active',
      provider: 'google-placeholder',
      isDemo: 0,
      suspendedAt: null,
      suspendedReason: null,
      lastActive: isoDaysAgo(0, 16),
      created: isoDaysAgo(0, 11),
    },
  ];

  for (const u of seededUsers) {
    insertUser.run(
      u.id,
      u.name,
      u.email,
      defaultAvatar,
      'user',
      u.status,
      u.provider,
      u.isDemo,
      u.suspendedAt,
      u.suspendedReason,
      u.lastActive,
      u.created,
      u.lastActive
    );
  }

  const insertTicket = db.prepare(`
    INSERT INTO tickets (
      id, user_id, event_name, event_date, event_time, venue, city,
      ticket_type, ticket_holder, booking_reference, cover_image_url,
      original_file_id, original_filename, file_format, mime_type,
      file_size_bytes, original_file_data_url, upload_status,
      extraction_status, failure_reason, error_code, attended, is_sample,
      created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const seededTickets = [
    {
      id: 'sample-afrobeats-live',
      userId: 'demo-amara',
      eventName: 'Afrobeats Live',
      eventDate: dateDaysFromNow(14),
      eventTime: '20:00',
      venue: 'Eko Convention Centre',
      city: 'Lagos',
      ticketType: 'VIP Access',
      holder: 'Amara Okafor',
      ref: 'ENT-ABL-8492',
      cover: '/src/assets/images/event_afrobeats_live_1797503800488.jpg',
      fileId: 'file-abl-8492',
      filename: 'afrobeats-live-vip.pdf',
      format: 'pdf',
      mime: 'application/pdf',
      size: 428_400,
      uploadStatus: 'success',
      extractionStatus: 'completed',
      failureReason: null,
      errorCode: null,
      attended: 0,
      isSample: 1,
      createdAt: isoDaysAgo(27, 10),
    },
    {
      id: 'sample-lagos-festival',
      userId: 'demo-amara',
      eventName: 'Lagos Music Festival',
      eventDate: dateDaysFromNow(36),
      eventTime: '16:30',
      venue: 'Landmark Beachfront',
      city: 'Lagos',
      ticketType: 'General Admission',
      holder: 'Amara Okafor',
      ref: 'ENT-LMF-3019',
      cover: '/src/assets/images/event_lagos_festival_1797503800768.jpg',
      fileId: 'file-lmf-3019',
      filename: 'lagos-music-fest-pass.png',
      format: 'png',
      mime: 'image/png',
      size: 612_000,
      uploadStatus: 'success',
      extractionStatus: 'completed',
      failureReason: null,
      errorCode: null,
      attended: 0,
      isSample: 1,
      createdAt: isoDaysAgo(21, 14),
    },
    {
      id: 'sample-culture-party',
      userId: 'demo-amara',
      eventName: 'The Culture Party',
      eventDate: dateDaysFromNow(-42),
      eventTime: '21:00',
      venue: 'Skyline Terrace',
      city: 'Lagos',
      ticketType: 'Early Bird',
      holder: 'Amara Okafor',
      ref: 'ENT-TCP-4410',
      cover: '/src/assets/images/event_culture_party_1797503800217.jpg',
      fileId: 'file-tcp-4410',
      filename: 'culture-party-entry.jpg',
      format: 'jpg',
      mime: 'image/jpeg',
      size: 389_200,
      uploadStatus: 'success',
      extractionStatus: 'partial',
      failureReason: null,
      errorCode: null,
      attended: 1,
      isSample: 1,
      createdAt: isoDaysAgo(20, 12),
    },
    {
      id: 'sample-december-experience',
      userId: 'demo-amara',
      eventName: 'December Experience',
      eventDate: dateDaysFromNow(-110),
      eventTime: '19:30',
      venue: 'Warehouse Nine',
      city: 'Victoria Island',
      ticketType: 'Standard Entry',
      holder: 'Amara Okafor',
      ref: 'ENT-DEX-7721',
      cover: '/src/assets/images/event_december_experience_1797503799710.jpg',
      fileId: null,
      filename: null,
      format: 'none',
      mime: null,
      size: 0,
      uploadStatus: 'success',
      extractionStatus: 'not_applicable',
      failureReason: null,
      errorCode: null,
      attended: 0,
      isSample: 1,
      createdAt: isoDaysAgo(19, 17),
    },
    {
      id: 'tkt-chidi-eurostar',
      userId: 'usr-chidi-nwosu',
      eventName: 'London to Paris Rail',
      eventDate: dateDaysFromNow(9),
      eventTime: '08:30',
      venue: 'St Pancras International',
      city: 'London',
      ticketType: 'Standard Premier',
      holder: 'Chidi Nwosu',
      ref: 'EUR-920418',
      cover: null,
      fileId: 'file-eur-920',
      filename: 'eurostar-boarding-pass.pdf',
      format: 'pdf',
      mime: 'application/pdf',
      size: 845_120,
      uploadStatus: 'success',
      extractionStatus: 'completed',
      failureReason: null,
      errorCode: null,
      attended: 0,
      isSample: 0,
      createdAt: isoDaysAgo(14, 10),
    },
    {
      id: 'tkt-chidi-jazz',
      userId: 'usr-chidi-nwosu',
      eventName: 'Barbican Autumn Jazz',
      eventDate: dateDaysFromNow(19),
      eventTime: '19:45',
      venue: 'Barbican Hall',
      city: 'London',
      ticketType: 'Stalls Row F',
      holder: 'Chidi Nwosu',
      ref: 'BRB-55102',
      cover: null,
      fileId: 'file-brb-551',
      filename: 'barbican-seat-f14.png',
      format: 'png',
      mime: 'image/png',
      size: 1_240_500,
      uploadStatus: 'success',
      extractionStatus: 'completed',
      failureReason: null,
      errorCode: null,
      attended: 0,
      isSample: 0,
      createdAt: isoDaysAgo(10, 16),
    },
    {
      id: 'tkt-maya-design-conf',
      userId: 'usr-maya-lin',
      eventName: 'Systems Design Summit',
      eventDate: dateDaysFromNow(22),
      eventTime: '09:00',
      venue: 'Moscone West',
      city: 'San Francisco',
      ticketType: 'Full Conference Badge',
      holder: 'Maya Lin',
      ref: 'SDS-2026-884',
      cover: null,
      fileId: 'file-sds-884',
      filename: 'systems-summit-qr.pdf',
      format: 'pdf',
      mime: 'application/pdf',
      size: 1_512_000,
      uploadStatus: 'success',
      extractionStatus: 'completed',
      failureReason: null,
      errorCode: null,
      attended: 0,
      isSample: 0,
      createdAt: isoDaysAgo(8, 11),
    },
    {
      id: 'tkt-maya-museum-fail',
      userId: 'usr-maya-lin',
      eventName: 'SFMOMA Late Night',
      eventDate: dateDaysFromNow(11),
      eventTime: '18:30',
      venue: 'SFMOMA',
      city: 'San Francisco',
      ticketType: 'Evening Entry',
      holder: 'Maya Lin',
      ref: 'PENDING-ERR',
      cover: null,
      fileId: 'file-sfmoma-fail',
      filename: 'sfmoma-encrypted-receipt.pdf',
      format: 'pdf',
      mime: 'application/pdf',
      size: 2_310_400,
      uploadStatus: 'failed',
      extractionStatus: 'failed',
      failureReason: 'Password-protected PDF stream could not be decoded for preview extraction.',
      error_code: 'PDF_ENCRYPTED_STREAM',
      attended: 0,
      isSample: 0,
      createdAt: isoDaysAgo(5, 14),
    },
    {
      id: 'tkt-tunde-flight',
      userId: 'usr-tunde-bakare',
      eventName: 'BA 075 Boarding Pass',
      eventDate: dateDaysFromNow(5),
      eventTime: '22:15',
      venue: 'Heathrow Terminal 5',
      city: 'London',
      ticketType: 'Club World',
      holder: 'Tunde Bakare',
      ref: 'BAW-4918K',
      cover: null,
      fileId: 'file-baw-491',
      filename: 'ba075-mobile-screenshot.webp',
      format: 'webp',
      mime: 'image/webp',
      size: 518_900,
      uploadStatus: 'success',
      extractionStatus: 'partial',
      failureReason: null,
      errorCode: null,
      attended: 0,
      isSample: 0,
      createdAt: isoDaysAgo(4, 19),
    },
    {
      id: 'tkt-sofia-festival',
      userId: 'usr-sofia-mendez',
      eventName: 'Primavera Sound Night 1',
      eventDate: dateDaysFromNow(40),
      eventTime: '17:00',
      venue: 'Parc del Forum',
      city: 'Barcelona',
      ticketType: 'Weekend Wristband Voucher',
      holder: 'Sofia Mendez',
      ref: 'PRM-31094',
      cover: null,
      fileId: 'file-prm-310',
      filename: 'primavera-voucher.pdf',
      format: 'pdf',
      mime: 'application/pdf',
      size: 980_000,
      uploadStatus: 'success',
      extractionStatus: 'completed',
      failureReason: null,
      errorCode: null,
      attended: 0,
      isSample: 0,
      createdAt: isoDaysAgo(3, 13),
    },
    {
      id: 'tkt-david-oversized-fail',
      userId: 'usr-david-kim',
      eventName: 'Bulk Ticket Archive',
      eventDate: dateDaysFromNow(12),
      eventTime: '19:00',
      venue: 'Unknown Venue',
      city: 'Unknown',
      ticketType: 'General',
      holder: 'David Kim',
      ref: 'ERR-QUOTA',
      cover: null,
      fileId: 'file-kim-fail',
      filename: 'uncompressed-scan-bundle.png',
      format: 'png',
      mime: 'image/png',
      size: 21_450_000,
      uploadStatus: 'failed',
      extractionStatus: 'failed',
      failureReason: 'File exceeded maximum upload threshold of 20 MB during ingestion check.',
      error_code: 'FILE_SIZE_LIMIT_EXCEEDED',
      attended: 0,
      isSample: 0,
      createdAt: isoDaysAgo(3, 16),
    },
    {
      id: 'tkt-elena-theater',
      userId: 'usr-elena-vance',
      eventName: 'National Theatre Matinee',
      eventDate: dateDaysFromNow(7),
      eventTime: '14:30',
      venue: 'Olivier Theatre',
      city: 'London',
      ticketType: 'Circle B12',
      holder: 'Elena Vance',
      ref: 'NTL-78201',
      cover: null,
      fileId: 'file-ntl-782',
      filename: 'national-theatre-e-ticket.pdf',
      format: 'pdf',
      mime: 'application/pdf',
      size: 672_300,
      uploadStatus: 'success',
      extractionStatus: 'completed',
      failureReason: null,
      errorCode: null,
      attended: 0,
      isSample: 0,
      createdAt: isoDaysAgo(1, 20),
    },
    {
      id: 'tkt-noah-concert',
      userId: 'usr-noah-patel',
      eventName: 'O2 Arena Acoustic Night',
      eventDate: dateDaysFromNow(18),
      eventTime: '20:00',
      venue: 'The O2',
      city: 'London',
      ticketType: 'Floor Standing',
      holder: 'Noah Patel',
      ref: 'O2A-60319',
      cover: null,
      fileId: 'file-o2a-603',
      filename: 'o2-arena-screenshot.jpg',
      format: 'jpg',
      mime: 'image/jpeg',
      size: 744_100,
      uploadStatus: 'success',
      extractionStatus: 'completed',
      failureReason: null,
      errorCode: null,
      attended: 0,
      isSample: 0,
      createdAt: isoDaysAgo(0, 11),
    },
  ];

  for (const t of seededTickets) {
    insertTicket.run(
      t.id,
      t.userId,
      t.eventName,
      t.eventDate,
      t.eventTime,
      t.venue,
      t.city,
      t.ticketType,
      t.holder,
      t.ref,
      t.cover,
      t.fileId,
      t.filename,
      t.format,
      t.mime,
      t.size,
      t.uploadStatus,
      t.extractionStatus,
      t.failureReason,
      (t as { error_code?: string }).error_code ?? t.errorCode ?? null,
      t.attended,
      t.isSample,
      t.createdAt,
      t.createdAt
    );
  }

  const insertSupport = db.prepare(`
    INSERT INTO support_requests (
      id, user_id, requester_name, requester_email, subject, category,
      description, status, priority, assigned_admin_id, related_ticket_id,
      created_at, updated_at, resolved_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?, ?, ?)
  `);

  insertSupport.run(
    'sup-1001',
    'usr-maya-lin',
    'Maya Lin',
    'maya.lin@example.com',
    'Encrypted PDF ticket failing on upload',
    'upload_issue',
    'My museum receipt PDF requires a viewer password from the confirmation portal and failed during upload preview.',
    'open',
    'high',
    'tkt-maya-museum-fail',
    isoDaysAgo(5, 14),
    isoDaysAgo(5, 14),
    null
  );

  insertSupport.run(
    'sup-1002',
    'usr-tunde-bakare',
    'Tunde Bakare',
    'tunde.bakare@example.com',
    '24-hour time formatting on boarding pass',
    'file_retrieval',
    'Checking whether departure times on mobile passes follow the 24-hour setting in Profile preferences.',
    'resolved',
    'normal',
    'tkt-tunde-flight',
    isoDaysAgo(4, 10),
    isoDaysAgo(3, 12),
    isoDaysAgo(3, 12)
  );

  insertSupport.run(
    'sup-1003',
    'usr-elena-vance',
    'Elena Vance',
    'elena.vance@example.com',
    'Switching ticket from upcoming to attended history',
    'other',
    'How can I manually archive an event whose date has not passed yet if I resold my seat?',
    'in_progress',
    'low',
    'tkt-elena-theater',
    isoDaysAgo(1, 21),
    isoDaysAgo(1, 21),
    null
  );

  const insertAudit = db.prepare(`
    INSERT INTO audit_logs (
      id, actor_id, actor_email, actor_role, action, category, severity,
      target_type, target_id, target_label, details, ip_address, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const seededAudits = [
    {
      id: 'aud-seed-1',
      actorId: 'usr-chidi-nwosu',
      email: 'chidi.nwosu@example.com',
      role: 'user',
      action: 'user.register',
      category: 'auth',
      severity: 'info',
      targetType: 'user',
      targetId: 'usr-chidi-nwosu',
      targetLabel: 'Chidi Nwosu',
      details: 'User account registered via local signup.',
      ip: '198.51.100.14',
      createdAt: isoDaysAgo(24, 15),
    },
    {
      id: 'aud-seed-2',
      actorId: 'usr-david-kim',
      email: 'david.kim@example.com',
      role: 'user',
      action: 'user.login.failed',
      category: 'security',
      severity: 'warning',
      targetType: 'user',
      targetId: 'usr-david-kim',
      targetLabel: 'david.kim@example.com',
      details: 'Multiple invalid sign-in attempts detected before upload limit failure.',
      ip: '203.0.113.42',
      createdAt: isoDaysAgo(3, 16),
    },
    {
      id: 'aud-seed-3',
      actorId: 'system',
      email: 'system@entry.internal',
      role: 'super_admin',
      action: 'user.suspend',
      category: 'user_mgmt',
      severity: 'critical',
      targetType: 'user',
      targetId: 'usr-david-kim',
      targetLabel: 'David Kim (david.kim@example.com)',
      details: 'Account suspended: Repeated automated upload abuse flagged during diagnostics review.',
      ip: '127.0.0.1',
      createdAt: isoDaysAgo(3, 17),
    },
    {
      id: 'aud-seed-4',
      actorId: 'usr-elena-vance',
      email: 'elena.vance@example.com',
      role: 'user',
      action: 'user.login.success',
      category: 'auth',
      severity: 'info',
      targetType: 'user',
      targetId: 'usr-elena-vance',
      targetLabel: 'Elena Vance',
      details: 'Signed in to personal wallet.',
      ip: '198.51.100.88',
      createdAt: isoDaysAgo(0, 8),
    },
    {
      id: 'aud-seed-5',
      actorId: 'usr-noah-patel',
      email: 'noah.patel@example.com',
      role: 'user',
      action: 'user.register',
      category: 'auth',
      severity: 'info',
      targetType: 'user',
      targetId: 'usr-noah-patel',
      targetLabel: 'Noah Patel',
      details: 'Account created via simulated Google placeholder flow.',
      ip: '192.0.2.77',
      createdAt: isoDaysAgo(0, 11),
    },
  ];

  for (const a of seededAudits) {
    insertAudit.run(
      a.id,
      a.actorId,
      a.email,
      a.role,
      a.action,
      a.category,
      a.severity,
      a.targetType,
      a.targetId,
      a.targetLabel,
      a.details,
      a.ip,
      a.createdAt
    );
  }
}
