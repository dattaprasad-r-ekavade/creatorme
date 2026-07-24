'use client';

import Image from 'next/image';
import Link from 'next/link';
import { FormEvent, useCallback, useEffect, useState } from 'react';
import { useParams } from 'next/navigation';

type CreatorPayload = {
  creator: {
    id: string;
    username: string;
    displayName: string;
    bio: string;
    unlockPriceInr: number;
    upiId: string | null;
  };
  isOwner: boolean;
  unlockStatus: 'none' | 'pending' | 'confirmed';
  hasAccess: boolean;
  posts: Array<{
    id: string;
    content: string | null;
    teaser: string | null;
    isLocked: boolean;
    createdAt: string;
  }>;
  payment: { upiUrl: string; qrDataUrl: string; amountInr: number } | null;
};

export default function CreatorPage() {
  const params = useParams<{ username: string }>();
  const username = params.username;

  const [data, setData] = useState<CreatorPayload | null>(null);
  const [error, setError] = useState('');
  const [utr, setUtr] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    const res = await fetch(`/api/creators/${username}`);
    const json = await res.json();
    if (!res.ok) {
      setError(json.error || 'Not found');
      return;
    }
    setData(json);
  }, [username]);

  useEffect(() => {
    load();
  }, [load]);

  async function submitUnlock(e: FormEvent) {
    e.preventDefault();
    if (!data) return;
    setBusy(true);
    setNotice('');
    const res = await fetch('/api/unlocks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ creatorId: data.creator.id, utr }),
    });
    const json = await res.json();
    setBusy(false);
    if (!res.ok) {
      setNotice(json.error || 'Could not submit unlock.');
      if (res.status === 401) {
        window.location.href = `/login?next=/c/${username}`;
      }
      return;
    }
    setNotice('Payment submitted. Waiting for creator confirmation.');
    setUtr('');
    await load();
  }

  async function sendMessage(e: FormEvent) {
    e.preventDefault();
    if (!data) return;
    setBusy(true);
    setNotice('');
    const res = await fetch('/api/dms', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ creatorId: data.creator.id, message }),
    });
    const json = await res.json();
    setBusy(false);
    if (!res.ok) {
      setNotice(json.error || 'Could not send message.');
      return;
    }
    setMessage('');
    window.location.href = `/inbox/${json.conversationId}`;
  }

  if (error) {
    return (
      <div className="container py-16">
        <p className="text-[var(--danger)]">{error}</p>
        <Link href="/explore" className="btn btn-ghost mt-4 inline-flex">
          Back to explore
        </Link>
      </div>
    );
  }

  if (!data) {
    return <div className="container py-16 muted">Loading creator…</div>;
  }

  return (
    <div className="container py-10 sm:py-14">
      <div className="animate-rise">
        <p className="badge">@{data.creator.username}</p>
        <h1 className="mt-3 font-[family-name:var(--font-display)] text-4xl font-bold">
          {data.creator.displayName}
        </h1>
        <p className="muted mt-3 max-w-2xl text-lg leading-relaxed">
          {data.creator.bio || 'This creator has not written a bio yet.'}
        </p>
        <p className="mt-4 text-sm font-semibold">
          Support for ₹{data.creator.unlockPriceInr} · Creator keeps 100%
        </p>
      </div>

      {notice && <p className="mt-6 text-sm font-medium text-[var(--ink-soft)]">{notice}</p>}

      {!data.hasAccess && data.payment && (
        <section className="panel mt-8 animate-rise-delay max-w-xl">
          <h2 className="font-[family-name:var(--font-display)] text-2xl font-bold">
            Support with UPI
          </h2>
          <p className="muted mt-2 text-sm">
            Pay ₹{data.payment.amountInr} to the creator&apos;s UPI, then paste your UTR / reference.
            The creator confirms — we take no cut.
          </p>
          <div className="mt-5 flex flex-col items-start gap-4 sm:flex-row">
            <Image
              src={data.payment.qrDataUrl}
              alt="UPI QR code"
              width={180}
              height={180}
              className="rounded-xl border border-[var(--line)] bg-white p-2 animate-pulse-soft"
              unoptimized
            />
            <div className="space-y-3">
              <a href={data.payment.upiUrl} className="btn btn-accent inline-flex">
                Open UPI app
              </a>
              <p className="text-sm muted">
                Or scan the QR with GPay / PhonePe / Paytm.
              </p>
            </div>
          </div>
          <form onSubmit={submitUnlock} className="mt-6 space-y-3">
            <div className="field">
              <label htmlFor="utr">UPI UTR / reference number</label>
              <input
                id="utr"
                value={utr}
                onChange={(e) => setUtr(e.target.value)}
                placeholder="e.g. 312345678901"
                required
                minLength={6}
              />
            </div>
            <button type="submit" className="btn btn-primary" disabled={busy}>
              {busy ? 'Submitting…' : 'I paid — submit for confirmation'}
            </button>
            {data.unlockStatus === 'pending' && (
              <p className="badge badge-pending">Pending creator confirmation</p>
            )}
          </form>
          <p className="muted mt-4 text-xs">
            Need an account? <Link href="/login" className="underline">Log in</Link> first if submit fails.
          </p>
        </section>
      )}

      {data.hasAccess && !data.isOwner && (
        <section className="panel mt-8 max-w-xl">
          <h2 className="font-[family-name:var(--font-display)] text-2xl font-bold">
            Message this creator
          </h2>
          <form onSubmit={sendMessage} className="mt-4 space-y-3">
            <div className="field">
              <label htmlFor="message">Message</label>
              <textarea
                id="message"
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                required
              />
            </div>
            <button type="submit" className="btn btn-primary" disabled={busy}>
              Send message
            </button>
          </form>
        </section>
      )}

      <section className="mt-10">
        <h2 className="font-[family-name:var(--font-display)] text-2xl font-bold">Posts</h2>
        <div className="mt-5 space-y-4">
          {data.posts.length === 0 && <p className="muted">No posts yet.</p>}
          {data.posts.map((post) => (
            <article key={post.id} className="panel">
              {post.isLocked ? (
                <>
                  <p className="badge">Locked</p>
                  <p className="muted mt-3 text-sm">Unlock to read this message.</p>
                </>
              ) : (
                <>
                  <p className="whitespace-pre-wrap leading-relaxed">{post.content}</p>
                  <p className="muted mt-3 text-xs">{new Date(post.createdAt).toLocaleString('en-IN')}</p>
                </>
              )}
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
