'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';

type Overview = {
  stats: {
    users: number;
    creators: number;
    unlocks: number;
    posts: number;
    messages: number;
    unlockByStatus: Array<{ status: string; count: number; totalInr: number }>;
  };
  users: Array<{
    id: string;
    email: string;
    name: string;
    role: string;
    isAdmin: boolean;
    createdAt: string;
  }>;
  creators: Array<{
    id: string;
    username: string;
    displayName: string;
    email: string;
    upiId: string;
    unlockPriceInr: number;
    isActive: boolean;
    createdAt: string;
  }>;
  unlocks: Array<{
    id: string;
    amountInr: number;
    utr: string;
    status: string;
    createdAt: string;
    fanName: string;
    fanEmail: string;
    creatorUsername: string;
    creatorName: string;
  }>;
  posts: Array<{
    id: string;
    content: string;
    isLocked: boolean;
    createdAt: string;
    username: string;
    displayName: string;
  }>;
};

export default function AdminPage() {
  const [data, setData] = useState<Overview | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    const res = await fetch('/api/admin/overview');
    const json = await res.json();
    if (!res.ok) {
      setError(json.error || 'Admin access required.');
      return;
    }
    setData(json);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function toggleAdmin(id: string, isAdmin: boolean) {
    setBusy(true);
    setNotice('');
    const res = await fetch(`/api/admin/users/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isAdmin }),
    });
    const json = await res.json();
    setBusy(false);
    if (!res.ok) {
      setNotice(json.error || 'Failed');
      return;
    }
    await load();
  }

  async function toggleCreator(id: string, isActive: boolean) {
    setBusy(true);
    await fetch(`/api/admin/creators/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isActive }),
    });
    setBusy(false);
    await load();
  }

  async function resolveUnlock(id: string, action: 'confirm' | 'reject') {
    setBusy(true);
    await fetch(`/api/admin/unlocks/${id}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action }),
    });
    setBusy(false);
    await load();
  }

  async function deletePost(id: string) {
    setBusy(true);
    await fetch(`/api/admin/posts/${id}`, { method: 'DELETE' });
    setBusy(false);
    await load();
  }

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

  if (!data) {
    return <div className="container py-16 muted">Loading admin…</div>;
  }

  return (
    <div className="container py-10 sm:py-14 space-y-8">
      <div>
        <h1 className="font-[family-name:var(--font-display)] text-4xl font-bold">Admin</h1>
        <p className="muted mt-2">Platform overview, moderation, and unlock disputes.</p>
        {notice && <p className="mt-2 text-sm text-[var(--danger)]">{notice}</p>}
      </div>

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {[
          ['Users', data.stats.users],
          ['Creators', data.stats.creators],
          ['Unlocks', data.stats.unlocks],
          ['Posts', data.stats.posts],
          ['Messages', data.stats.messages],
        ].map(([label, value]) => (
          <div key={String(label)} className="panel">
            <p className="muted text-xs font-semibold uppercase tracking-wide">{label}</p>
            <p className="mt-1 font-[family-name:var(--font-display)] text-3xl font-bold">{value}</p>
          </div>
        ))}
      </section>

      <section className="panel">
        <h2 className="font-[family-name:var(--font-display)] text-2xl font-bold">Support payments</h2>
        <div className="mt-3 flex flex-wrap gap-3">
          {data.stats.unlockByStatus.map((s) => (
            <span key={s.status} className="badge">
              {s.status}: {s.count} (₹{s.totalInr})
            </span>
          ))}
          {data.stats.unlockByStatus.length === 0 && <p className="muted">No support payments yet.</p>}
        </div>
      </section>

      <section className="panel">
        <h2 className="font-[family-name:var(--font-display)] text-2xl font-bold">Users</h2>
        <div className="mt-4 space-y-3">
          {data.users.map((u) => (
            <div key={u.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--line)] p-3">
              <div>
                <p className="font-semibold">{u.name}</p>
                <p className="muted text-xs">
                  {u.email} · {u.role}
                  {u.isAdmin ? ' · admin' : ''}
                </p>
              </div>
              <button
                type="button"
                className="btn btn-ghost !py-2 !px-3"
                disabled={busy}
                onClick={() => toggleAdmin(u.id, !u.isAdmin)}
              >
                {u.isAdmin ? 'Revoke admin' : 'Make admin'}
              </button>
            </div>
          ))}
        </div>
      </section>

      <section className="panel">
        <h2 className="font-[family-name:var(--font-display)] text-2xl font-bold">Creators</h2>
        <div className="mt-4 space-y-3">
          {data.creators.map((c) => (
            <div key={c.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--line)] p-3">
              <div>
                <Link href={`/c/${c.username}`} className="font-semibold hover:underline">
                  {c.displayName} @{c.username}
                </Link>
                <p className="muted text-xs">
                  {c.email} · ₹{c.unlockPriceInr} · {c.upiId || 'no UPI'} ·{' '}
                  {c.isActive ? 'active' : 'inactive'}
                </p>
              </div>
              <button
                type="button"
                className="btn btn-ghost !py-2 !px-3"
                disabled={busy}
                onClick={() => toggleCreator(c.id, !c.isActive)}
              >
                {c.isActive ? 'Deactivate' : 'Activate'}
              </button>
            </div>
          ))}
        </div>
      </section>

      <section className="panel">
        <h2 className="font-[family-name:var(--font-display)] text-2xl font-bold">Support payments</h2>
        <div className="mt-4 space-y-3">
          {data.unlocks.map((u) => (
            <div key={u.id} className="rounded-xl border border-[var(--line)] p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-semibold">
                  {u.fanName} → @{u.creatorUsername}
                </p>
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
              <p className="muted text-xs mt-1">
                ₹{u.amountInr} · UTR {u.utr || '—'} · {u.fanEmail}
              </p>
              {u.status === 'pending' && (
                <div className="mt-2 flex gap-2">
                  <button
                    type="button"
                    className="btn btn-primary !py-2 !px-3"
                    disabled={busy}
                    onClick={() => resolveUnlock(u.id, 'confirm')}
                  >
                    Confirm
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost !py-2 !px-3"
                    disabled={busy}
                    onClick={() => resolveUnlock(u.id, 'reject')}
                  >
                    Reject
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      </section>

      <section className="panel">
        <h2 className="font-[family-name:var(--font-display)] text-2xl font-bold">Posts</h2>
        <div className="mt-4 space-y-3">
          {data.posts.map((p) => (
            <div key={p.id} className="rounded-xl border border-[var(--line)] p-3">
              <p className="text-sm font-semibold">
                @{p.username} · {p.isLocked ? 'locked' : 'public'}
              </p>
              <p className="mt-1 text-sm line-clamp-3">{p.content}</p>
              <button
                type="button"
                className="btn btn-ghost !py-2 !px-3 mt-2"
                disabled={busy}
                onClick={() => deletePost(p.id)}
              >
                Delete post
              </button>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
