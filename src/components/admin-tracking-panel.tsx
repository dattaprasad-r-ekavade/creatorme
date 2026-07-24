'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';

type TrackingData = {
  retentionDays: number;
  stats: {
    visitors: number;
    events: number;
    activeMs: number;
    clicks: number;
    mouseBatches: number;
  };
  visitors: Array<{
    id: string;
    visitorId: string;
    sessionId: string;
    activeMs: number;
    pageCount: number;
    ip: string;
    userAgent: string;
    startedAt: string;
    lastSeenAt: string;
    name: string | null;
    email: string | null;
  }>;
  pages: Array<{
    path: string;
    views: number;
    clicks: number;
    heartbeats: number;
    sessions: number;
  }>;
  events: Array<{
    id: string;
    type: string;
    path: string;
    payload: string;
    ip: string;
    createdAt: string;
    name: string | null;
    email: string | null;
  }>;
  clicks: Array<{ path: string; payload: string; createdAt: string }>;
  mouse: Array<{ path: string; payload: string; createdAt: string }>;
};

function formatMs(ms: number) {
  const s = Math.round(ms / 1000);
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  const rem = s % 60;
  if (m < 60) return `${m}m ${rem}s`;
  const h = Math.floor(m / 60);
  return `${h}h ${m % 60}m`;
}

function parsePoints(payload: string): Array<{ x: number; y: number }> {
  try {
    const data = JSON.parse(payload);
    if (Array.isArray(data.points)) {
      return data.points
        .map((p: { x?: number; y?: number }) => ({ x: Number(p.x), y: Number(p.y) }))
        .filter((p: { x: number; y: number }) => Number.isFinite(p.x) && Number.isFinite(p.y));
    }
    if (Number.isFinite(data.x) && Number.isFinite(data.y)) {
      return [{ x: Number(data.x), y: Number(data.y) }];
    }
  } catch {
    // ignore
  }
  return [];
}

