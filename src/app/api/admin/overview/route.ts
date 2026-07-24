import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { getDb } from '@/lib/db';

export async function GET() {
  const user = await getCurrentUser();
  if (!user?.isAdmin) {
    return NextResponse.json({ error: 'Admin only.' }, { status: 403 });
  }

  const db = getDb();

  const [users, creators, unlocks, posts, messages, activeSessions] = await Promise.all([
    db.execute('SELECT COUNT(*) AS c FROM users'),
    db.execute('SELECT COUNT(*) AS c FROM creators'),
    db.execute('SELECT COUNT(*) AS c FROM unlocks'),
    db.execute('SELECT COUNT(*) AS c FROM posts'),
    db.execute('SELECT COUNT(*) AS c FROM messages'),
    db.execute(`SELECT COUNT(*) AS c FROM sessions WHERE expires_at > datetime('now')`),
  ]);

  const unlockBreakdown = await db.execute(`
    SELECT status, COUNT(*) AS c, COALESCE(SUM(amount_inr), 0) AS total
    FROM unlocks
    GROUP BY status
  `);

  const recentUsers = await db.execute(`
    SELECT id, email, name, role, COALESCE(is_admin, 0) AS is_admin, created_at
    FROM users
    ORDER BY created_at DESC
    LIMIT 50
  `);

  const recentCreators = await db.execute(`
    SELECT c.id, c.username, c.display_name, c.upi_id, c.unlock_price_inr, c.is_active, c.created_at, u.email
    FROM creators c
    JOIN users u ON u.id = c.user_id
    ORDER BY c.created_at DESC
    LIMIT 50
  `);

  const recentUnlocks = await db.execute(`
    SELECT
      un.id, un.amount_inr, un.utr, un.status, un.created_at,
      fan.name AS fan_name, fan.email AS fan_email,
      cr.username AS creator_username, cr.display_name AS creator_name
    FROM unlocks un
    JOIN users fan ON fan.id = un.fan_user_id
    JOIN creators cr ON cr.id = un.creator_id
    ORDER BY un.created_at DESC
    LIMIT 50
  `);

  const recentPosts = await db.execute(`
    SELECT p.id, p.content, p.is_locked, p.created_at, c.username, c.display_name
    FROM posts p
    JOIN creators c ON c.id = p.creator_id
    ORDER BY p.created_at DESC
    LIMIT 30
  `);

  const sessions = await db.execute(`
    SELECT
      s.id,
      s.created_at,
      s.expires_at,
      u.id AS user_id,
      u.email,
      u.name,
      u.role,
      CASE WHEN s.expires_at > datetime('now') THEN 1 ELSE 0 END AS is_active
    FROM sessions s
    JOIN users u ON u.id = s.user_id
    ORDER BY s.created_at DESC
    LIMIT 50
  `);

  const activity = await db.execute(`
    SELECT
      a.id,
      a.action,
      a.meta,
      a.ip,
      a.user_agent,
      a.created_at,
      u.name,
      u.email,
      u.role
    FROM activity_logs a
    LEFT JOIN users u ON u.id = a.user_id
    ORDER BY a.created_at DESC
    LIMIT 100
  `);

  return NextResponse.json({
    stats: {
      users: Number(users.rows[0]?.c || 0),
      creators: Number(creators.rows[0]?.c || 0),
      unlocks: Number(unlocks.rows[0]?.c || 0),
      posts: Number(posts.rows[0]?.c || 0),
      messages: Number(messages.rows[0]?.c || 0),
      activeSessions: Number(activeSessions.rows[0]?.c || 0),
      unlockByStatus: unlockBreakdown.rows.map((row) => ({
        status: String(row.status),
        count: Number(row.c),
        totalInr: Number(row.total),
      })),
    },
    users: recentUsers.rows.map((row) => ({
      id: String(row.id),
      email: String(row.email),
      name: String(row.name),
      role: String(row.role),
      isAdmin: Number(row.is_admin) === 1,
      createdAt: String(row.created_at),
    })),
    creators: recentCreators.rows.map((row) => ({
      id: String(row.id),
      username: String(row.username),
      displayName: String(row.display_name),
      email: String(row.email),
      upiId: String(row.upi_id),
      unlockPriceInr: Number(row.unlock_price_inr),
      isActive: Number(row.is_active) === 1,
      createdAt: String(row.created_at),
    })),
    unlocks: recentUnlocks.rows.map((row) => ({
      id: String(row.id),
      amountInr: Number(row.amount_inr),
      utr: String(row.utr),
      status: String(row.status),
      createdAt: String(row.created_at),
      fanName: String(row.fan_name),
      fanEmail: String(row.fan_email),
      creatorUsername: String(row.creator_username),
      creatorName: String(row.creator_name),
    })),
    posts: recentPosts.rows.map((row) => ({
      id: String(row.id),
      content: String(row.content),
      isLocked: Number(row.is_locked) === 1,
      createdAt: String(row.created_at),
      username: String(row.username),
      displayName: String(row.display_name),
    })),
    sessions: sessions.rows.map((row) => ({
      id: String(row.id),
      userId: String(row.user_id),
      email: String(row.email),
      name: String(row.name),
      role: String(row.role),
      createdAt: String(row.created_at),
      expiresAt: String(row.expires_at),
      isActive: Number(row.is_active) === 1,
    })),
    activity: activity.rows.map((row) => ({
      id: String(row.id),
      action: String(row.action),
      meta: String(row.meta || ''),
      ip: String(row.ip || ''),
      userAgent: String(row.user_agent || ''),
      createdAt: String(row.created_at),
      name: row.name ? String(row.name) : null,
      email: row.email ? String(row.email) : null,
      role: row.role ? String(row.role) : null,
    })),
  });
}
