/**
 * Full E2E: fan, creator, admin.
 * Run: npm run test:e2e  (dev server must be running)
 */

import { readFileSync } from 'fs';
import { resolve } from 'path';

function loadEnvLocal() {
  try {
    const raw = readFileSync(resolve(process.cwd(), '.env.local'), 'utf8');
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eq = trimmed.indexOf('=');
      if (eq === -1) continue;
      const key = trimmed.slice(0, eq);
      const value = trimmed.slice(eq + 1);
      if (!process.env[key]) process.env[key] = value;
    }
  } catch {
    // ignore
  }
}

loadEnvLocal();

const BASE = process.env.BASE_URL || 'http://localhost:3000';
const ADMIN_EMAIL = process.env.ADMIN_EMAIL;
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD;

if (!ADMIN_EMAIL || !ADMIN_PASSWORD) {
  console.error('Set ADMIN_EMAIL and ADMIN_PASSWORD in the environment (or .env.local) to run admin E2E.');
  process.exit(1);
}

type Jar = Map<string, string>;

function storeCookies(jar: Jar, res: Response) {
  const raw = res.headers.getSetCookie?.() ?? [];
  for (const line of raw) {
    const part = line.split(';')[0];
    const eq = part.indexOf('=');
    if (eq > 0) jar.set(part.slice(0, eq), part.slice(eq + 1));
  }
}

function cookieHeader(jar: Jar) {
  return [...jar.entries()].map(([k, v]) => `${k}=${v}`).join('; ');
}

async function req(jar: Jar, path: string, init: RequestInit = {}) {
  const headers = new Headers(init.headers);
  const cookie = cookieHeader(jar);
  if (cookie) headers.set('cookie', cookie);
  if (init.body && !headers.has('content-type')) {
    headers.set('content-type', 'application/json');
  }
  const res = await fetch(`${BASE}${path}`, { ...init, headers });
  storeCookies(jar, res);
  const text = await res.text();
  let json: unknown = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = text;
  }
  return { res, json, text };
}

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}

