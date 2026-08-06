import type { APIContext } from 'astro';
import { createHash, randomBytes } from 'node:crypto';
import { createSession, deleteSession, getSessionUser, type SessionUser } from './db';

const SESSION_COOKIE = 'tech_qa_session';
const VIEWER_COOKIE = 'tech_qa_viewer';
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7;

function hashToken(token: string) {
  return createHash('sha256').update(token).digest('hex');
}

export async function startSession(context: APIContext, userId: string) {
  const token = randomBytes(32).toString('base64url');
  const expiresAt = new Date(Date.now() + SESSION_TTL_SECONDS * 1000);
  await createSession(userId, hashToken(token), expiresAt);
  context.cookies.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'strict',
    secure: import.meta.env.PROD,
    path: '/',
    expires: expiresAt,
  });
}

export async function currentUser(context: Pick<APIContext, 'cookies'>): Promise<SessionUser | null> {
  const token = context.cookies.get(SESSION_COOKIE)?.value;
  return token ? getSessionUser(hashToken(token)) : null;
}

export async function endSession(context: APIContext) {
  const token = context.cookies.get(SESSION_COOKIE)?.value;
  if (token) await deleteSession(hashToken(token));
  context.cookies.delete(SESSION_COOKIE, { path: '/' });
}

export function viewerHashForPost(context: APIContext, postId: string) {
  let visitorToken = context.cookies.get(VIEWER_COOKIE)?.value;
  if (!visitorToken) {
    visitorToken = randomBytes(24).toString('base64url');
    context.cookies.set(VIEWER_COOKIE, visitorToken, {
      httpOnly: true,
      sameSite: 'lax',
      secure: import.meta.env.PROD,
      path: '/',
      maxAge: 60 * 60 * 24 * 365,
    });
  }
  return hashToken(`view:${postId}:${visitorToken}`);
}

export function isSameOrigin(request: Request) {
  const origin = request.headers.get('origin');
  if (!origin) return false;

  // Vercel may run a function behind a deployment alias while the browser uses
  // the stable production domain. Keep the check strict, but include the
  // configured public site origin instead of trusting every *.vercel.app host.
  const trustedOrigins = new Set([new URL(request.url).origin, import.meta.env.SITE].filter(Boolean));
  return trustedOrigins.has(origin);
}
