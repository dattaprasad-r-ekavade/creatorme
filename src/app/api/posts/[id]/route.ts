import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { logActivity } from '@/lib/activity';
import { getDb } from '@/lib/db';

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const user = await getCurrentUser();
  if (!user || user.role !== 'creator') {
    return NextResponse.json({ error: 'Creator only.' }, { status: 403 });
  }

  const { id } = await context.params;
  const db = getDb();

  const result = await db.execute({
    sql: `
      DELETE FROM posts
      WHERE id = ?
        AND creator_id = (SELECT id FROM creators WHERE user_id = ?)
    `,
    args: [id, user.id],
  });

  if (result.rowsAffected === 0) {
    return NextResponse.json({ error: 'Post not found.' }, { status: 404 });
  }

  await logActivity({
    userId: user.id,
    action: 'creator.post_delete',
    meta: { postId: id },
    request,
  });

  return NextResponse.json({ ok: true });
}
