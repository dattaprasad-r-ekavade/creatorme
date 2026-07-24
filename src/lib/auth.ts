import { cookies } from 'next/headers';
import { createHmac, timingSafeEqual } from 'crypto';
import bcrypt from 'bcryptjs';
import { nanoid } from 'nanoid';
import { getDb } from './db';
import type { SessionUser, UserRole } from './types';

const COOKIE_NAME = 'creatorme_session';
const SESSION_DAYS = 30;

function getSecret() {
  const secret = process.env.SESSION_SECRET;
  if (!secret) throw new Error('Missing SESSION_SECRET');
  return secret;
}

function sign(value: string) {
  return createHmac('sha256', getSecret()).update(value).digest('hex');
}

function encodeCookie(token: string) {
  const sig = sign(token);
  return `${token}.${sig}`;
}

function decodeCookie(raw: string | undefined): string | null {
  if (!raw) return null;
  const [token, sig] = raw.split('.');
  if (!token || !sig) return null;
  const expected = sign(token);
  try {
    const a = Buffer.from(sig);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  } catch {
    return null;
  }
  return token;
}

export async function hashPassword(password: string) {
  return bcrypt.hash(password, 10);
}

export async function verifyPassword(password: string, hash: string) {
  return bcrypt.compare(password, hash);
}

export async function createSession(userId: string) {
  const db = getDb();
  const token = nanoid(48);
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000).toISOString();

  await db.execute({
    sql: 'INSERT INTO sessions (id, user_id, token, expires_at) VALUES (?, ?, ?, ?)',
    args: [nanoid(), userId, token, expiresAt],
  });

  const jar = await cookies();
  jar.set(COOKIE_NAME, encodeCookie(token), {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: SESSION_DAYS * 24 * 60 * 60,
  });
}

export async function destroySession() {
  const jar = await cookies();
  const token = decodeCookie(jar.get(COOKIE_NAME)?.value);
  if (token) {
    const db = getDb();
    await db.execute({
      sql: 'DELETE FROM sessions WHERE token = ?',
      args: [token],
    });
  }
  jar.delete(COOKIE_NAME);
}

export async function getCurrentUser(): Promise<SessionUser | null> {
  const jar = await cookies();
  const token = decodeCookie(jar.get(COOKIE_NAME)?.value);
  if (!token) return null;

  const db = getDb();
  const result = await db.execute({
    sql: `
      SELECT u.id, u.email, u.name, u.role, COALESCE(u.is_admin, 0) AS is_admin
      FROM sessions s
      JOIN users u ON u.id = s.user_id
      WHERE s.token = ? AND s.expires_at > datetime('now')
    `,
    args: [token],
  });

  const row = result.rows[0];
  if (!row) return null;

  return {
    id: String(row.id),
    email: String(row.email),
    name: String(row.name),
    role: String(row.role) as UserRole,
    isAdmin: Number(row.is_admin) === 1,
  };
}

export async function requireUser() {
  const user = await getCurrentUser();
  if (!user) throw new Error('UNAUTHORIZED');
  return user;
}

export async function requireAdmin() {
  const user = await getCurrentUser();
  if (!user?.isAdmin) throw new Error('FORBIDDEN');
  return user;
}
