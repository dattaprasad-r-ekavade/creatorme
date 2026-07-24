import { NextResponse } from 'next/server';
import { nanoid } from 'nanoid';
import { getCurrentUser } from '@/lib/auth';
import { logActivity } from '@/lib/activity';
import { getDb } from '@/lib/db';

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: 'Login required.' }, { status: 401 });
  }

  const db = getDb();

  if (user.role === 'creator') {
    const creatorResult = await db.execute({
      sql: 'SELECT id FROM creators WHERE user_id = ?',
      args: [user.id],
    });
    const creator = creatorResult.rows[0];
    if (!creator) return NextResponse.json({ conversations: [] });

    const result = await db.execute({
      sql: `
        SELECT
          c.id,
          c.created_at,
          u.name AS other_name,
          u.email AS other_email,
          (
            SELECT body FROM messages m
            WHERE m.conversation_id = c.id
            ORDER BY m.created_at DESC LIMIT 1
          ) AS last_message
        FROM conversations c
        JOIN users u ON u.id = c.fan_user_id
        WHERE c.creator_id = ?
        ORDER BY c.created_at DESC
      `,
      args: [String(creator.id)],
    });

    return NextResponse.json({
      conversations: result.rows.map((row) => ({
        id: String(row.id),
        otherName: String(row.other_name),
        otherLabel: String(row.other_email),
        lastMessage: row.last_message ? String(row.last_message) : null,
        createdAt: String(row.created_at),
      })),
    });
  }

  const result = await db.execute({
    sql: `
      SELECT
        c.id,
        c.created_at,
        cr.display_name AS other_name,
        cr.username AS other_label,
        (
          SELECT body FROM messages m
          WHERE m.conversation_id = c.id
          ORDER BY m.created_at DESC LIMIT 1
        ) AS last_message
      FROM conversations c
      JOIN creators cr ON cr.id = c.creator_id
      WHERE c.fan_user_id = ?
      ORDER BY c.created_at DESC
    `,
    args: [user.id],
  });

  return NextResponse.json({
    conversations: result.rows.map((row) => ({
      id: String(row.id),
      otherName: String(row.other_name),
      otherLabel: `@${row.other_label}`,
      lastMessage: row.last_message ? String(row.last_message) : null,
      createdAt: String(row.created_at),
    })),
  });
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: 'Login required.' }, { status: 401 });
  }

  const body = await request.json();
  const creatorId = String(body.creatorId || '');
  const message = String(body.message || '').trim();

  if (!creatorId || !message) {
    return NextResponse.json({ error: 'Creator and message required.' }, { status: 400 });
  }

  const db = getDb();
  const creatorResult = await db.execute({
    sql: 'SELECT id, user_id FROM creators WHERE id = ?',
    args: [creatorId],
  });
  const creator = creatorResult.rows[0];
  if (!creator) {
    return NextResponse.json({ error: 'Creator not found.' }, { status: 404 });
  }
  if (String(creator.user_id) === user.id) {
    return NextResponse.json({ error: 'Cannot message yourself.' }, { status: 400 });
  }

  const unlock = await db.execute({
    sql: `SELECT id FROM unlocks WHERE fan_user_id = ? AND creator_id = ? AND status = 'confirmed'`,
    args: [user.id, creatorId],
  });
  if (!unlock.rows[0]) {
    return NextResponse.json(
      { error: 'Support this creator first to send a message.' },
      { status: 403 },
    );
  }

  let conversationId: string;
  const existing = await db.execute({
    sql: 'SELECT id FROM conversations WHERE fan_user_id = ? AND creator_id = ?',
    args: [user.id, creatorId],
  });

  if (existing.rows[0]) {
    conversationId = String(existing.rows[0].id);
  } else {
    conversationId = nanoid();
    await db.execute({
      sql: 'INSERT INTO conversations (id, fan_user_id, creator_id) VALUES (?, ?, ?)',
      args: [conversationId, user.id, creatorId],
    });
  }

  const messageId = nanoid();
  await db.execute({
    sql: 'INSERT INTO messages (id, conversation_id, sender_id, body) VALUES (?, ?, ?, ?)',
    args: [messageId, conversationId, user.id, message],
  });

  await logActivity({
    userId: user.id,
    action: 'message.send',
    meta: { conversationId, messageId, creatorId },
    request,
  });

  return NextResponse.json({ ok: true, conversationId, messageId });
}
