import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { logActivity } from '@/lib/activity';
import { getDb } from '@/lib/db';

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const user = await getCurrentUser();
  if (!user?.isAdmin) {
    return NextResponse.json({ error: 'Admin only.' }, { status: 403 });
  }

  const { id } = await context.params;
  const body = await request.json();
  const db = getDb();

  if (typeof body.isAdmin === 'boolean') {
    if (id === user.id && body.isAdmin === false) {
      return NextResponse.json({ error: 'Cannot remove your own admin access.' }, { status: 400 });
    }
    await db.execute({
      sql: 'UPDATE users SET is_admin = ? WHERE id = ?',
      args: [body.isAdmin ? 1 : 0, id],
    });
    await logActivity({
      userId: user.id,
      action: 'admin.user_admin_toggle',
      meta: { targetUserId: id, isAdmin: body.isAdmin },
      request,
    });
  }

  return NextResponse.json({ ok: true });
}
