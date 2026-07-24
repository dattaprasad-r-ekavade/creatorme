import { headers } from 'next/headers';
import { nanoid } from 'nanoid';
import { getDb } from './db';

export type ActivityAction =
  | 'auth.register'
  | 'auth.login'
  | 'auth.login_failed'
  | 'auth.logout'
  | 'creator.profile_update'
  | 'creator.post_create'
  | 'creator.post_delete'
  | 'creator.deactivate'
  | 'creator.activate'
  | 'unlock.submit'
  | 'unlock.confirm'
  | 'unlock.reject'
  | 'message.send'
  | 'admin.user_admin_toggle'
  | 'admin.creator_toggle'
  | 'admin.unlock_resolve'
  | 'admin.post_delete';

export async function getRequestMeta(request?: Request) {
  try {
    const h = request?.headers ?? (await headers());
    const forwarded = h.get('x-forwarded-for');
    const ip =
      (forwarded ? forwarded.split(',')[0]?.trim() : null) ||
      h.get('x-real-ip') ||
      '';
    const userAgent = h.get('user-agent') || '';
    return { ip, userAgent: userAgent.slice(0, 300) };
  } catch {
    return { ip: '', userAgent: '' };
  }
}

export async function logActivity(opts: {
  userId?: string | null;
  action: ActivityAction | string;
  meta?: Record<string, unknown> | string | null;
  request?: Request;
}) {
  try {
    const db = getDb();
    const { ip, userAgent } = await getRequestMeta(opts.request);
    const meta =
      opts.meta == null
        ? ''
        : typeof opts.meta === 'string'
          ? opts.meta
          : JSON.stringify(opts.meta);

    await db.execute({
      sql: `
        INSERT INTO activity_logs (id, user_id, action, meta, ip, user_agent)
        VALUES (?, ?, ?, ?, ?, ?)
      `,
      args: [
        nanoid(),
        opts.userId || null,
        opts.action,
        meta.slice(0, 1000),
        ip.slice(0, 64),
        userAgent,
      ],
    });
  } catch (err) {
    console.error('activity log failed', err);
  }
}
