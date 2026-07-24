import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { getDb } from '@/lib/db';

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: 'Login required.' }, { status: 401 });
  }

  const db = getDb();
  const result = await db.execute({
    sql: `
      SELECT
        u.id,
        u.amount_inr,
        u.utr,
        u.status,
        u.created_at,
        u.confirmed_at,
        c.username,
        c.display_name
      FROM unlocks u
      JOIN creators c ON c.id = u.creator_id
      WHERE u.fan_user_id = ?
      ORDER BY u.created_at DESC
    `,
    args: [user.id],
  });

  return NextResponse.json({
    unlocks: result.rows.map((row) => ({
      id: String(row.id),
      amountInr: Number(row.amount_inr),
      utr: String(row.utr),
      status: String(row.status),
      createdAt: String(row.created_at),
      confirmedAt: row.confirmed_at ? String(row.confirmed_at) : null,
      username: String(row.username),
      displayName: String(row.display_name),
    })),
  });
}
