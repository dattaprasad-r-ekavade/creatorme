import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { getDb } from '@/lib/db';

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ user: null });

  let username: string | null = null;
  if (user.role === 'creator') {
    const db = getDb();
    const result = await db.execute({
      sql: 'SELECT username FROM creators WHERE user_id = ?',
      args: [user.id],
    });
    username = result.rows[0] ? String(result.rows[0].username) : null;
  }

  return NextResponse.json({
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      isAdmin: user.isAdmin,
      username,
    },
  });
}
