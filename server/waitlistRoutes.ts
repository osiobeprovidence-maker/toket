import express from 'express';
import type { DatabaseSync } from 'node:sqlite';
import type { DatabaseSync as DbSync } from 'node:sqlite';
import crypto from 'node:crypto';

function generateId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${crypto.randomBytes(4).toString('hex')}`;
}

function generateCode(length = 8): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let result = '';
  for (let i = 0; i < length; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

export function createWaitlistRouter(db: DatabaseSync) {
  const router = express.Router();

  // GET /api/waitlist/status/:email - Check waitlist status
  router.get('/waitlist/status/:email', (_req, res) => {
    try {
      const row = db
        .prepare('SELECT * FROM waitlist_registrations WHERE email = ?')
        .get(_req.params.email) as any;

      if (!row) {
        return res.json({ exists: false, message: 'No registration found for this email.' });
      }

      // Count people ahead in queue
      const aheadCount = db
        .prepare(
          'SELECT COUNT(*) AS count FROM waitlist_registrations WHERE queue_position < ? AND status = ?'
        )
        .get(row.queue_position, 'approved') as { count: number };

      res.json({
        exists: true,
        id: row.id,
        name: row.name,
        email: row.email,
        status: row.status,
        queuePosition: row.queue_position,
        peopleAhead: aheadCount.count,
        referralCode: row.referral_code,
        referredBy: row.referred_by,
        invitationCode: row.invitation_code,
        invitedAt: row.invited_at,
        createdAt: row.created_at,
      });
    } catch (err) {
      res.status(500).json({ error: 'Failed to check waitlist status.' });
    }
  });

  // POST /api/waitlist/register - Register for waitlist
  router.post('/waitlist/register', (req, res) => {
    try {
      const { name, email, phone, referralCode } = req.body;

      if (!name || !email) {
        return res.status(400).json({ error: 'Name and email are required.' });
      }

      // Check if email already exists
      const existing = db
        .prepare('SELECT id FROM waitlist_registrations WHERE email = ?')
        .get(email);
      if (existing) {
        return res.status(409).json({ error: 'This email is already on the waitlist.' });
      }

      // Validate referral code if provided
      let referrerEmail = null;
      if (referralCode) {
        const referrer = db
          .prepare('SELECT email FROM waitlist_registrations WHERE referral_code = ?')
          .get(referralCode) as { email: string } | undefined;
        if (!referrer) {
          return res.status(400).json({ error: 'Invalid referral code.' });
        }
        referrerEmail = referrer.email;
      }

      // Get next queue position
      const lastPos = db
        .prepare('SELECT MAX(queue_position) AS max_pos FROM waitlist_registrations')
        .get() as { max_pos: number | null };
      const nextPosition = (lastPos.max_pos || 0) + 1;

      const id = generateId('wl');
      const referralCode = generateCode(6).toUpperCase();
      const now = new Date().toISOString();

      db.prepare(`
        INSERT INTO waitlist_registrations (
          id, name, email, phone, referral_code, referred_by,
          status, queue_position, invitation_code, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, 'pending', ?, NULL, ?, ?)
      `).run(
        id, name, email, phone || null, referralCode, referrerEmail,
        nextPosition, now, now
      );

      res.status(201).json({
        ok: true,
        id,
        queuePosition: nextPosition,
        referralCode,
        message: 'You have been added to the waitlist.',
      });
    } catch (err) {
      res.status(500).json({ error: 'Failed to register for waitlist.' });
    }
  });

  // POST /api/waitlist/invite-code - Redeem invitation code
  router.post('/waitlist/invite-code', (req, res) => {
    try {
      const { code, email } = req.body;

      if (!code || !email) {
        return res.status(400).json({ error: 'Invitation code and email are required.' });
      }

      const invitation = db
        .prepare('SELECT * FROM invitations WHERE code = ?')
        .get(code) as any;

      if (!invitation) {
        return res.status(404).json({ error: 'Invalid invitation code.' });
      }

      if (invitation.status !== 'pending') {
        return res.status(400).json({ error: 'Invitation code has already been used or expired.' });
      }

      if (invitation.expires_at && new Date(invitation.expires_at) < new Date()) {
        return res.status(400).json({ error: 'Invitation code has expired.' });
      }

      // Check if email already registered
      const existing = db
        .prepare('SELECT id FROM waitlist_registrations WHERE email = ?')
        .get(email);
      if (existing) {
        return res.status(409).json({ error: 'This email is already on the waitlist.' });
      }

      // Get next queue position
      const lastPos = db
        .prepare('SELECT MAX(queue_position) AS max_pos FROM waitlist_registrations')
        .get() as { max_pos: number | null };
      const nextPosition = (lastPos.max_pos || 0) + 1;

      const id = generateId('wl');
      const referralCode = generateCode(6).toUpperCase();
      const now = new Date().toISOString();

      db.prepare('BEGIN IMMEDIATE').run();

      try {
        // Insert registration
        db.prepare(`
          INSERT INTO waitlist_registrations (
            id, name, email, phone, referral_code, referred_by,
            status, queue_position, invitation_code, invited_at, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, 'approved', ?, ?, ?, ?, ?)
        `).run(
          id, invitation.email || email, email, null, referralCode, null,
          nextPosition, code, now, now, now
        );

        // Mark invitation as redeemed
        db.prepare(
          'UPDATE invitations SET status = ?, redeemed_at = ?, redeemed_by = ? WHERE code = ?'
        ).run('redeemed', now, email, code);

        db.prepare('COMMIT').run();

        res.json({
          ok: true,
          id,
          queuePosition: nextPosition,
          referralCode,
          message: 'Invitation redeemed successfully. You are now on the waitlist.',
        });
      } catch (err) {
        db.prepare('ROLLBACK').run();
        throw err;
      }
    } catch (err) {
      res.status(500).json({ error: 'Failed to redeem invitation code.' });
    }
  });

  // GET /api/waitlist/admin/registrations - Admin: list all registrations
  router.get('/waitlist/admin/registrations', (_req, res) => {
    try {
      const rows = db
        .prepare(`
          SELECT * FROM waitlist_registrations
          ORDER BY queue_position ASC
        `)
        .all() as any[];

      res.json({ registrations: rows, count: rows.length });
    } catch (err) {
      res.status(500).json({ error: 'Failed to load registrations.' });
    }
  });

  // PATCH /api/waitlist/admin/approve/:id - Admin: approve registration
  router.patch('/waitlist/admin/approve/:id', (req, res) => {
    try {
      const { id } = req.params;
      const { reason } = req.body;

      const existing = db
        .prepare('SELECT * FROM waitlist_registrations WHERE id = ?')
        .get(id) as any;

      if (!existing) {
        return res.status(404).json({ error: 'Registration not found.' });
      }

      db.prepare(`
        UPDATE waitlist_registrations
        SET status = 'approved', updated_at = ?
        WHERE id = ?
      `).run(new Date().toISOString(), id);

      res.json({ ok: true, message: 'Registration approved.' });
    } catch (err) {
      res.status(500).json({ error: 'Failed to approve registration.' });
    }
  });

  // PATCH /api/waitlist/admin/reject/:id - Admin: reject registration
  router.patch('/api/waitlist/admin/reject/:id', (req, res) => {
    try {
      const { id } = req.params;

      const existing = db
        .prepare('SELECT * FROM waitlist_registrations WHERE id = ?')
        .get(id) as any;

      if (!existing) {
        return res.status(404).json({ error: 'Registration not found.' });
      }

      db.prepare(`
        UPDATE waitlist_registrations
        SET status = 'rejected', updated_at = ?
        WHERE id = ?
      `).run(new Date().toISOString(), id);

      res.json({ ok: true, message: 'Registration rejected.' });
    } catch (err) {
      res.status(500).json({ error: 'Failed to reject registration.' });
    }
  });

  // POST /api/waitlist/admin/invite - Admin: create invitation
  router.post('/waitlist/admin/invite', (req, res) => {
    try {
      const { email, expiresInDays } = req.body;

      const id = generateId('inv');
      const code = generateCode(8).toUpperCase();
      const now = new Date().toISOString();
      const expiresAt = expiresInDays
        ? new Date(Date.now() + expiresInDays * 24 * 60 * 60 * 1000).toISOString()
        : null;

      db.prepare(`
        INSERT INTO invitations (
          id, code, email, status, created_by, created_at, expires_at
        ) VALUES (?, ?, ?, 'pending', ?, ?, ?)
      `).run(id, code, email || null, 'admin', now, expiresAt);

      res.status(201).json({
        ok: true,
        id,
        code,
        email,
        expiresAt,
        message: 'Invitation created successfully.',
      });
    } catch (err) {
      res.status(500).json({ error: 'Failed to create invitation.' });
    }
  });

  // GET /api/waitlist/admin/invitations - Admin: list invitations
  router.get('/waitlist/admin/invitations', (_req, res) => {
    try {
      const rows = db
        .prepare('SELECT * FROM invitations ORDER BY created_at DESC')
        .all() as any[];
      res.json({ invitations: rows, count: rows.length });
    } catch (err) {
      res.status(500).json({ error: 'Failed to load invitations.' });
    }
  });

  // GET /api/waitlist/admin/stats - Admin: waitlist stats
  router.get('/waitlist/admin/stats', (_req, res) => {
    try {
      const total = db
        .prepare('SELECT COUNT(*) AS count FROM waitlist_registrations')
        .get() as { count: number };
      const approved = db
        .prepare("SELECT COUNT(*) AS count FROM waitlist_registrations WHERE status = 'approved'")
        .get() as { count: number };
      const pending = db
        .prepare("SELECT COUNT(*) AS count FROM waitlist_registrations WHERE status = 'pending'")
        .get() as { count: number };
      const invitations = db
        .prepare("SELECT COUNT(*) AS count FROM invitations WHERE status = 'pending'")
        .get() as { count: number };

      res.json({
        totalRegistrations: total.count,
        approved: approved.count,
        pending: pending.count,
        activeInvitations: invitations.count,
      });
    } catch (err) {
      res.status(500).json({ error: 'Failed to load stats.' });
    }
  });

  return router;
}
