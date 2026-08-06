import type { APIRoute } from 'astro';
import { currentUser } from '../../../lib/auth';

export const GET: APIRoute = async (context) => Response.json({ user: await currentUser(context) });
