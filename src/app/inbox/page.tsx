'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';

type Conversation = {
  id: string;
  otherName: string;
  otherLabel: string;
  lastMessage: string | null;
  createdAt: string;
};

export default function InboxPage() {
  const [items, setItems] = useState<Conversation[] | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    fetch('/api/dms')
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || 'Failed');
        setItems(json.conversations);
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

  if (!items) {
    return <div className="container py-16 muted">Loading messages…</div>;
  }

  return (
    <div className="container py-10 sm:py-14">
      <h1 className="font-[family-name:var(--font-display)] text-4xl font-bold">Messages</h1>
      <p className="muted mt-2">Chat with creators after a confirmed UPI support payment.</p>

      <div className="mt-8 space-y-3">
        {items.length === 0 && (
          <div className="panel">
            <p className="font-semibold">No conversations yet.</p>
            <Link href="/explore" className="btn btn-ghost mt-4 inline-flex">
              Explore creators
            </Link>
          </div>
        )}
        {items.map((c) => (
          <Link key={c.id} href={`/inbox/${c.id}`} className="panel block hover:shadow-md transition">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-semibold">{c.otherName}</p>
                <p className="muted text-xs">{c.otherLabel}</p>
              </div>
              <p className="muted text-xs">{new Date(c.createdAt).toLocaleDateString('en-IN')}</p>
            </div>
            <p className="mt-2 line-clamp-2 text-sm">{c.lastMessage || 'No messages yet.'}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}
