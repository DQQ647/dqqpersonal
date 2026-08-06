import type { APIRoute } from 'astro';
import { z } from 'zod';
import { currentUser, isSameOrigin } from '../../../../lib/auth';
import { getPost, toggleReaction } from '../../../../lib/db';

const requestSchema = z.object({ type: z.enum(['like', 'favorite']) });
const idSchema = z.string().uuid();

export const POST: APIRoute = async (context) => {
  if (!isSameOrigin(context.request)) return Response.json({ error: '跨站请求已拒绝。' }, { status: 403 });
  const user = await currentUser(context);
  const postId = idSchema.safeParse(context.params.id);
  const body = requestSchema.safeParse(await context.request.json().catch(() => null));
  if (!user) return Response.json({ error: '请先登录后再操作。' }, { status: 401 });
  if (!postId.success || !body.success) return Response.json({ error: '请求无效。' }, { status: 400 });
  const post = await getPost(postId.data);
  if (!post) return Response.json({ error: '帖子不存在。' }, { status: 404 });
  const active = await toggleReaction({ postId: postId.data, userId: user.id, type: body.data.type });
  const updated = await getPost(postId.data);
  return Response.json({ active, post: updated });
};
