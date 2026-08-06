import type { APIRoute } from 'astro';
import { z } from 'zod';
import { currentUser, isSameOrigin } from '../../../lib/auth';
import { createPost, listPosts } from '../../../lib/db';

const topics = ['人工智能', '编程开发', '数据库', '系统设计'] as const;
const postSchema = z.object({
  title: z.string().trim().min(3).max(100),
  body: z.string().trim().min(10).max(800),
  topic: z.enum(topics),
  tags: z.array(z.string().trim().min(1).max(32)).max(3).default([]),
});

export const GET: APIRoute = async ({ url }) => {
  const topic = url.searchParams.get('topic') || undefined;
  const search = url.searchParams.get('search')?.trim().slice(0, 100) || undefined;
  if (topic && !topics.includes(topic as (typeof topics)[number])) return Response.json({ error: '未知话题。' }, { status: 400 });
  return Response.json({ posts: await listPosts(topic, search) }, { headers: { 'Cache-Control': 'no-store' } });
};

export const POST: APIRoute = async (context) => {
  if (!isSameOrigin(context.request)) return Response.json({ error: '跨站请求已拒绝。' }, { status: 403 });
  const user = await currentUser(context);
  if (!user) return Response.json({ error: '请先登录后再发布帖子。' }, { status: 401 });
  const parsed = postSchema.safeParse(await context.request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: '帖子内容不符合要求。' }, { status: 400 });
  const post = await createPost({ ...parsed.data, authorId: user.id, tags: [...new Set(parsed.data.tags.map((tag) => tag.toLowerCase()))] });
  return Response.json({ post }, { status: 201 });
};
