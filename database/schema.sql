-- Tech Q&A database schema (PostgreSQL 14+).
-- The schema is in 3NF: roles, users, topics, posts, tags, answers, sessions,
-- reactions, views and audit records each model one independent fact.

BEGIN;

CREATE TABLE roles (
  id SMALLINT PRIMARY KEY,
  name VARCHAR(32) NOT NULL UNIQUE,
  CHECK (name IN ('member', 'admin'))
);

INSERT INTO roles (id, name) VALUES (1, 'member'), (2, 'admin');

CREATE TABLE users (
  id UUID PRIMARY KEY,
  email VARCHAR(254) NOT NULL,
  display_name VARCHAR(64) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  role_id SMALLINT NOT NULL REFERENCES roles(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT users_email_lowercase CHECK (email = LOWER(email)),
  CONSTRAINT users_display_name_nonempty CHECK (LENGTH(BTRIM(display_name)) BETWEEN 2 AND 64)
);

CREATE UNIQUE INDEX users_email_unique_lower ON users (LOWER(email));

CREATE TABLE topics (
  id SMALLINT PRIMARY KEY,
  name VARCHAR(32) NOT NULL UNIQUE,
  slug VARCHAR(48) NOT NULL UNIQUE
);

INSERT INTO topics (id, name, slug) VALUES
  (1, '人工智能', 'ai'),
  (2, '编程开发', 'development'),
  (3, '数据库', 'database'),
  (4, '系统设计', 'system-design');

CREATE TABLE posts (
  id UUID PRIMARY KEY,
  author_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  topic_id SMALLINT NOT NULL REFERENCES topics(id) ON DELETE RESTRICT,
  title VARCHAR(100) NOT NULL,
  body VARCHAR(800) NOT NULL,
  status VARCHAR(16) NOT NULL DEFAULT 'published',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT posts_status_valid CHECK (status IN ('published', 'hidden')),
  CONSTRAINT posts_title_nonempty CHECK (LENGTH(BTRIM(title)) BETWEEN 3 AND 100),
  CONSTRAINT posts_body_nonempty CHECK (LENGTH(BTRIM(body)) BETWEEN 10 AND 800)
);

CREATE INDEX posts_published_created_idx ON posts (status, created_at DESC);
CREATE INDEX posts_topic_published_created_idx ON posts (topic_id, status, created_at DESC);

CREATE TABLE tags (
  id UUID PRIMARY KEY,
  name VARCHAR(32) NOT NULL,
  CONSTRAINT tags_name_nonempty CHECK (LENGTH(BTRIM(name)) BETWEEN 1 AND 32)
);

CREATE UNIQUE INDEX tags_name_unique_lower ON tags (LOWER(name));

CREATE TABLE post_tags (
  post_id UUID NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  tag_id UUID NOT NULL REFERENCES tags(id) ON DELETE RESTRICT,
  PRIMARY KEY (post_id, tag_id)
);

CREATE TABLE answers (
  id UUID PRIMARY KEY,
  post_id UUID NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  author_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  body VARCHAR(800) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT answers_body_nonempty CHECK (LENGTH(BTRIM(body)) BETWEEN 2 AND 800)
);

CREATE INDEX answers_post_created_idx ON answers (post_id, created_at ASC);

CREATE TABLE post_reactions (
  post_id UUID NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  reaction_type VARCHAR(16) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (post_id, user_id, reaction_type),
  CHECK (reaction_type IN ('like', 'favorite'))
);

CREATE TABLE post_views (
  id UUID PRIMARY KEY,
  post_id UUID NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  viewer_hash CHAR(64) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX post_views_post_created_idx ON post_views (post_id, created_at DESC);
CREATE UNIQUE INDEX post_views_unique_visitor_idx ON post_views (post_id, viewer_hash);

CREATE TABLE auth_sessions (
  id UUID PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash CHAR(64) NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX auth_sessions_expires_idx ON auth_sessions (expires_at);

CREATE TABLE audit_logs (
  id UUID PRIMARY KEY,
  actor_id UUID REFERENCES users(id) ON DELETE SET NULL,
  action VARCHAR(64) NOT NULL,
  entity_type VARCHAR(32) NOT NULL,
  entity_id UUID,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX audit_logs_entity_idx ON audit_logs (entity_type, entity_id, created_at DESC);

COMMIT;
