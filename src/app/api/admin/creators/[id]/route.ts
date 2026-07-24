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

  if (typeof body.isActive === 'boolean') {
    await db.execute({
      sql: 'UPDATE creators SET is_active = ? WHERE id = ?',
      args: [body.isActive ? 1 : 0, id],
    });
    await logActivity({
      userId: user.id,
      action: 'admin.creator_toggle',
      meta: { creatorId: id, isActive: body.isActive },
      request,
    });
  }

  return NextResponse.json({ ok: true });
}
