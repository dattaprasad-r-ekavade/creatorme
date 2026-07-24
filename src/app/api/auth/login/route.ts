import { NextResponse } from 'next/server';
import { createSession, verifyPassword } from '@/lib/auth';
import { logActivity } from '@/lib/activity';
import { getDb } from '@/lib/db';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');

    if (!email || !password) {
      return NextResponse.json({ error: 'Email and password required.' }, { status: 400 });
    }

    const db = getDb();
    const result = await db.execute({
      sql: 'SELECT id, password_hash, role, COALESCE(is_admin, 0) AS is_admin FROM users WHERE email = ?',
      args: [email],
    });
    const row = result.rows[0];
    if (!row) {
      await logActivity({
        action: 'auth.login_failed',
        meta: { email },
        request,
      });
      return NextResponse.json({ error: 'Invalid email or password.' }, { status: 401 });
    }

    const ok = await verifyPassword(password, String(row.password_hash));
    if (!ok) {
      await logActivity({
        userId: String(row.id),
        action: 'auth.login_failed',
        meta: { email },
        request,
      });
      return NextResponse.json({ error: 'Invalid email or password.' }, { status: 401 });
    }

    await createSession(String(row.id));
    await logActivity({
      userId: String(row.id),
      action: 'auth.login',
      meta: { email, role: String(row.role) },
      request,
    });

    return NextResponse.json({
      ok: true,
      role: String(row.role),
      isAdmin: Number(row.is_admin) === 1,
    });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: 'Login failed.' }, { status: 500 });
  }
}
