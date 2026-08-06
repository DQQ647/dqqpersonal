import type { APIRoute } from 'astro';
import { endSession, isSameOrigin } from '../../../lib/auth';

export const POST: APIRoute = async (context) => {
  if (!isSameOrigin(context.request)) return Response.json({ error: '跨站请求已拒绝。' }, { status: 403 });
  await endSession(context);
  return new Response(null, { status: 204 });
};
