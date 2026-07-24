import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { getDb } from '@/lib/db';
import { buildUpiPayUrl, generateUpiQrDataUrl } from '@/lib/upi';

export async function GET(
  _request: Request,
  context: { params: Promise<{ username: string }> },
) {
  const { username } = await context.params;
  const db = getDb();
  const user = await getCurrentUser();

  const creatorResult = await db.execute({
    sql: `
      SELECT c.*, u.name AS owner_name
      FROM creators c
      JOIN users u ON u.id = c.user_id
      WHERE c.username = ? AND c.is_active = 1
    `,
    args: [username.toLowerCase()],
  });

  const creator = creatorResult.rows[0];
  if (!creator) {
    return NextResponse.json({ error: 'Creator not found.' }, { status: 404 });
  }

  const creatorId = String(creator.id);
  const isOwner = user?.id === String(creator.user_id);

  let unlockStatus: 'none' | 'pending' | 'confirmed' = 'none';
  if (user && !isOwner) {
    const unlock = await db.execute({
      sql: 'SELECT status FROM unlocks WHERE fan_user_id = ? AND creator_id = ?',
      args: [user.id, creatorId],
    });
    if (unlock.rows[0]) {
      unlockStatus = String(unlock.rows[0].status) as 'pending' | 'confirmed';
    }
  }

  const hasAccess = isOwner || unlockStatus === 'confirmed';

  const postsResult = await db.execute({
    sql: 'SELECT id, content, media_type, is_locked, created_at FROM posts WHERE creator_id = ? ORDER BY created_at DESC LIMIT 50',
    args: [creatorId],
  });

  const posts = postsResult.rows.map((row) => {
    const locked = Number(row.is_locked) === 1 && !hasAccess;
    return {
      id: String(row.id),
      content: locked ? null : String(row.content),
      mediaType: String(row.media_type),
      isLocked: locked,
      createdAt: String(row.created_at),
      teaser: locked ? null : null,
    };
  });

  let payment: { upiUrl: string; qrDataUrl: string; amountInr: number } | null = null;
  if (!hasAccess && String(creator.upi_id)) {
    const amountInr = Number(creator.unlock_price_inr);
    const upiUrl = buildUpiPayUrl({
      upiId: String(creator.upi_id),
      payeeName: String(creator.display_name),
      amountInr,
      note: `CreatorMe unlock @${creator.username}`,
    });
    payment = {
      upiUrl,
      qrDataUrl: await generateUpiQrDataUrl(upiUrl),
      amountInr,
    };
  }

  return NextResponse.json({
    creator: {
      id: creatorId,
      username: String(creator.username),
      displayName: String(creator.display_name),
      bio: String(creator.bio),
      unlockPriceInr: Number(creator.unlock_price_inr),
      upiId: hasAccess || isOwner ? String(creator.upi_id) : null,
    },
    isOwner,
    unlockStatus,
    hasAccess,
    posts,
    payment,
  });
}
