'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';

type Unlock = {
  id: string;
  amountInr: number;
  utr: string;
  status: string;
  createdAt: string;
  username: string;
  displayName: string;
};

type Me = {
  id: string;
  name: string;
  email: string;
  role: string;
  isAdmin: boolean;
  username: string | null;
};

export default function AccountPage() {
  const [me, setMe] = useState<Me | null>(null);
  const [unlocks, setUnlocks] = useState<Unlock[] | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([
      fetch('/api/auth/me').then((r) => r.json()),
      fetch('/api/me/unlocks').then(async (r) => {
        const json = await r.json();
        if (!r.ok) throw new Error(json.error || 'Failed to load unlocks');
        return json;
      }),
    ])
      .then(([meJson, unlockJson]) => {
        if (!meJson.user) {
          setError('Login required.');
          return;
        }
        setMe(meJson.user);
        setUnlocks(unlockJson.unlocks);
      })
      .catch((err) => setError(err.message));
  }, []);

  if (error) {
    return (
      <div className="container py-16">
        <p className="text-[var(--danger)]">{error}</p>
        <Link href="/login" className="btn btn-primary mt-4 inline-flex">
          Log in
        </Link>
      </div>
    );
  }

  if (!me || !unlocks) {
    return <div className="container py-16 muted">Loading account…</div>;
  }

  return (
    <div className="container py-10 sm:py-14 space-y-8">
      <div>
        <h1 className="font-[family-name:var(--font-display)] text-4xl font-bold">My account</h1>
        <p className="muted mt-2">
          {me.name} · {me.email} · {me.role}
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Link href="/explore" className="btn btn-ghost !py-2 !px-3">
            Explore
          </Link>
          <Link href="/inbox" className="btn btn-ghost !py-2 !px-3">
            Messages
          </Link>
          {me.role === 'creator' && (
            <Link href="/dashboard" className="btn btn-primary !py-2 !px-3">
              Creator dashboard
            </Link>
          )}
          {me.isAdmin && (
            <Link href="/admin" className="btn btn-accent !py-2 !px-3">
              Admin
            </Link>
          )}
        </div>
      </div>

      <section className="panel">
        <h2 className="font-[family-name:var(--font-display)] text-2xl font-bold">My support</h2>
        <p className="muted mt-1 text-sm">Track pending and confirmed support for creators.</p>
        <div className="mt-4 space-y-3">
          {unlocks.length === 0 && (
            <div>
              <p className="muted">No unlocks yet.</p>
              <Link href="/explore" className="btn btn-accent mt-4 inline-flex">
                Browse creators
              </Link>
            </div>
          )}
          {unlocks.map((u) => (
            <div key={u.id} className="rounded-xl border border-[var(--line)] bg-white/70 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <Link href={`/c/${u.username}`} className="font-semibold hover:underline">
                    {u.displayName}
                  </Link>
                  <p className="muted text-xs">@{u.username}</p>
                </div>
                <span
                  className={`badge ${
                    u.status === 'confirmed'
                      ? 'badge-ok'
                      : u.status === 'rejected'
                        ? 'badge-danger'
                        : 'badge-pending'
                  }`}
                >
                  {u.status}
                </span>
              </div>
              <p className="mt-2 text-sm">
                ₹{u.amountInr} · UTR: <span className="font-mono">{u.utr || '—'}</span>
              </p>
              <p className="muted mt-1 text-xs">{new Date(u.createdAt).toLocaleString('en-IN')}</p>
              {u.status === 'confirmed' && (
                <Link href={`/c/${u.username}`} className="btn btn-ghost !py-2 !px-3 mt-3 inline-flex">
                  Open creator page
                </Link>
              )}
              {u.status === 'pending' && (
                <p className="muted mt-2 text-sm">Waiting for the creator to confirm your UPI payment.</p>
              )}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
