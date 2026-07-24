import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { getDb } from '@/lib/db';
import { TRACKING_RETENTION_DAYS, purgeExpiredTracking } from '@/lib/tracking';

export async function GET() {
  const user = await getCurrentUser();
  if (!user?.isAdmin) {
    return NextResponse.json({ error: 'Admin only.' }, { status: 403 });
  }

  await purgeExpiredTracking();
  const db = getDb();

  const visitors = await db.execute(`
    SELECT
      v.id,
      v.visitor_id,
      v.session_id,
      v.active_ms,
      v.page_count,
      v.ip,
      v.user_agent,
      v.started_at,
      v.last_seen_at,
      u.name,
      u.email
    FROM tracking_visitors v
    LEFT JOIN users u ON u.id = v.user_id
    ORDER BY v.last_seen_at DESC
    LIMIT 80
  `);

  const pageStats = await db.execute(`
    SELECT
      path,
      SUM(CASE WHEN type = 'page_view' THEN 1 ELSE 0 END) AS views,
      SUM(CASE WHEN type = 'click' THEN 1 ELSE 0 END) AS clicks,
      SUM(CASE WHEN type = 'heartbeat' THEN 1 ELSE 0 END) AS heartbeats,
      COUNT(DISTINCT session_id) AS sessions
    FROM tracking_events
    GROUP BY path
    ORDER BY views DESC
    LIMIT 40
  `);

  const recentEvents = await db.execute(`
    SELECT
      e.id,
      e.type,
      e.path,
      e.payload,
      e.ip,
      e.created_at,
      e.visitor_id,
      e.session_id,
      u.name,
      u.email
    FROM tracking_events e
    LEFT JOIN users u ON u.id = e.user_id
    ORDER BY e.created_at DESC
    LIMIT 120
  `);

  const clickPoints = await db.execute(`
    SELECT path, payload, created_at
    FROM tracking_events
    WHERE type = 'click'
    ORDER BY created_at DESC
    LIMIT 200
  `);

  const mouseSamples = await db.execute(`
    SELECT path, payload, created_at
    FROM tracking_events
    WHERE type = 'mouse'
    ORDER BY created_at DESC
    LIMIT 80
  `);

  const totals = await db.execute(`
    SELECT
      (SELECT COUNT(*) FROM tracking_visitors) AS visitors,
      (SELECT COUNT(*) FROM tracking_events) AS events,
      (SELECT COALESCE(SUM(active_ms), 0) FROM tracking_visitors) AS active_ms,
      (SELECT COUNT(*) FROM tracking_events WHERE type = 'click') AS clicks,
      (SELECT COUNT(*) FROM tracking_events WHERE type = 'mouse') AS mouse_batches
  `);
  const t = totals.rows[0];

  return NextResponse.json({
    retentionDays: TRACKING_RETENTION_DAYS,
    stats: {
      visitors: Number(t?.visitors || 0),
      events: Number(t?.events || 0),
      activeMs: Number(t?.active_ms || 0),
      clicks: Number(t?.clicks || 0),
      mouseBatches: Number(t?.mouse_batches || 0),
    },
    visitors: visitors.rows.map((row) => ({
      id: String(row.id),
      visitorId: String(row.visitor_id),
      sessionId: String(row.session_id),
      activeMs: Number(row.active_ms),
      pageCount: Number(row.page_count),
      ip: String(row.ip || ''),
      userAgent: String(row.user_agent || ''),
      startedAt: String(row.started_at),
      lastSeenAt: String(row.last_seen_at),
      name: row.name ? String(row.name) : null,
      email: row.email ? String(row.email) : null,
    })),
    pages: pageStats.rows.map((row) => ({
      path: String(row.path || '/'),
      views: Number(row.views || 0),
      clicks: Number(row.clicks || 0),
      heartbeats: Number(row.heartbeats || 0),
      sessions: Number(row.sessions || 0),
    })),
    events: recentEvents.rows.map((row) => ({
      id: String(row.id),
      type: String(row.type),
      path: String(row.path || ''),
      payload: String(row.payload || ''),
      ip: String(row.ip || ''),
      createdAt: String(row.created_at),
      visitorId: String(row.visitor_id),
      sessionId: String(row.session_id),
      name: row.name ? String(row.name) : null,
      email: row.email ? String(row.email) : null,
    })),
    clicks: clickPoints.rows.map((row) => ({
      path: String(row.path || ''),
      payload: String(row.payload || ''),
      createdAt: String(row.created_at),
    })),
    mouse: mouseSamples.rows.map((row) => ({
      path: String(row.path || ''),
      payload: String(row.payload || ''),
      createdAt: String(row.created_at),
    })),
  });
}
