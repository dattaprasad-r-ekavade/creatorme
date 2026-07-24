import { getDb } from './db';

export const TRACKING_RETENTION_DAYS = 7;

export async function purgeExpiredTracking() {
  const db = getDb();
  const cutoff = new Date(
    Date.now() - TRACKING_RETENTION_DAYS * 24 * 60 * 60 * 1000,
  ).toISOString();

  await db.execute({
    sql: 'DELETE FROM tracking_events WHERE created_at < ?',
    args: [cutoff],
  });
  await db.execute({
    sql: 'DELETE FROM tracking_visitors WHERE last_seen_at < ?',
    args: [cutoff],
  });
}

export const ALLOWED_TRACK_TYPES = new Set([
  'page_view',
  'heartbeat',
  'click',
  'mouse',
  'scroll',
  'visibility',
]);
