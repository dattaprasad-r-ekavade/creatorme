import Link from 'next/link';
import { getDb } from '@/lib/db';

export const dynamic = 'force-dynamic';

export default async function ExplorePage() {
  const db = getDb();
  const result = await db.execute(`
    SELECT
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

  const creators = result.rows;

  return (
    <div className="container py-12 sm:py-16">
      <h1 className="font-[family-name:var(--font-display)] text-4xl font-bold animate-rise">
        Explore creators
      </h1>
      <p className="muted mt-3 max-w-xl animate-rise-delay">
        Support creators with UPI and unlock their posts. Creators receive the full amount.
      </p>

      {creators.length === 0 ? (
        <div className="panel mt-10">
          <p className="font-semibold">No live creators yet.</p>
          <p className="muted mt-2">
            Creators appear here after they add a UPI ID in their dashboard.
          </p>
          <Link href="/register?role=creator" className="btn btn-accent mt-5 inline-flex">
            Become the first
          </Link>
        </div>
      ) : (
        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {creators.map((c) => (
            <Link
              key={String(c.username)}
              href={`/c/${c.username}`}
              className="panel block transition hover:-translate-y-0.5 hover:shadow-md"
            >
              <p className="font-[family-name:var(--font-display)] text-xl font-bold">
                {String(c.display_name)}
              </p>
              <p className="muted text-sm">@{String(c.username)}</p>
              <p className="mt-3 line-clamp-3 text-sm leading-relaxed">
                {String(c.bio) || 'No bio yet.'}
              </p>
              <div className="mt-4 flex items-center justify-between text-sm font-semibold">
                <span>₹{Number(c.unlock_price_inr)} support</span>
                <span className="muted">{Number(c.post_count)} posts</span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
