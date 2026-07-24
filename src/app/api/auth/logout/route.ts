import { NextResponse } from 'next/server';
import { destroySession, getCurrentUser } from '@/lib/auth';
import { logActivity } from '@/lib/activity';

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (user) {
    await logActivity({
      userId: user.id,
      action: 'auth.logout',
      meta: { email: user.email },
      request,
    });
  }
  await destroySession();
  return NextResponse.json({ ok: true });
}
