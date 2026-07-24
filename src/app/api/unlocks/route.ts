import { NextResponse } from 'next/server';
import { nanoid } from 'nanoid';
import { getCurrentUser } from '@/lib/auth';
import { logActivity } from '@/lib/activity';
import { getDb } from '@/lib/db';

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: 'Login required.' }, { status: 401 });
  }

  const body = await request.json();
  const creatorId = String(body.creatorId || '');
  const utr = String(body.utr || '').trim();

  if (!creatorId || utr.length < 6) {
    return NextResponse.json(
      { error: 'Creator and UPI UTR / reference (6+ chars) required.' },
      { status: 400 },
    );
  }

  const db = getDb();
  const creatorResult = await db.execute({
    sql: 'SELECT id, user_id, unlock_price_inr, upi_id, username FROM creators WHERE id = ? AND is_active = 1',
    args: [creatorId],
  });
  const creator = creatorResult.rows[0];
  if (!creator) {
    return NextResponse.json({ error: 'Creator not found.' }, { status: 404 });
  }
  if (String(creator.user_id) === user.id) {
    return NextResponse.json({ error: 'Cannot unlock your own page.' }, { status: 400 });
  }
  if (!String(creator.upi_id)) {
    return NextResponse.json({ error: 'Creator has not set up UPI yet.' }, { status: 400 });
  }

  const existing = await db.execute({
    sql: 'SELECT id, status FROM unlocks WHERE fan_user_id = ? AND creator_id = ?',
    args: [user.id, creatorId],
  });

  let unlockId: string;

  if (existing.rows[0]) {
    const status = String(existing.rows[0].status);
    if (status === 'confirmed') {
      return NextResponse.json({ error: 'Already unlocked.' }, { status: 409 });
    }
    unlockId = String(existing.rows[0].id);
    await db.execute({
      sql: `UPDATE unlocks SET utr = ?, status = 'pending', amount_inr = ? WHERE id = ?`,
      args: [utr, Number(creator.unlock_price_inr), unlockId],
    });
  } else {
    unlockId = nanoid();
    await db.execute({
      sql: `
        INSERT INTO unlocks (id, fan_user_id, creator_id, amount_inr, utr, status)
        VALUES (?, ?, ?, ?, ?, 'pending')
      `,
      args: [unlockId, user.id, creatorId, Number(creator.unlock_price_inr), utr],
    });
  }

  await logActivity({
    userId: user.id,
    action: 'unlock.submit',
    meta: {
      unlockId,
      creatorId,
      username: String(creator.username),
      amountInr: Number(creator.unlock_price_inr),
    },
    request,
  });

  return NextResponse.json({ ok: true, id: unlockId, status: 'pending' });
}
