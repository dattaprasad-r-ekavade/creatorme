'use client';

import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';

type TrackEvent = {
  type: string;
  path: string;
  payload: Record<string, unknown>;
  ts: number;
};

function storageId(key: string, storage: Storage) {
  try {
    let id = storage.getItem(key);
    if (!id) {
      id = crypto.randomUUID();
      storage.setItem(key, id);
    }
    return id;
  } catch {
    return crypto.randomUUID();
  }
}

function targetInfo(el: EventTarget | null) {
  if (!(el instanceof HTMLElement)) return { tag: 'unknown', text: '' };
  const text = (el.innerText || el.getAttribute('aria-label') || el.id || '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80);
  return {
    tag: el.tagName.toLowerCase(),
    id: el.id || '',
    className: typeof el.className === 'string' ? el.className.slice(0, 80) : '',
    text,
  };
}

export function BehaviorTracker() {
  const pathname = usePathname();
  const queueRef = useRef<TrackEvent[]>([]);
  const mouseBufRef = useRef<Array<{ x: number; y: number; t: number }>>([]);
  const lastMouseFlush = useRef(0);
  const lastMouseSample = useRef(0);
  const activeMsRef = useRef(0);
  const lastTickRef = useRef(Date.now());
  const visibleRef = useRef(true);
  const idsRef = useRef({ visitorId: '', sessionId: '' });

  useEffect(() => {
    idsRef.current = {
      visitorId: storageId('cm_vid', localStorage),
      sessionId: storageId('cm_sid', sessionStorage),
    };

    const flush = async () => {
      const batch = queueRef.current.splice(0, 80);
      if (mouseBufRef.current.length) {
        batch.push({
          type: 'mouse',
          path: window.location.pathname + window.location.search,
          payload: { points: mouseBufRef.current.splice(0, 40), vw: window.innerWidth, vh: window.innerHeight },
          ts: Date.now(),
        });
      }
      if (!batch.length) return;

      try {
        await fetch('/api/track', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            visitorId: idsRef.current.visitorId,
            sessionId: idsRef.current.sessionId,
            events: batch,
          }),
          keepalive: true,
        });
      } catch {
        // drop on failure
      }
    };

    const enqueue = (type: string, payload: Record<string, unknown> = {}) => {
      queueRef.current.push({
        type,
        path: window.location.pathname + window.location.search,
        payload,
        ts: Date.now(),
      });
      if (queueRef.current.length >= 25) void flush();
    };

    enqueue('page_view', {
      title: document.title,
      referrer: document.referrer.slice(0, 300),
      vw: window.innerWidth,
      vh: window.innerHeight,
    });

    const onMove = (e: MouseEvent) => {
      const now = Date.now();
      if (now - lastMouseSample.current < 400) return;
      lastMouseSample.current = now;
      mouseBufRef.current.push({
        x: Math.round(e.clientX),
        y: Math.round(e.clientY),
        t: now,
      });
      if (mouseBufRef.current.length >= 40 || now - lastMouseFlush.current > 5000) {
        lastMouseFlush.current = now;
        void flush();
      }
    };

    const onClick = (e: MouseEvent) => {
      enqueue('click', {
        x: Math.round(e.clientX),
        y: Math.round(e.clientY),
        button: e.button,
        vw: window.innerWidth,
        vh: window.innerHeight,
        target: targetInfo(e.target),
      });
    };

    let scrollTimer: ReturnType<typeof setTimeout> | null = null;
    const onScroll = () => {
      if (scrollTimer) clearTimeout(scrollTimer);
      scrollTimer = setTimeout(() => {
        const doc = document.documentElement;
        const max = Math.max(doc.scrollHeight - window.innerHeight, 1);
        const depthPct = Math.min(100, Math.round((window.scrollY / max) * 100));
        enqueue('scroll', { depthPct, y: Math.round(window.scrollY) });
      }, 400);
    };

    const onVisibility = () => {
      const visible = document.visibilityState === 'visible';
      visibleRef.current = visible;
      lastTickRef.current = Date.now();
      enqueue('visibility', { visible });
      if (!visible) void flush();
    };

    const heartbeat = setInterval(() => {
      const now = Date.now();
      if (visibleRef.current && document.hasFocus()) {
        const delta = now - lastTickRef.current;
        activeMsRef.current += delta;
        enqueue('heartbeat', { activeMs: delta, totalActiveMs: activeMsRef.current });
      }
      lastTickRef.current = now;
      void flush();
    }, 10000);

    const flushTimer = setInterval(() => void flush(), 8000);

    window.addEventListener('mousemove', onMove, { passive: true });
    window.addEventListener('click', onClick, true);
    window.addEventListener('scroll', onScroll, { passive: true });
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', () => void flush());

    return () => {
      clearInterval(heartbeat);
      clearInterval(flushTimer);
      if (scrollTimer) clearTimeout(scrollTimer);
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('click', onClick, true);
      window.removeEventListener('scroll', onScroll);
      document.removeEventListener('visibilitychange', onVisibility);
      void flush();
    };
  }, [pathname]);

  return null;
}
