import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { logActivity } from '@/lib/activity';
import { getDb } from '@/lib/db';

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const user = await getCurrentUser();
  if (!user || user.role !== 'creator') {
    return NextResponse.json({ error: 'Creator only.' }, { status: 403 });
  }

  const { id } = await context.params;
  const body = await request.json();
  const action = body.action === 'reject' ? 'rejected' : 'confirmed';

  const db = getDb();
  const creatorResult = await db.execute({
    sql: 'SELECT id FROM creators WHERE user_id = ?',
    args: [user.id],
  });
  const creator = creatorResult.rows[0];
  if (!creator) {
    return NextResponse.json({ error: 'Creator profile missing.' }, { status: 404 });
  }

  const unlockResult = await db.execute({
    sql: 'SELECT id, status, fan_user_id FROM unlocks WHERE id = ? AND creator_id = ?',
    args: [id, String(creator.id)],
  });
  if (!unlockResult.rows[0]) {
    return NextResponse.json({ error: 'Unlock request not found.' }, { status: 404 });
  }

  await db.execute({
    sql: `
      UPDATE unlocks
      SET status = ?, confirmed_at = CASE WHEN ? = 'confirmed' THEN datetime('now') ELSE NULL END
      WHERE id = ?
    `,
    args: [action, action, id],
  });

  await logActivity({
    userId: user.id,
    action: action === 'confirmed' ? 'unlock.confirm' : 'unlock.reject',
    meta: {
      unlockId: id,
      fanUserId: String(unlockResult.rows[0].fan_user_id),
    },
    request,
  });

  return NextResponse.json({ ok: true, status: action });
}
