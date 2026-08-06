import type { APIRoute } from 'astro';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { isSameOrigin, startSession } from '../../../lib/auth';
import { findUserByEmail } from '../../../lib/db';

const loginSchema = z.object({
  email: z.string().trim().email().max(254).transform((value) => value.toLowerCase()),
  password: z.string().min(1).max(128),
});

export const POST: APIRoute = async (context) => {
  if (!isSameOrigin(context.request)) return Response.json({ error: '跨站请求已拒绝。' }, { status: 403 });
  const parsed = loginSchema.safeParse(await context.request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: '邮箱或密码不正确。' }, { status: 400 });

  const user = await findUserByEmail(parsed.data.email);
  if (!user || !(await bcrypt.compare(parsed.data.password, String(user.password_hash)))) {
    return Response.json({ error: '邮箱或密码不正确。' }, { status: 401 });
  }
  await startSession(context, String(user.id));
  return Response.json({ user: { id: String(user.id), email: String(user.email), displayName: String(user.display_name), role: user.role } });
};
