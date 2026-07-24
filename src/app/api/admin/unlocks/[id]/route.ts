import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { logActivity } from '@/lib/activity';
import { getDb } from '@/lib/db';

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const user = await getCurrentUser();
  if (!user?.isAdmin) {
    return NextResponse.json({ error: 'Admin only.' }, { status: 403 });
  }

  const { id } = await context.params;
  const body = await request.json();
  const action = body.action === 'reject' ? 'rejected' : 'confirmed';

  const db = getDb();
  const unlock = await db.execute({
    sql: 'SELECT id FROM unlocks WHERE id = ?',
    args: [id],
  });
  if (!unlock.rows[0]) {
    return NextResponse.json({ error: 'Unlock not found.' }, { status: 404 });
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
    action: 'admin.unlock_resolve',
    meta: { unlockId: id, status: action },
    request,
  });

  return NextResponse.json({ ok: true, status: action });
}
