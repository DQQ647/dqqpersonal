import type { APIRoute } from 'astro';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { isSameOrigin, startSession } from '../../../lib/auth';
import { createUser } from '../../../lib/db';

const registrationSchema = z.object({
  email: z.string().trim().email().max(254).transform((value) => value.toLowerCase()),
  displayName: z.string().trim().min(2).max(64),
  password: z.string().min(12).max(128),
});

export const POST: APIRoute = async (context) => {
  if (!isSameOrigin(context.request)) return Response.json({ error: '跨站请求已拒绝。' }, { status: 403 });
  const parsed = registrationSchema.safeParse(await context.request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: '请检查邮箱、昵称和至少 12 位的密码。' }, { status: 400 });

  try {
    const passwordHash = await bcrypt.hash(parsed.data.password, 12);
    const user = await createUser({ ...parsed.data, passwordHash });
    if (!user) throw new Error('Role seed missing');
    await startSession(context, String(user.id));
    return Response.json({ user: { id: String(user.id), email: String(user.email), displayName: String(user.display_name), role: 'member' } }, { status: 201 });
  } catch (error) {
    if (String(error).includes('users_email_unique_lower')) return Response.json({ error: '该邮箱已注册，请直接登录。' }, { status: 409 });
    console.error('Registration failed', error);
    return Response.json({ error: '注册失败，请稍后再试。' }, { status: 500 });
  }
};
