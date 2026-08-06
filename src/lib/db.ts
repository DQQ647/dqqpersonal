import { neon } from '@neondatabase/serverless';

type SqlRow = Record<string, unknown>;

function sql() {
  const connectionString = import.meta.env.DATABASE_URL;
  if (!connectionString) throw new Error('DATABASE_URL is not configured.');
  return neon(connectionString);
}

export type SessionUser = {
  id: string;
  email: string;
  displayName: string;
  role: 'member' | 'admin';
};

export type PostSummary = {
  id: string;
  title: string;
  body: string;
  topic: string;
  author: string;
  tags: string[];
  createdAt: string;
  answers: number;
  likes: number;
  favorites: number;
  views: number;
};

function asNumber(value: unknown) {
  return typeof value === 'number' ? value : Number(value ?? 0);
}

function postFromRow(row: SqlRow): PostSummary {
  return {
    id: String(row.id),
    title: String(row.title),
    body: String(row.body),
    topic: String(row.topic),
    author: String(row.author),
    tags: Array.isArray(row.tags) ? row.tags.map(String) : [],
    createdAt: new Date(String(row.created_at)).toISOString(),
    answers: asNumber(row.answer_count),
    likes: asNumber(row.like_count),
    favorites: asNumber(row.favorite_count),
    views: asNumber(row.view_count),
  };
}

export async function listPosts(topic?: string, search?: string) {
  const database = sql();
  const where = ["p.status = 'published'"];
  const params: string[] = [];
  if (topic) {
    params.push(topic);
    where.push(`tp.name = $${params.length}`);
  }
  if (search) {
    params.push(search);
    where.push(`(p.title ILIKE '%' || $${params.length} || '%' OR p.body ILIKE '%' || $${params.length} || '%')`);
  }

  const rows = await database(
    `SELECT p.id, p.title, p.body, p.created_at, tp.name AS topic, u.display_name AS author,
      COALESCE(array_agg(DISTINCT tg.name) FILTER (WHERE tg.name IS NOT NULL), ARRAY[]::VARCHAR[]) AS tags,
      (SELECT COUNT(*) FROM answers a WHERE a.post_id = p.id) AS answer_count,
      (SELECT COUNT(*) FROM post_reactions r WHERE r.post_id = p.id AND r.reaction_type = 'like') AS like_count,
      (SELECT COUNT(*) FROM post_reactions r WHERE r.post_id = p.id AND r.reaction_type = 'favorite') AS favorite_count,
      (SELECT COUNT(*) FROM post_views v WHERE v.post_id = p.id) AS view_count
     FROM posts p
     JOIN users u ON u.id = p.author_id
     JOIN topics tp ON tp.id = p.topic_id
     LEFT JOIN post_tags pt ON pt.post_id = p.id
     LEFT JOIN tags tg ON tg.id = pt.tag_id
     WHERE ${where.join(' AND ')}
     GROUP BY p.id, tp.name, u.display_name
     ORDER BY view_count DESC, favorite_count DESC, like_count DESC, answer_count DESC, p.created_at DESC`,
    params,
  );
  return (rows as SqlRow[]).map(postFromRow);
}

export async function getPost(postId: string) {
  const database = sql();
  const rows = await database(
    `SELECT p.id, p.title, p.body, p.created_at, tp.name AS topic, u.display_name AS author,
      COALESCE(array_agg(DISTINCT tg.name) FILTER (WHERE tg.name IS NOT NULL), ARRAY[]::VARCHAR[]) AS tags,
      (SELECT COUNT(*) FROM answers a WHERE a.post_id = p.id) AS answer_count,
      (SELECT COUNT(*) FROM post_reactions r WHERE r.post_id = p.id AND r.reaction_type = 'like') AS like_count,
      (SELECT COUNT(*) FROM post_reactions r WHERE r.post_id = p.id AND r.reaction_type = 'favorite') AS favorite_count,
      (SELECT COUNT(*) FROM post_views v WHERE v.post_id = p.id) AS view_count
     FROM posts p
     JOIN users u ON u.id = p.author_id
     JOIN topics tp ON tp.id = p.topic_id
     LEFT JOIN post_tags pt ON pt.post_id = p.id
     LEFT JOIN tags tg ON tg.id = pt.tag_id
     WHERE p.id = $1 AND p.status = 'published'
     GROUP BY p.id, tp.name, u.display_name`,
    [postId],
  );
  if (!(rows as SqlRow[])[0]) return null;

  const answers = await database(
    `SELECT a.id, a.body, a.created_at, u.display_name AS author
     FROM answers a JOIN users u ON u.id = a.author_id
     WHERE a.post_id = $1 ORDER BY a.created_at ASC`,
    [postId],
  );
  return {
    ...postFromRow((rows as SqlRow[])[0]),
    answers: (answers as SqlRow[]).map((answer) => ({
      id: String(answer.id),
      body: String(answer.body),
      author: String(answer.author),
      createdAt: new Date(String(answer.created_at)).toISOString(),
    })),
  };
}

export async function recordPostView(postId: string, viewerHash: string) {
  await sql()(
    `INSERT INTO post_views (id, post_id, viewer_hash)
     SELECT $1, $2, $3
     WHERE EXISTS (SELECT 1 FROM posts WHERE id = $2 AND status = 'published')
       AND NOT EXISTS (SELECT 1 FROM post_views WHERE post_id = $2 AND viewer_hash = $3)`,
    [crypto.randomUUID(), postId, viewerHash],
  );
}

