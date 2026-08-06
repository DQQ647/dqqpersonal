import type { APIRoute } from 'astro';
import { z } from 'zod';
import { currentUser, isSameOrigin, viewerHashForPost } from '../../../lib/auth';
import { createAnswer, deletePost, getPost, recordPostView } from '../../../lib/db';

const idSchema = z.string().uuid();
const answerSchema = z.object({ body: z.string().trim().min(2).max(800) });

export const GET: APIRoute = async (context) => {
  const postId = idSchema.safeParse(context.params.id);
  if (!postId.success) return Response.json({ error: '帖子编号无效。' }, { status: 400 });
  await recordPostView(postId.data, viewerHashForPost(context, postId.data));
  const post = await getPost(postId.data);
  return post ? Response.json({ post }) : Response.json({ error: '帖子不存在。' }, { status: 404 });
};

export const POST: APIRoute = async (context) => {
  if (!isSameOrigin(context.request)) return Response.json({ error: '跨站请求已拒绝。' }, { status: 403 });
  const postId = idSchema.safeParse(context.params.id);
  const body = answerSchema.safeParse(await context.request.json().catch(() => null));
  const user = await currentUser(context);
  if (!user) return Response.json({ error: '请先登录后再回答。' }, { status: 401 });
  if (!postId.success || !body.success) return Response.json({ error: '回答内容不符合要求。' }, { status: 400 });
  const post = await createAnswer({ postId: postId.data, authorId: user.id, body: body.data.body });
  return post ? Response.json({ post }, { status: 201 }) : Response.json({ error: '帖子不存在。' }, { status: 404 });
};

export const DELETE: APIRoute = async (context) => {
  if (!isSameOrigin(context.request)) return Response.json({ error: '跨站请求已拒绝。' }, { status: 403 });
  const postId = idSchema.safeParse(context.params.id);
  const user = await currentUser(context);
  if (!user || user.role !== 'admin') return Response.json({ error: '仅管理员可以删除帖子。' }, { status: 403 });
  if (!postId.success) return Response.json({ error: '帖子编号无效。' }, { status: 400 });
  const deleted = await deletePost(postId.data, user.id);
  return deleted ? new Response(null, { status: 204 }) : Response.json({ error: '帖子不存在。' }, { status: 404 });
};
