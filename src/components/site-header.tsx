import Link from 'next/link';
import { getCurrentUser } from '@/lib/auth';
import { getDb } from '@/lib/db';
import { LogoutButton } from './logout-button';

export async function SiteHeader() {
  const user = await getCurrentUser();
  let username: string | null = null;

  if (user?.role === 'creator') {
    try {
      const db = getDb();
      const result = await db.execute({
        sql: 'SELECT username FROM creators WHERE user_id = ?',
        args: [user.id],
      });
      username = result.rows[0] ? String(result.rows[0].username) : null;
    } catch {
      username = null;
    }
  }

  return (
    <header className="sticky top-0 z-40 border-b border-[var(--line)]/70 bg-[color-mix(in_srgb,var(--bg)_82%,white)]/80 backdrop-blur-md">
      <div className="container flex items-center justify-between gap-4 py-3.5">
        <Link href="/" className="font-[family-name:var(--font-display)] text-2xl font-extrabold tracking-tight text-[var(--ink)]">
          Creator<span className="text-[var(--accent-deep)]">Me</span>
        </Link>

        <nav className="flex items-center gap-2 sm:gap-3 text-sm font-semibold">
          <Link href="/explore" className="px-2 py-1 text-[var(--ink-soft)] hover:text-[var(--ink)]">
            Explore
          </Link>
          {user ? (
            <>
              <Link href="/account" className="px-2 py-1 text-[var(--ink-soft)] hover:text-[var(--ink)]">
                Account
              </Link>
              <Link href="/inbox" className="px-2 py-1 text-[var(--ink-soft)] hover:text-[var(--ink)]">
                Messages
              </Link>
              {user.role === 'creator' && (
                <>
                  <Link href="/dashboard" className="px-2 py-1 text-[var(--ink-soft)] hover:text-[var(--ink)]">
                    Dashboard
                  </Link>
                  {username && (
                    <Link href={`/c/${username}`} className="hidden sm:inline px-2 py-1 text-[var(--ink-soft)] hover:text-[var(--ink)]">
                      My page
                    </Link>
                  )}
                </>
              )}
              {user.isAdmin && (
                <Link href="/admin" className="px-2 py-1 text-[var(--accent-deep)] hover:text-[var(--ink)]">
                  Admin
                </Link>
              )}
              <span className="hidden md:inline muted text-xs font-medium">{user.name}</span>
              <LogoutButton />
            </>
          ) : (
            <>
              <Link href="/login" className="btn btn-ghost !py-2 !px-3">
                Log in
              </Link>
              <Link href="/register" className="btn btn-primary !py-2 !px-3">
                Join
              </Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
