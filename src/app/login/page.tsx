'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { FormEvent, useState } from 'react';

export default function LoginPage() {
  const router = useRouter();
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError('');
    setLoading(true);

    const form = new FormData(e.currentTarget);
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: String(form.get('email') || ''),
        password: String(form.get('password') || ''),
      }),
    });
    const data = await res.json();
    setLoading(false);

    if (!res.ok) {
      setError(data.error || 'Login failed.');
      return;
    }

    router.push(
      data.isAdmin ? '/admin' : data.role === 'creator' ? '/dashboard' : '/account',
    );
    router.refresh();
  }

  return (
    <div className="container py-12 sm:py-16">
      <div className="mx-auto max-w-md panel animate-rise">
        <h1 className="font-[family-name:var(--font-display)] text-3xl font-bold">Welcome back</h1>
        <p className="muted mt-2">Log in to support creators or manage your page.</p>

        <form onSubmit={onSubmit} className="mt-6 space-y-4">
          <div className="field">
            <label htmlFor="email">Email</label>
            <input id="email" name="email" type="email" required />
          </div>
          <div className="field">
            <label htmlFor="password">Password</label>
            <input id="password" name="password" type="password" required />
          </div>
          {error && <p className="text-sm text-[var(--danger)]">{error}</p>}
          <button type="submit" className="btn btn-primary w-full" disabled={loading}>
            {loading ? 'Signing in…' : 'Log in'}
          </button>
        </form>

        <p className="muted mt-5 text-sm">
          New here? <Link href="/register" className="font-semibold text-[var(--ink)]">Create an account</Link>
        </p>
      </div>
    </div>
  );
}
