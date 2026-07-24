import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { logActivity } from '@/lib/activity';
import { getDb } from '@/lib/db';

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const user = await getCurrentUser();
  if (!user?.isAdmin) {
    return NextResponse.json({ error: 'Admin only.' }, { status: 403 });
  }

  const { id } = await context.params;
  const db = getDb();
  await db.execute({
    sql: 'DELETE FROM posts WHERE id = ?',
    args: [id],
  });

  await logActivity({
    userId: user.id,
    action: 'admin.post_delete',
    meta: { postId: id },
    request,
  });

  return NextResponse.json({ ok: true });
}
