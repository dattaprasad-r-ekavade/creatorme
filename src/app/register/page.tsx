'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { FormEvent, Suspense, useState } from 'react';

function RegisterForm() {
  const router = useRouter();
  const params = useSearchParams();
  const defaultRole = params.get('role') === 'creator' ? 'creator' : 'fan';

  const [role, setRole] = useState<'fan' | 'creator'>(defaultRole);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError('');
    setLoading(true);

    const form = new FormData(e.currentTarget);
    const payload = {
      name: String(form.get('name') || ''),
      email: String(form.get('email') || ''),
      password: String(form.get('password') || ''),
      role,
      username: String(form.get('username') || ''),
    };

    const res = await fetch('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    setLoading(false);

    if (!res.ok) {
      setError(data.error || 'Could not register.');
      return;
    }

    router.push(role === 'creator' ? '/dashboard' : '/account');
    router.refresh();
  }

  return (
    <div className="container py-12 sm:py-16">
      <div className="mx-auto max-w-md panel animate-rise">
        <h1 className="font-[family-name:var(--font-display)] text-3xl font-bold">Join CreatorMe</h1>
        <p className="muted mt-2">Support creators with UPI. Creators keep 100%.</p>

        <div className="mt-6 grid grid-cols-2 gap-2 rounded-full bg-[var(--bg-deep)] p-1">
          <button
            type="button"
            className={`rounded-full py-2 text-sm font-semibold ${role === 'fan' ? 'bg-white shadow-sm' : 'text-[var(--muted)]'}`}
            onClick={() => setRole('fan')}
          >
            I&apos;m a fan
          </button>
          <button
            type="button"
            className={`rounded-full py-2 text-sm font-semibold ${role === 'creator' ? 'bg-white shadow-sm' : 'text-[var(--muted)]'}`}
            onClick={() => setRole('creator')}
          >
            I&apos;m a creator
          </button>
        </div>

        <form onSubmit={onSubmit} className="mt-6 space-y-4">
          <div className="field">
            <label htmlFor="name">Name</label>
            <input id="name" name="name" required />
          </div>
          {role === 'creator' && (
            <div className="field">
              <label htmlFor="username">Username</label>
              <input id="username" name="username" placeholder="yourname" required minLength={3} />
            </div>
          )}
          <div className="field">
            <label htmlFor="email">Email</label>
            <input id="email" name="email" type="email" required />
          </div>
          <div className="field">
            <label htmlFor="password">Password</label>
            <input id="password" name="password" type="password" required minLength={6} />
          </div>
          {error && <p className="text-sm text-[var(--danger)]">{error}</p>}
          <button type="submit" className="btn btn-primary w-full" disabled={loading}>
            {loading ? 'Creating…' : 'Create account'}
          </button>
        </form>

        <p className="muted mt-5 text-sm">
          Already have an account? <Link href="/login" className="font-semibold text-[var(--ink)]">Log in</Link>
        </p>
      </div>
    </div>
  );
}

export default function RegisterPage() {
  return (
    <Suspense fallback={<div className="container py-16">Loading…</div>}>
      <RegisterForm />
    </Suspense>
  );
}
