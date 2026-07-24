import { NextResponse } from 'next/server';
import { nanoid } from 'nanoid';
import { getCurrentUser } from '@/lib/auth';
import { getRequestMeta } from '@/lib/activity';
import { getDb } from '@/lib/db';
import { ALLOWED_TRACK_TYPES, purgeExpiredTracking } from '@/lib/tracking';

type IncomingEvent = {
  type?: string;
  path?: string;
  payload?: Record<string, unknown> | string;
  ts?: number;
};

export async function POST(request: Request) {
  try {
    // Cheap retention enforcement on write path
    if (Math.random() < 0.2) {
      void purgeExpiredTracking();
    }

    const body = await request.json();
    const visitorId = String(body.visitorId || '').slice(0, 64);
    const sessionId = String(body.sessionId || '').slice(0, 64);
    const events = Array.isArray(body.events) ? (body.events as IncomingEvent[]) : [];

    if (!visitorId || !sessionId || events.length === 0) {
      return NextResponse.json({ error: 'Invalid payload.' }, { status: 400 });
    }

    const capped = events.slice(0, 80);
    const user = await getCurrentUser();
    const { ip, userAgent } = await getRequestMeta(request);
    const db = getDb();

    let activeMsDelta = 0;
    let pageViews = 0;

    for (const event of capped) {
      const type = String(event.type || '');
      if (!ALLOWED_TRACK_TYPES.has(type)) continue;

      const path = String(event.path || '').slice(0, 300);
      let payloadObj: Record<string, unknown> = {};
      if (typeof event.payload === 'string') {
        try {
          payloadObj = JSON.parse(event.payload);
        } catch {
          payloadObj = { raw: event.payload.slice(0, 200) };
        }
      } else if (event.payload && typeof event.payload === 'object') {
        payloadObj = event.payload;
      }

      if (type === 'mouse' && Array.isArray(payloadObj.points)) {
        payloadObj.points = payloadObj.points.slice(0, 40);
      }
      if (type === 'heartbeat') {
        const ms = Number(payloadObj.activeMs || 0);
        if (Number.isFinite(ms) && ms > 0 && ms < 120_000) {
          activeMsDelta += Math.round(ms);
        }
      }
      if (type === 'page_view') pageViews += 1;

      await db.execute({
        sql: `
          INSERT INTO tracking_events (id, visitor_id, session_id, user_id, type, path, payload, ip)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        `,
        args: [
          nanoid(),
          visitorId,
          sessionId,
          user?.id || null,
          type,
          path,
          JSON.stringify(payloadObj).slice(0, 4000),
          ip,
        ],
      });
    }

    const existing = await db.execute({
      sql: 'SELECT id, active_ms, page_count FROM tracking_visitors WHERE session_id = ? LIMIT 1',
      args: [sessionId],
    });

    if (existing.rows[0]) {
      await db.execute({
        sql: `
          UPDATE tracking_visitors
          SET
            last_seen_at = datetime('now'),
            user_id = COALESCE(?, user_id),
            active_ms = active_ms + ?,
            page_count = page_count + ?,
            ip = CASE WHEN ? != '' THEN ? ELSE ip END,
            user_agent = CASE WHEN ? != '' THEN ? ELSE user_agent END
          WHERE session_id = ?
        `,
        args: [
          user?.id || null,
          activeMsDelta,
          pageViews,
          ip,
          ip,
          userAgent,
          userAgent,
          sessionId,
        ],
      });
    } else {
      await db.execute({
        sql: `
          INSERT INTO tracking_visitors
            (id, visitor_id, session_id, user_id, ip, user_agent, active_ms, page_count)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        `,
        args: [
          nanoid(),
          visitorId,
          sessionId,
          user?.id || null,
          ip,
          userAgent,
          activeMsDelta,
          pageViews,
        ],
      });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: 'Track failed.' }, { status: 500 });
  }
}
