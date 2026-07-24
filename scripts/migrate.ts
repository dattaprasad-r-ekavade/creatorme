import { readFileSync } from 'fs';
import { resolve } from 'path';
import { createClient } from '@libsql/client';
import bcrypt from 'bcryptjs';
import { nanoid } from 'nanoid';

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

async function ensureColumn(
  db: ReturnType<typeof createClient>,
  table: string,
  column: string,
  definition: string,
) {
  const info = await db.execute(`PRAGMA table_info(${table})`);
  const exists = info.rows.some((row) => String(row.name) === column);
  if (!exists) {
    await db.execute(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
    console.log(`Added column ${table}.${column}`);
  }
}

async function ensureAdmin(db: ReturnType<typeof createClient>) {
  const email = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD || '';
  const name = (process.env.ADMIN_NAME || 'Admin').trim() || 'Admin';

  if (!email || !password) {
    console.log('Skipping admin seed (set ADMIN_EMAIL and ADMIN_PASSWORD to create one).');
    return;
  }

  if (password.length < 8) {
    throw new Error('ADMIN_PASSWORD must be at least 8 characters.');
  }

  const existing = await db.execute({
    sql: 'SELECT id FROM users WHERE email = ?',
    args: [email],
  });

  if (existing.rows[0]) {
    await db.execute({
      sql: 'UPDATE users SET is_admin = 1 WHERE id = ?',
      args: [String(existing.rows[0].id)],
    });
    console.log(`Admin flag set for ${email}`);
    return;
  }

  const hash = await bcrypt.hash(password, 10);
  await db.execute({
    sql: 'INSERT INTO users (id, email, name, password_hash, role, is_admin) VALUES (?, ?, ?, ?, ?, 1)',
    args: [nanoid(), email, name, hash, 'fan'],
  });
  console.log(`Admin user created: ${email}`);
}

async function main() {
  loadEnvLocal();

  const url = process.env.TURSO_DATABASE_URL;
  const authToken = process.env.TURSO_AUTH_TOKEN;
  if (!url || !authToken) {
    throw new Error('Missing TURSO_DATABASE_URL or TURSO_AUTH_TOKEN in .env.local');
  }

  const db = createClient({ url, authToken });
  const schema = readFileSync(resolve(process.cwd(), 'scripts/schema.sql'), 'utf8');
  const statements = schema
    .split(';')
    .map((s) => s.trim())
    .filter(Boolean);

  for (const sql of statements) {
    await db.execute(sql);
    console.log('OK:', sql.split('\n')[0].slice(0, 72));
  }

  await ensureColumn(db, 'users', 'is_admin', 'INTEGER NOT NULL DEFAULT 0');
  await ensureAdmin(db);

  console.log('\nMigration complete.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
