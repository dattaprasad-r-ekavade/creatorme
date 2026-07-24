'use client';

import Link from 'next/link';
import { FormEvent, useCallback, useEffect, useState } from 'react';

type DashboardData = {
  creator: {
    id: string;
    username: string;
    displayName: string;
    bio: string;
    upiId: string;
    unlockPriceInr: number;
    isActive: boolean;
  };
  stats: {
    unlockTotal: number;
    unlockPending: number;
    unlockConfirmed: number;
    earnedInr: number;
    postCount: number;
  };
  posts: Array<{
    id: string;
    content: string;
    isLocked: boolean;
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
  }>;
};

export default function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const res = await fetch('/api/creators/me');
    const json = await res.json();
    if (!res.ok) {
      setError(json.error || 'Unable to load dashboard.');
      return;
    }
    setData(json);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function saveProfile(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!data) return;
    setBusy(true);
    setNotice('');
    const form = new FormData(e.currentTarget);
    const res = await fetch('/api/creators/me', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        displayName: form.get('displayName'),
        bio: form.get('bio'),
        upiId: form.get('upiId'),
        unlockPriceInr: Number(form.get('unlockPriceInr')),
        isActive: form.get('isActive') === 'on',
      }),
    });
    const json = await res.json();
    setBusy(false);
    if (!res.ok) {
      setNotice(json.error || 'Save failed.');
      return;
    }
    setNotice('Profile saved.');
    await load();
  }

  async function publishPost(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setNotice('');
    const form = new FormData(e.currentTarget);
    const res = await fetch('/api/creators/me', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        content: form.get('content'),
        isLocked: form.get('isLocked') === 'on',
      }),
    });
    const json = await res.json();
    setBusy(false);
    if (!res.ok) {
      setNotice(json.error || 'Could not publish.');
      return;
    }
    (e.target as HTMLFormElement).reset();
    setNotice('Post published.');
    await load();
  }

  async function deletePost(id: string) {
    setBusy(true);
    setNotice('');
    const res = await fetch(`/api/posts/${id}`, { method: 'DELETE' });
    const json = await res.json();
    setBusy(false);
    if (!res.ok) {
      setNotice(json.error || 'Delete failed.');
      return;
    }
    setNotice('Post deleted.');
    await load();
  }

  async function resolveUnlock(id: string, action: 'confirm' | 'reject') {
    setBusy(true);
    setNotice('');
    const res = await fetch(`/api/unlocks/${id}/confirm`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action }),
    });
    const json = await res.json();
    setBusy(false);
    if (!res.ok) {
      setNotice(json.error || 'Action failed.');
      return;
    }
    setNotice(action === 'confirm' ? 'Unlock confirmed.' : 'Unlock rejected.');
    await load();
  }

  if (error) {
    return (
      <div className="container py-16">
        <p className="text-[var(--danger)]">{error}</p>
        <Link href="/login" className="btn btn-primary mt-4 inline-flex">
          Log in as creator
        </Link>
      </div>
    );
  }

  if (!data) {
    return <div className="container py-16 muted">Loading dashboard…</div>;
  }

  return (
    <div className="container py-10 sm:py-14 space-y-8">
      <div>
        <h1 className="font-[family-name:var(--font-display)] text-4xl font-bold">Creator dashboard</h1>
        <p className="muted mt-2">
          Public page:{' '}
          <Link href={`/c/${data.creator.username}`} className="font-semibold text-[var(--ink)]">
            /c/{data.creator.username}
          </Link>
          {!data.creator.isActive && (
            <span className="badge badge-danger ml-2">Inactive — hidden from explore</span>
          )}
        </p>
        {notice && <p className="mt-3 text-sm font-medium">{notice}</p>}
      </div>

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          ['Earned (confirmed)', `₹${data.stats.earnedInr}`],
          ['Pending support', data.stats.unlockPending],
          ['Confirmed support', data.stats.unlockConfirmed],
          ['Posts', data.stats.postCount],
        ].map(([label, value]) => (
          <div key={String(label)} className="panel">
            <p className="muted text-xs font-semibold uppercase tracking-wide">{label}</p>
            <p className="mt-1 font-[family-name:var(--font-display)] text-2xl font-bold">{value}</p>
          </div>
        ))}
      </section>

      <section className="panel">
        <h2 className="font-[family-name:var(--font-display)] text-2xl font-bold">Profile & UPI</h2>
        <form onSubmit={saveProfile} className="mt-4 grid gap-4 sm:grid-cols-2">
          <div className="field sm:col-span-2">
            <label htmlFor="displayName">Display name</label>
            <input id="displayName" name="displayName" defaultValue={data.creator.displayName} required />
          </div>
          <div className="field sm:col-span-2">
            <label htmlFor="bio">Bio</label>
            <textarea id="bio" name="bio" defaultValue={data.creator.bio} />
          </div>
          <div className="field">
            <label htmlFor="upiId">UPI ID</label>
            <input
              id="upiId"
              name="upiId"
              defaultValue={data.creator.upiId}
              placeholder="you@okaxis"
            />
          </div>
          <div className="field">
            <label htmlFor="unlockPriceInr">Support price (₹)</label>
            <input
              id="unlockPriceInr"
              name="unlockPriceInr"
              type="number"
              min={1}
              defaultValue={data.creator.unlockPriceInr}
              required
            />
          </div>
          <label className="flex items-center gap-2 text-sm font-semibold sm:col-span-2">
            <input type="checkbox" name="isActive" defaultChecked={data.creator.isActive} />
            Page is active (shown on Explore when UPI is set)
          </label>
          <div className="sm:col-span-2">
            <button type="submit" className="btn btn-primary" disabled={busy}>
              Save profile
            </button>
          </div>
        </form>
      </section>

      <section className="panel">
        <h2 className="font-[family-name:var(--font-display)] text-2xl font-bold">New message post</h2>
        <p className="muted mt-1 text-sm">Images coming later — text posts for now.</p>
        <form onSubmit={publishPost} className="mt-4 space-y-4">
          <div className="field">
            <label htmlFor="content">Content</label>
            <textarea id="content" name="content" required />
          </div>
          <label className="flex items-center gap-2 text-sm font-semibold">
            <input type="checkbox" name="isLocked" defaultChecked />
            Locked until fan unlocks
          </label>
          <button type="submit" className="btn btn-accent" disabled={busy}>
            Publish
          </button>
        </form>
      </section>

      <section className="panel">
        <h2 className="font-[family-name:var(--font-display)] text-2xl font-bold">Support requests</h2>
        <p className="muted mt-1 text-sm">
          Check your UPI app for the UTR, then confirm. Full amount stays with you.
        </p>
        <div className="mt-4 space-y-3">
          {data.unlocks.length === 0 && <p className="muted">No unlocks yet.</p>}
          {data.unlocks.map((u) => (
            <div key={u.id} className="rounded-xl border border-[var(--line)] bg-white/70 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-semibold">{u.fanName}</p>
                  <p className="muted text-xs">{u.fanEmail}</p>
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
              {u.status === 'pending' && (
                <div className="mt-3 flex gap-2">
                  <button
                    type="button"
                    className="btn btn-primary !py-2 !px-3"
                    disabled={busy}
                    onClick={() => resolveUnlock(u.id, 'confirm')}
                  >
                    Confirm payment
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
        <h2 className="font-[family-name:var(--font-display)] text-2xl font-bold">Your posts</h2>
        <div className="mt-4 space-y-3">
          {data.posts.length === 0 && <p className="muted">No posts yet.</p>}
          {data.posts.map((p) => (
            <article key={p.id} className="rounded-xl border border-[var(--line)] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  {p.isLocked ? <span className="badge">Locked</span> : <span className="badge badge-ok">Public</span>}
                  <span className="muted text-xs">{new Date(p.createdAt).toLocaleString('en-IN')}</span>
                </div>
                <button
                  type="button"
                  className="btn btn-ghost !py-2 !px-3"
                  disabled={busy}
                  onClick={() => deletePost(p.id)}
                >
                  Delete
                </button>
              </div>
              <p className="mt-2 whitespace-pre-wrap">{p.content}</p>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
