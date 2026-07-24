import { NextResponse } from 'next/server';
import { nanoid } from 'nanoid';
import { createSession, hashPassword } from '@/lib/auth';
import { logActivity } from '@/lib/activity';
import { getDb } from '@/lib/db';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const email = String(body.email || '').trim().toLowerCase();
    const name = String(body.name || '').trim();
    const password = String(body.password || '');
    const role = body.role === 'creator' ? 'creator' : 'fan';
    const username = String(body.username || '')
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_]/g, '');

    if (!email || !name || password.length < 6) {
      return NextResponse.json(
        { error: 'Name, email, and password (6+ chars) are required.' },
        { status: 400 },
      );
    }

    if (role === 'creator' && username.length < 3) {
      return NextResponse.json(
        { error: 'Creators need a username (3+ letters/numbers).' },
        { status: 400 },
      );
    }

    const db = getDb();
    const existing = await db.execute({
      sql: 'SELECT id FROM users WHERE email = ?',
      args: [email],
    });
    if (existing.rows.length) {
      return NextResponse.json({ error: 'Email already registered.' }, { status: 409 });
    }

    if (role === 'creator') {
      const taken = await db.execute({
        sql: 'SELECT id FROM creators WHERE username = ?',
        args: [username],
      });
      if (taken.rows.length) {
        return NextResponse.json({ error: 'Username taken.' }, { status: 409 });
      }
    }

    const userId = nanoid();
    const passwordHash = await hashPassword(password);

    await db.execute({
      sql: 'INSERT INTO users (id, email, name, password_hash, role) VALUES (?, ?, ?, ?, ?)',
      args: [userId, email, name, passwordHash, role],
    });

    if (role === 'creator') {
      await db.execute({
        sql: `
          INSERT INTO creators (id, user_id, username, display_name, bio, unlock_price_inr)
          VALUES (?, ?, ?, ?, ?, ?)
        `,
        args: [nanoid(), userId, username, name, '', 99],
      });
    }

    await createSession(userId);
    await logActivity({
      userId,
      action: 'auth.register',
      meta: { email, role, username: role === 'creator' ? username : undefined },
      request,
    });

    return NextResponse.json({ ok: true, role });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: 'Registration failed.' }, { status: 500 });
  }
}
