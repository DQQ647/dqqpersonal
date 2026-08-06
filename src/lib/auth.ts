import type { APIContext } from 'astro';
import { createHash, randomBytes } from 'node:crypto';
import { createSession, deleteSession, getSessionUser, type SessionUser } from './db';

const SESSION_COOKIE = 'tech_qa_session';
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

export function isSameOrigin(request: Request) {
  const origin = request.headers.get('origin');
  return Boolean(origin && origin === new URL(request.url).origin);
}