async function main() {
  const stamp = Date.now();
  const creatorJar: Jar = new Map();
  const fanJar: Jar = new Map();
  const adminJar: Jar = new Map();

  console.log('--- Landing ---');
  let r = await req(new Map(), '/');
  assert(r.res.ok, 'landing failed');
  assert(r.text.includes('Support creators'), 'support headline missing');
  assert(!/blue tick|twitter|elon|\bDMs\b/i.test(r.text), 'landing has unwanted marketing terms');

  console.log('--- Creator flow ---');
  const creatorUser = `creator${stamp}`;
  r = await req(creatorJar, '/api/auth/register', {
    method: 'POST',
    body: JSON.stringify({
      name: 'Creator One',
      email: `${creatorUser}@test.local`,
      password: 'secret12',
      role: 'creator',
      username: creatorUser,
    }),
  });
  assert(r.res.ok, `creator register: ${r.text}`);

  r = await req(creatorJar, '/api/creators/me', {
    method: 'PATCH',
    body: JSON.stringify({
      displayName: 'Creator One',
      bio: 'Generic creator bio for testing.',
      upiId: 'creator@oksbi',
      unlockPriceInr: 49,
      isActive: true,
    }),
  });
  assert(r.res.ok, `creator profile: ${r.text}`);

  r = await req(creatorJar, '/api/creators/me', {
    method: 'POST',
    body: JSON.stringify({ content: 'Secret message for unlocked fans.', isLocked: true }),
  });
  assert(r.res.ok, `publish: ${r.text}`);
  const postId = (r.json as { id: string }).id;

  r = await req(creatorJar, '/api/creators/me');
  const dash = r.json as {
    stats: { postCount: number; earnedInr: number };
    creator: { isActive: boolean };
  };
  assert(dash.stats.postCount === 1, 'post count should be 1');
  assert(dash.creator.isActive === true, 'creator should be active');

  console.log('--- Public lock + no content leak ---');
  r = await req(new Map(), `/api/creators/${creatorUser}`);
  const pub = r.json as {
    hasAccess: boolean;
    posts: Array<{ isLocked: boolean; content: string | null; teaser: string | null }>;
    creator: { id: string };
    payment: { qrDataUrl: string } | null;
  };
  assert(pub.hasAccess === false, 'no access for stranger');
  assert(pub.posts[0].isLocked === true, 'post locked');
  assert(pub.posts[0].content === null, 'content must be null');
  assert(pub.posts[0].teaser === null, 'teaser must not leak');
  assert(!!pub.payment?.qrDataUrl, 'QR required');
  const creatorId = pub.creator.id;

  console.log('--- Fan flow ---');
  r = await req(fanJar, '/api/auth/register', {
    method: 'POST',
    body: JSON.stringify({
      name: 'Fan One',
      email: `fan${stamp}@test.local`,
      password: 'secret12',
      role: 'fan',
    }),
  });
  assert(r.res.ok, `fan register: ${r.text}`);

  r = await req(fanJar, '/api/dms', {
    method: 'POST',
    body: JSON.stringify({ creatorId, message: 'hi' }),
  });
  assert(r.res.status === 403, 'message blocked before unlock');

  r = await req(fanJar, '/api/unlocks', {
    method: 'POST',
    body: JSON.stringify({ creatorId, utr: `UTR${stamp}` }),
  });
  assert(r.res.ok, `unlock submit: ${r.text}`);
  const unlockId = (r.json as { id: string }).id;

  r = await req(fanJar, '/api/me/unlocks');
  const myUnlocks = r.json as { unlocks: Array<{ status: string; username: string }> };
  assert(myUnlocks.unlocks.length >= 1, 'fan unlocks list empty');
  assert(myUnlocks.unlocks[0].status === 'pending', 'expected pending');

  r = await req(fanJar, `/api/creators/${creatorUser}`);
  assert((r.json as { hasAccess: boolean }).hasAccess === false, 'pending != access');

  console.log('--- Creator confirms ---');
  r = await req(creatorJar, `/api/unlocks/${unlockId}/confirm`, {
    method: 'POST',
    body: JSON.stringify({ action: 'confirm' }),
  });
  assert(r.res.ok, `confirm: ${r.text}`);

  r = await req(fanJar, `/api/creators/${creatorUser}`);
  const opened = r.json as { hasAccess: boolean; posts: Array<{ content: string | null }> };
  assert(opened.hasAccess === true, 'should have access');
  assert(opened.posts[0].content?.includes('Secret message'), 'content unlocked');

  r = await req(fanJar, '/api/dms', {
    method: 'POST',
    body: JSON.stringify({ creatorId, message: 'Thanks for confirming.' }),
  });
  assert(r.res.ok, `dm: ${r.text}`);
  const conversationId = (r.json as { conversationId: string }).conversationId;

  r = await req(creatorJar, `/api/dms/${conversationId}/messages`, {
    method: 'POST',
    body: JSON.stringify({ message: 'Welcome!' }),
  });
  assert(r.res.ok, `reply: ${r.text}`);

  r = await req(creatorJar, '/api/creators/me');
  assert((r.json as { stats: { earnedInr: number } }).stats.earnedInr === 49, 'earned should be 49');

  console.log('--- Creator delete post ---');
  r = await req(creatorJar, '/api/creators/me', {
    method: 'POST',
    body: JSON.stringify({ content: 'Temp post to delete', isLocked: false }),
  });
  const tempPostId = (r.json as { id: string }).id;
  r = await req(creatorJar, `/api/posts/${tempPostId}`, { method: 'DELETE' });
  assert(r.res.ok, `delete post: ${r.text}`);

  console.log('--- Creator deactivate ---');
  r = await req(creatorJar, '/api/creators/me', {
    method: 'PATCH',
    body: JSON.stringify({ isActive: false }),
  });
  assert(r.res.ok, `deactivate: ${r.text}`);
  r = await req(new Map(), `/api/creators/${creatorUser}`);
  assert(r.res.status === 404, 'inactive creator should 404');
  r = await req(creatorJar, '/api/creators/me', {
    method: 'PATCH',
    body: JSON.stringify({
      displayName: 'Creator One',
      bio: 'Generic creator bio for testing.',
      upiId: 'creator@oksbi',
      unlockPriceInr: 49,
      isActive: true,
    }),
  });
  assert(r.res.ok, `reactivate: ${r.text}`);

  console.log('--- Admin flow ---');
  r = await req(adminJar, '/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email: ADMIN_EMAIL, password: ADMIN_PASSWORD }),
  });
  assert(r.res.ok, `admin login: ${r.text}`);
  assert((r.json as { isAdmin: boolean }).isAdmin === true, 'admin flag missing on login');

  r = await req(adminJar, '/api/admin/overview');
  assert(r.res.ok, `admin overview: ${r.text}`);
  const overview = r.json as {
    stats: { users: number; creators: number };
    creators: Array<{ id: string; username: string }>;
    unlocks: Array<{ id: string }>;
    posts: Array<{ id: string }>;
    users: Array<{ id: string; email: string; isAdmin: boolean }>;
  };
  assert(overview.stats.users >= 3, 'expected users in stats');
  assert(overview.creators.some((c) => c.username === creatorUser), 'creator missing in admin');

  const fanUser = overview.users.find((u) => u.email === `fan${stamp}@test.local`);
  assert(fanUser, 'fan user missing in admin list');

  r = await req(adminJar, `/api/admin/users/${fanUser!.id}`, {
    method: 'PATCH',
    body: JSON.stringify({ isAdmin: true }),
  });
  assert(r.res.ok, `promote fan: ${r.text}`);
  r = await req(adminJar, `/api/admin/users/${fanUser!.id}`, {
    method: 'PATCH',
    body: JSON.stringify({ isAdmin: false }),
  });
  assert(r.res.ok, `demote fan: ${r.text}`);

  r = await req(adminJar, `/api/admin/creators/${creatorId}`, {
    method: 'PATCH',
    body: JSON.stringify({ isActive: false }),
  });
  assert(r.res.ok, `admin deactivate: ${r.text}`);
  r = await req(new Map(), `/api/creators/${creatorUser}`);
  assert(r.res.status === 404, 'admin-deactivated creator 404');
  r = await req(adminJar, `/api/admin/creators/${creatorId}`, {
    method: 'PATCH',
    body: JSON.stringify({ isActive: true }),
  });
  assert(r.res.ok, `admin reactivate: ${r.text}`);

  r = await req(adminJar, `/api/admin/posts/${postId}`, { method: 'DELETE' });
  assert(r.res.ok, `admin delete post: ${r.text}`);

  console.log('--- Non-admin blocked ---');
  r = await req(fanJar, '/api/admin/overview');
  assert(r.res.status === 403, 'fan must not access admin');

  console.log('--- Pages render ---');
  for (const path of ['/', '/explore', '/account', '/admin', '/dashboard', '/login', '/register']) {
    const jar = path === '/admin' ? adminJar : path === '/dashboard' ? creatorJar : path === '/account' ? fanJar : new Map();
    r = await req(jar, path);
    assert(r.res.ok, `page ${path}: ${r.res.status}`);
  }

  console.log('\nE2E PASSED (fan + creator + admin)');
}

main().catch((err) => {
  console.error('\nE2E FAILED:', err.message || err);
  process.exit(1);
});
