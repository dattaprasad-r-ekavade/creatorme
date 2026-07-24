import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';

export async function GET() {
  const db = getDb();
  const result = await db.execute(`
    SELECT
      c.id,
      c.username,
      c.display_name,
      c.bio,
      c.unlock_price_inr,
      (SELECT COUNT(*) FROM posts p WHERE p.creator_id = c.id) AS post_count
    FROM creators c
    WHERE c.is_active = 1 AND c.upi_id != ''
    ORDER BY c.created_at DESC
    LIMIT 50
  `);

  return NextResponse.json({
    creators: result.rows.map((row) => ({
      id: String(row.id),
      username: String(row.username),
      displayName: String(row.display_name),
      bio: String(row.bio),
      unlockPriceInr: Number(row.unlock_price_inr),
      postCount: Number(row.post_count),
    })),
  });
}
