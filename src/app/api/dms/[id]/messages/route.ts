import { NextResponse } from 'next/server';
import { nanoid } from 'nanoid';
import { getCurrentUser } from '@/lib/auth';
import { logActivity } from '@/lib/activity';
import { getDb } from '@/lib/db';

async function canAccessConversation(userId: string, role: string, conversationId: string) {
  const db = getDb();
  const result = await db.execute({
    sql: `
      SELECT c.id, c.fan_user_id, cr.user_id AS creator_user_id, cr.display_name, cr.username
      FROM conversations c
      JOIN creators cr ON cr.id = c.creator_id
      WHERE c.id = ?
    `,
    args: [conversationId],
  });
  const row = result.rows[0];
  if (!row) return null;

  const isFan = String(row.fan_user_id) === userId;
  const isCreator = String(row.creator_user_id) === userId;
  if (!isFan && !isCreator) return null;

  return {
    fan_user_id: String(row.fan_user_id),
    creator_user_id: String(row.creator_user_id),
    display_name: String(row.display_name),
    username: String(row.username),
    isFan,
    isCreator,
    role,
  };
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: 'Login required.' }, { status: 401 });
  }

  const { id } = await context.params;
  const access = await canAccessConversation(user.id, user.role, id);
  if (!access) {
    return NextResponse.json({ error: 'Conversation not found.' }, { status: 404 });
  }

  const db = getDb();
  const messages = await db.execute({
    sql: `
      SELECT m.id, m.body, m.created_at, m.sender_id, u.name AS sender_name
      FROM messages m
      JOIN users u ON u.id = m.sender_id
      WHERE m.conversation_id = ?
      ORDER BY m.created_at ASC
    `,
    args: [id],
  });

  const fan = await db.execute({
    sql: 'SELECT name FROM users WHERE id = ?',
    args: [String(access.fan_user_id)],
  });

  return NextResponse.json({
    conversation: {
      id,
      title: access.isCreator
        ? String(fan.rows[0]?.name || 'Fan')
        : String(access.display_name),
      subtitle: access.isCreator ? 'Fan' : `@${access.username}`,
    },
    messages: messages.rows.map((row) => ({
      id: String(row.id),
      body: String(row.body),
      createdAt: String(row.created_at),
      senderId: String(row.sender_id),
      senderName: String(row.sender_name),
      mine: String(row.sender_id) === user.id,
    })),
  });
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: 'Login required.' }, { status: 401 });
  }

  const { id } = await context.params;
  const access = await canAccessConversation(user.id, user.role, id);
  if (!access) {
    return NextResponse.json({ error: 'Conversation not found.' }, { status: 404 });
  }

  const body = await request.json();
  const text = String(body.message || '').trim();
  if (!text) {
    return NextResponse.json({ error: 'Message required.' }, { status: 400 });
  }

  const messageId = nanoid();
  const db = getDb();
  await db.execute({
    sql: 'INSERT INTO messages (id, conversation_id, sender_id, body) VALUES (?, ?, ?, ?)',
    args: [messageId, id, user.id, text],
  });

  await logActivity({
    userId: user.id,
    action: 'message.send',
    meta: { conversationId: id, messageId },
    request,
  });

  return NextResponse.json({ ok: true, messageId });
}
