import { NextResponse } from 'next/server';
import { nanoid } from 'nanoid';
import { getCurrentUser } from '@/lib/auth';
import { logActivity } from '@/lib/activity';
import { getDb } from '@/lib/db';

export async function GET() {
  const user = await getCurrentUser();
  if (!user || user.role !== 'creator') {
    return NextResponse.json({ error: 'Creator only.' }, { status: 403 });
  }

  const db = getDb();
  const creatorResult = await db.execute({
    sql: 'SELECT * FROM creators WHERE user_id = ?',
    args: [user.id],
  });
  const creator = creatorResult.rows[0];
  if (!creator) {
    return NextResponse.json({ error: 'Creator profile missing.' }, { status: 404 });
  }

  const creatorId = String(creator.id);

  const posts = await db.execute({
    sql: 'SELECT id, content, media_type, is_locked, created_at FROM posts WHERE creator_id = ? ORDER BY created_at DESC',
    args: [creatorId],
  });

  const unlocks = await db.execute({
    sql: `
      SELECT u.id, u.amount_inr, u.utr, u.status, u.created_at, usr.name AS fan_name, usr.email AS fan_email
      FROM unlocks u
      JOIN users usr ON usr.id = u.fan_user_id
      WHERE u.creator_id = ?
      ORDER BY u.created_at DESC
    `,
    args: [creatorId],
  });

  const stats = await db.execute({
    sql: `
      SELECT
        COUNT(*) AS total,
        SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) AS pending,
        SUM(CASE WHEN status = 'confirmed' THEN 1 ELSE 0 END) AS confirmed,
        SUM(CASE WHEN status = 'confirmed' THEN amount_inr ELSE 0 END) AS earned
      FROM unlocks
      WHERE creator_id = ?
    `,
    args: [creatorId],
  });
  const s = stats.rows[0];

  return NextResponse.json({
    creator: {
      id: creatorId,
      username: String(creator.username),
      displayName: String(creator.display_name),
      bio: String(creator.bio),
      upiId: String(creator.upi_id),
      unlockPriceInr: Number(creator.unlock_price_inr),
      isActive: Number(creator.is_active) === 1,
    },
    stats: {
      unlockTotal: Number(s?.total || 0),
      unlockPending: Number(s?.pending || 0),
      unlockConfirmed: Number(s?.confirmed || 0),
      earnedInr: Number(s?.earned || 0),
      postCount: posts.rows.length,
    },
    posts: posts.rows.map((row) => ({
      id: String(row.id),
      content: String(row.content),
      mediaType: String(row.media_type),
      isLocked: Number(row.is_locked) === 1,
      createdAt: String(row.created_at),
    })),
    unlocks: unlocks.rows.map((row) => ({
      id: String(row.id),
      amountInr: Number(row.amount_inr),
      utr: String(row.utr),
      status: String(row.status),
      createdAt: String(row.created_at),
      fanName: String(row.fan_name),
      fanEmail: String(row.fan_email),
    })),
  });
}

export async function PATCH(request: Request) {
  const user = await getCurrentUser();
  if (!user || user.role !== 'creator') {
    return NextResponse.json({ error: 'Creator only.' }, { status: 403 });
  }

  const body = await request.json();
  const db = getDb();

  if (typeof body.isActive === 'boolean' && body.displayName === undefined) {
    await db.execute({
      sql: 'UPDATE creators SET is_active = ? WHERE user_id = ?',
      args: [body.isActive ? 1 : 0, user.id],
    });
    await logActivity({
      userId: user.id,
      action: body.isActive ? 'creator.activate' : 'creator.deactivate',
      request,
    });
    return NextResponse.json({ ok: true });
  }

  const displayName = String(body.displayName || '').trim();
  const bio = String(body.bio || '').trim();
  const upiId = String(body.upiId || '').trim();
  const unlockPriceInr = Number(body.unlockPriceInr);
  const isActive = typeof body.isActive === 'boolean' ? (body.isActive ? 1 : 0) : null;

  if (!displayName) {
    return NextResponse.json({ error: 'Display name required.' }, { status: 400 });
  }
  if (!Number.isFinite(unlockPriceInr) || unlockPriceInr < 1) {
    return NextResponse.json({ error: 'Unlock price must be at least ₹1.' }, { status: 400 });
  }

  if (isActive === null) {
    await db.execute({
      sql: `
        UPDATE creators
        SET display_name = ?, bio = ?, upi_id = ?, unlock_price_inr = ?
        WHERE user_id = ?
      `,
      args: [displayName, bio, upiId, Math.round(unlockPriceInr), user.id],
    });
  } else {
    await db.execute({
      sql: `
        UPDATE creators
        SET display_name = ?, bio = ?, upi_id = ?, unlock_price_inr = ?, is_active = ?
        WHERE user_id = ?
      `,
      args: [displayName, bio, upiId, Math.round(unlockPriceInr), isActive, user.id],
    });
  }

  await logActivity({
    userId: user.id,
    action: 'creator.profile_update',
    meta: { unlockPriceInr: Math.round(unlockPriceInr), isActive },
    request,
  });

  return NextResponse.json({ ok: true });
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user || user.role !== 'creator') {
    return NextResponse.json({ error: 'Creator only.' }, { status: 403 });
  }

  const body = await request.json();
  const content = String(body.content || '').trim();
  const isLocked = body.isLocked === false ? 0 : 1;

  if (!content) {
    return NextResponse.json({ error: 'Post content required.' }, { status: 400 });
  }

  const db = getDb();
  const creatorResult = await db.execute({
    sql: 'SELECT id FROM creators WHERE user_id = ?',
    args: [user.id],
  });
  const creator = creatorResult.rows[0];
  if (!creator) {
    return NextResponse.json({ error: 'Creator profile missing.' }, { status: 404 });
  }

  const id = nanoid();
  await db.execute({
    sql: 'INSERT INTO posts (id, creator_id, content, media_type, is_locked) VALUES (?, ?, ?, ?, ?)',
    args: [id, String(creator.id), content, 'text', isLocked],
  });

  await logActivity({
    userId: user.id,
    action: 'creator.post_create',
    meta: { postId: id, isLocked: isLocked === 1 },
    request,
  });

  return NextResponse.json({ ok: true, id });
}
