'use client';

import Link from 'next/link';
import { FormEvent, useCallback, useEffect, useState } from 'react';
import { useParams } from 'next/navigation';

type ThreadData = {
  conversation: { id: string; title: string; subtitle: string };
  messages: Array<{
    id: string;
    body: string;
    createdAt: string;
    senderName: string;
    mine: boolean;
  }>;
};

export default function ConversationPage() {
  const params = useParams<{ id: string }>();
  const [data, setData] = useState<ThreadData | null>(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const res = await fetch(`/api/dms/${params.id}/messages`);
    const json = await res.json();
    if (!res.ok) {
      setError(json.error || 'Not found');
      return;
    }
    setData(json);
  }, [params.id]);

  useEffect(() => {
    load();
  }, [load]);

  async function send(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    const res = await fetch(`/api/dms/${params.id}/messages`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message }),
    });
    setBusy(false);
    if (!res.ok) {
      const json = await res.json();
      setError(json.error || 'Send failed');
      return;
    }
    setMessage('');
    await load();
  }

  if (error && !data) {
    return (
      <div className="container py-16">
        <p className="text-[var(--danger)]">{error}</p>
        <Link href="/inbox" className="btn btn-ghost mt-4 inline-flex">
          Back to messages
        </Link>
      </div>
    );
  }

  if (!data) {
    return <div className="container py-16 muted">Loading chat…</div>;
  }

  return (
    <div className="container py-8 sm:py-12">
      <Link href="/inbox" className="text-sm font-semibold text-[var(--ink-soft)]">
        ← Messages
      </Link>
      <h1 className="mt-3 font-[family-name:var(--font-display)] text-3xl font-bold">
        {data.conversation.title}
      </h1>
      <p className="muted text-sm">{data.conversation.subtitle}</p>

      <div className="panel mt-6 space-y-3 max-h-[55vh] overflow-y-auto">
        {data.messages.length === 0 && <p className="muted">Say hello.</p>}
        {data.messages.map((m) => (
          <div
            key={m.id}
            className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
              m.mine
                ? 'ml-auto bg-[var(--ink)] text-[#f4faf7]'
                : 'bg-white border border-[var(--line)]'
            }`}
          >
            <p className="mb-1 text-[0.7rem] opacity-70">{m.senderName}</p>
            <p className="whitespace-pre-wrap">{m.body}</p>
          </div>
        ))}
      </div>

      <form onSubmit={send} className="mt-4 flex gap-2">
        <input
          className="flex-1 rounded-full border border-[var(--line)] bg-white px-4 py-3 outline-none focus:border-[var(--ink)]"
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Write a message…"
          required
        />
        <button type="submit" className="btn btn-primary" disabled={busy}>
          Send
        </button>
      </form>
    </div>
  );
}