export function AdminTrackingPanel() {
  const [data, setData] = useState<TrackingData | null>(null);
  const [error, setError] = useState('');
  const [pathFilter, setPathFilter] = useState('all');

  const load = useCallback(async () => {
    const res = await fetch('/api/admin/tracking');
    const json = await res.json();
    if (!res.ok) {
      setError(json.error || 'Failed to load tracking');
      return;
    }
    setData(json);
  }, []);

  useEffect(() => {
    load();
    const id = setInterval(load, 15000);
    return () => clearInterval(id);
  }, [load]);

  const paths = useMemo(() => {
    if (!data) return [] as string[];
    return Array.from(new Set(data.pages.map((p) => p.path))).sort();
  }, [data]);

  const heatmap = useMemo(() => {
    if (!data) return [] as Array<{ x: number; y: number; kind: 'click' | 'mouse' }>;
    const points: Array<{ x: number; y: number; kind: 'click' | 'mouse' }> = [];
    for (const c of data.clicks) {
      if (pathFilter !== 'all' && c.path !== pathFilter) continue;
      for (const p of parsePoints(c.payload)) points.push({ ...p, kind: 'click' });
    }
    for (const m of data.mouse) {
      if (pathFilter !== 'all' && m.path !== pathFilter) continue;
      for (const p of parsePoints(m.payload)) points.push({ ...p, kind: 'mouse' });
    }
    return points.slice(0, 800);
  }, [data, pathFilter]);

  if (error) return <p className="text-[var(--danger)] text-sm">{error}</p>;
  if (!data) return <p className="muted text-sm">Loading behavior tracking…</p>;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-[family-name:var(--font-display)] text-2xl font-bold">
          Behavior tracking
        </h2>
        <p className="muted mt-1 text-sm">
          Time-on-site, clicks, sampled mouse paths. Auto-deleted after {data.retentionDays} days.
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {[
          ['Visitor sessions', data.stats.visitors],
          ['Events', data.stats.events],
          ['Active time', formatMs(data.stats.activeMs)],
          ['Clicks', data.stats.clicks],
          ['Mouse batches', data.stats.mouseBatches],
        ].map(([label, value]) => (
          <div key={String(label)} className="rounded-xl border border-[var(--line)] bg-white/60 p-3">
            <p className="muted text-xs font-semibold uppercase tracking-wide">{label}</p>
            <p className="mt-1 font-[family-name:var(--font-display)] text-2xl font-bold">{value}</p>
          </div>
        ))}
      </div>

      <div className="rounded-xl border border-[var(--line)] p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-semibold">Pointer map (sampled)</h3>
          <select
            className="rounded-lg border border-[var(--line)] bg-white px-3 py-1.5 text-sm"
            value={pathFilter}
            onChange={(e) => setPathFilter(e.target.value)}
          >
            <option value="all">All paths</option>
            {paths.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </div>
        <div className="relative mt-3 h-56 overflow-hidden rounded-lg bg-[linear-gradient(180deg,#e8f0ec,#f7faf8)] border border-[var(--line)]">
          {heatmap.map((p, i) => (
            <span
              key={`${p.kind}-${i}-${p.x}-${p.y}`}
              title={`${p.kind} ${p.x},${p.y}`}
              className="absolute rounded-full"
              style={{
                left: `${Math.min(98, Math.max(0, (p.x / 1280) * 100))}%`,
                top: `${Math.min(98, Math.max(0, (p.y / 800) * 100))}%`,
                width: p.kind === 'click' ? 10 : 6,
                height: p.kind === 'click' ? 10 : 6,
                background: p.kind === 'click' ? 'rgba(192,127,5,0.85)' : 'rgba(11,61,46,0.35)',
                transform: 'translate(-50%, -50%)',
              }}
            />
          ))}
          {heatmap.length === 0 && (
            <p className="muted absolute inset-0 flex items-center justify-center text-sm">
              No pointer samples yet — browse the site to generate data.
            </p>
          )}
        </div>
        <p className="muted mt-2 text-xs">Green = mouse samples · Gold = clicks (approx viewport map)</p>
      </div>

      <div className="rounded-xl border border-[var(--line)] p-4">
        <h3 className="font-semibold">Pages</h3>
        <div className="mt-3 space-y-2 max-h-56 overflow-y-auto">
          {data.pages.length === 0 && <p className="muted text-sm">No page views yet.</p>}
          {data.pages.map((p) => (
            <div key={p.path} className="flex flex-wrap items-center justify-between gap-2 text-sm border-b border-[var(--line)]/60 py-2">
              <code className="text-xs">{p.path || '/'}</code>
              <span className="muted text-xs">
                {p.views} views · {p.clicks} clicks · {p.sessions} sessions
              </span>
            </div>
          ))}
        </div>
      </div>

      <div className="rounded-xl border border-[var(--line)] p-4">
        <h3 className="font-semibold">Visitor sessions (time on site)</h3>
        <div className="mt-3 space-y-2 max-h-72 overflow-y-auto">
          {data.visitors.map((v) => (
            <div key={v.id} className="rounded-lg border border-[var(--line)] p-3 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-semibold">
                  {v.name || 'Anonymous'}
                  {v.email ? ` <${v.email}>` : ''}
                </p>
                <span className="badge">{formatMs(v.activeMs)} active</span>
              </div>
              <p className="muted mt-1 text-xs">
                {v.pageCount} pages · {v.ip || 'no-ip'} · last {new Date(v.lastSeenAt).toLocaleString('en-IN')}
              </p>
              <p className="muted mt-1 text-[0.7rem] break-all">{v.userAgent.slice(0, 140)}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="rounded-xl border border-[var(--line)] p-4">
        <h3 className="font-semibold">Live event stream</h3>
        <div className="mt-3 space-y-2 max-h-72 overflow-y-auto">
          {data.events.map((e) => (
            <div key={e.id} className="rounded-lg border border-[var(--line)] p-2 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono font-semibold">{e.type}</span>
                <span className="muted">{new Date(e.createdAt).toLocaleString('en-IN')}</span>
              </div>
              <p className="muted mt-1">
                {e.path} · {e.name || 'anon'}
                {e.email ? ` <${e.email}>` : ''}
                {e.ip ? ` · ${e.ip}` : ''}
              </p>
              <p className="mt-1 break-all font-mono text-[0.65rem] text-[var(--muted)]">
                {e.payload.slice(0, 220)}
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