export async function createPost(input: { authorId: string; topic: string; title: string; body: string; tags: string[] }) {
  const database = sql();
  const postId = crypto.randomUUID();
  const tagIds = input.tags.map(() => crypto.randomUUID());
  const created = await database(
    `INSERT INTO posts (id, author_id, topic_id, title, body)
     SELECT $1, $2, id, $4, $5 FROM topics WHERE name = $3
     RETURNING id`,
    [postId, input.authorId, input.topic, input.title, input.body],
  );
  if (!(created as SqlRow[])[0]) throw new Error('Unknown topic.');

  if (input.tags.length) {
    await database(
      `WITH incoming(id, name) AS (
         SELECT * FROM UNNEST($2::uuid[], $3::varchar[])
       ), inserted AS (
         INSERT INTO tags (id, name) SELECT id, name FROM incoming
         ON CONFLICT (LOWER(name)) DO UPDATE SET name = tags.name
         RETURNING id, name
       ), resolved AS (
         SELECT id FROM inserted
         UNION
         SELECT t.id FROM tags t JOIN incoming i ON LOWER(t.name) = LOWER(i.name)
       )
       INSERT INTO post_tags (post_id, tag_id)
       SELECT $1, id FROM resolved ON CONFLICT DO NOTHING`,
      [postId, tagIds, input.tags],
    );
  }
  return getPost(postId);
}

export async function createAnswer(input: { postId: string; authorId: string; body: string }) {
  const database = sql();
  const id = crypto.randomUUID();
  const rows = await database(
    `INSERT INTO answers (id, post_id, author_id, body)
     SELECT $1, $2, $3, $4 WHERE EXISTS (SELECT 1 FROM posts WHERE id = $2 AND status = 'published')
     RETURNING id, body, created_at`,
    [id, input.postId, input.authorId, input.body],
  );
  if (!(rows as SqlRow[])[0]) return null;
  return getPost(input.postId);
}

export async function toggleReaction(input: { postId: string; userId: string; type: 'like' | 'favorite' }) {
  const database = sql();
  const rows = await database(
    `WITH inserted AS (
       INSERT INTO post_reactions (post_id, user_id, reaction_type)
       VALUES ($1, $2, $3) ON CONFLICT DO NOTHING RETURNING 1
     ), deleted AS (
       DELETE FROM post_reactions
       WHERE post_id = $1 AND user_id = $2 AND reaction_type = $3
         AND NOT EXISTS (SELECT 1 FROM inserted)
       RETURNING 1
     )
     SELECT EXISTS (SELECT 1 FROM inserted) AS active`,
    [input.postId, input.userId, input.type],
  );
  return Boolean((rows as SqlRow[])[0]?.active);
}

export async function deletePost(postId: string, actorId: string) {
  const database = sql();
  const rows = await database(
    `WITH deleted AS (DELETE FROM posts WHERE id = $1 RETURNING id)
     INSERT INTO audit_logs (id, actor_id, action, entity_type, entity_id, metadata)
     SELECT $3, $2, 'post.delete', 'post', id, '{}'::jsonb FROM deleted
     RETURNING entity_id`,
    [postId, actorId, crypto.randomUUID()],
  );
  return Boolean((rows as SqlRow[])[0]);
}

export async function createUser(input: { email: string; displayName: string; passwordHash: string }) {
  const database = sql();
  const id = crypto.randomUUID();
  const rows = await database(
    `INSERT INTO users (id, email, display_name, password_hash, role_id)
     SELECT $1, $2, $3, $4, id FROM roles WHERE name = 'member'
     RETURNING id, email, display_name`,
    [id, input.email, input.displayName, input.passwordHash],
  );
  return (rows as SqlRow[])[0] ?? null;
}

export async function findUserByEmail(email: string) {
  const rows = await sql()(
    `SELECT u.id, u.email, u.display_name, u.password_hash, r.name AS role
     FROM users u JOIN roles r ON r.id = u.role_id WHERE u.email = $1`,
    [email],
  );
  return (rows as SqlRow[])[0] ?? null;
}

export async function createSession(userId: string, tokenHash: string, expiresAt: Date) {
  await sql()(
    `INSERT INTO auth_sessions (id, user_id, token_hash, expires_at) VALUES ($1, $2, $3, $4)`,
    [crypto.randomUUID(), userId, tokenHash, expiresAt.toISOString()],
  );
}

export async function getSessionUser(tokenHash: string): Promise<SessionUser | null> {
  const rows = await sql()(
    `SELECT u.id, u.email, u.display_name, r.name AS role
     FROM auth_sessions s
     JOIN users u ON u.id = s.user_id
     JOIN roles r ON r.id = u.role_id
     WHERE s.token_hash = $1 AND s.expires_at > NOW()`,
    [tokenHash],
  );
  const row = (rows as SqlRow[])[0];
  if (!row) return null;
  return { id: String(row.id), email: String(row.email), displayName: String(row.display_name), role: row.role === 'admin' ? 'admin' : 'member' };
}

export async function deleteSession(tokenHash: string) {
  await sql()('DELETE FROM auth_sessions WHERE token_hash = $1', [tokenHash]);
}
