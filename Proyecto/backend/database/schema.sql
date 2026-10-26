-- Esquema consolidado de Semi-Social.
-- Puede ejecutarse varias veces con: psql "$DATABASE_URL" -f database/schema.sql

BEGIN;

CREATE SCHEMA IF NOT EXISTS semi_social_g12;

CREATE TABLE IF NOT EXISTS semi_social_g12.schema_migrations (
  version VARCHAR(100) PRIMARY KEY,
  applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS semi_social_g12.users (
  id UUID PRIMARY KEY,
  username VARCHAR(50) NOT NULL UNIQUE,
  email VARCHAR(320) NOT NULL,
  full_name VARCHAR(150) NOT NULL,
  dpi VARCHAR(30) NOT NULL,
  password_md5 CHAR(32) NOT NULL,
  profile_image_key VARCHAR(500),
  profile_image_url VARCHAR(1000),
  cognito_sub VARCHAR(150),
  email_verified BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE semi_social_g12.users
  ADD COLUMN IF NOT EXISTS profile_image_url VARCHAR(1000);

CREATE UNIQUE INDEX IF NOT EXISTS users_email_lower_unique
  ON semi_social_g12.users (LOWER(email));
CREATE UNIQUE INDEX IF NOT EXISTS users_username_lower_unique
  ON semi_social_g12.users (LOWER(username));
CREATE UNIQUE INDEX IF NOT EXISTS users_cognito_sub_unique
  ON semi_social_g12.users (cognito_sub)
  WHERE cognito_sub IS NOT NULL;

CREATE TABLE IF NOT EXISTS semi_social_g12.email_verifications (
  id UUID PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES semi_social_g12.users(id) ON DELETE CASCADE,
  code CHAR(6) NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  consumed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS email_verifications_user_idx
  ON semi_social_g12.email_verifications (user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS semi_social_g12.friend_requests (
  id UUID PRIMARY KEY,
  requester_id UUID NOT NULL REFERENCES semi_social_g12.users(id) ON DELETE CASCADE,
  addressee_id UUID NOT NULL REFERENCES semi_social_g12.users(id) ON DELETE CASCADE,
  status VARCHAR(20) NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'accepted', 'rejected', 'cancelled')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (requester_id <> addressee_id)
);
CREATE INDEX IF NOT EXISTS friend_requests_addressee_idx
  ON semi_social_g12.friend_requests (addressee_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS friend_requests_requester_idx
  ON semi_social_g12.friend_requests (requester_id, status, created_at DESC);

WITH duplicates AS (
  SELECT id,
         ROW_NUMBER() OVER (
           PARTITION BY LEAST(requester_id, addressee_id),
                        GREATEST(requester_id, addressee_id)
           ORDER BY created_at DESC, id
         ) AS position
  FROM semi_social_g12.friend_requests
  WHERE status = 'pending'
)
UPDATE semi_social_g12.friend_requests AS request
SET status = 'cancelled', updated_at = NOW()
FROM duplicates
WHERE request.id = duplicates.id AND duplicates.position > 1;

CREATE UNIQUE INDEX IF NOT EXISTS friend_requests_pending_pair_unique
  ON semi_social_g12.friend_requests (
    LEAST(requester_id, addressee_id),
    GREATEST(requester_id, addressee_id)
  )
  WHERE status = 'pending';

CREATE TABLE IF NOT EXISTS semi_social_g12.friendships (
  id UUID PRIMARY KEY,
  user_a_id UUID NOT NULL REFERENCES semi_social_g12.users(id) ON DELETE CASCADE,
  user_b_id UUID NOT NULL REFERENCES semi_social_g12.users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (user_a_id < user_b_id),
  UNIQUE (user_a_id, user_b_id)
);
CREATE INDEX IF NOT EXISTS friendships_user_a_idx
  ON semi_social_g12.friendships (user_a_id);
CREATE INDEX IF NOT EXISTS friendships_user_b_idx
  ON semi_social_g12.friendships (user_b_id);

CREATE TABLE IF NOT EXISTS semi_social_g12.posts (
  id UUID PRIMARY KEY,
  author_id UUID NOT NULL REFERENCES semi_social_g12.users(id) ON DELETE CASCADE,
  image_key VARCHAR(500) NOT NULL,
  image_url VARCHAR(1000),
  description TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS posts_author_created_idx
  ON semi_social_g12.posts (author_id, created_at DESC);

CREATE TABLE IF NOT EXISTS semi_social_g12.tags (
  id UUID PRIMARY KEY,
  name VARCHAR(80) NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS semi_social_g12.post_tags (
  post_id UUID NOT NULL REFERENCES semi_social_g12.posts(id) ON DELETE CASCADE,
  tag_id UUID NOT NULL REFERENCES semi_social_g12.tags(id) ON DELETE CASCADE,
  PRIMARY KEY (post_id, tag_id)
);
CREATE INDEX IF NOT EXISTS post_tags_tag_idx
  ON semi_social_g12.post_tags (tag_id, post_id);

CREATE TABLE IF NOT EXISTS semi_social_g12.comments (
  id UUID PRIMARY KEY,
  post_id UUID NOT NULL REFERENCES semi_social_g12.posts(id) ON DELETE CASCADE,
  author_id UUID NOT NULL REFERENCES semi_social_g12.users(id) ON DELETE CASCADE,
  body TEXT NOT NULL CHECK (LENGTH(TRIM(body)) > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS comments_post_created_idx
  ON semi_social_g12.comments (post_id, created_at ASC);

CREATE TABLE IF NOT EXISTS semi_social_g12.conversations (
  id UUID PRIMARY KEY,
  user_a_id UUID NOT NULL REFERENCES semi_social_g12.users(id) ON DELETE CASCADE,
  user_b_id UUID NOT NULL REFERENCES semi_social_g12.users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (user_a_id < user_b_id),
  UNIQUE (user_a_id, user_b_id)
);

CREATE TABLE IF NOT EXISTS semi_social_g12.messages (
  id UUID PRIMARY KEY,
  conversation_id UUID NOT NULL REFERENCES semi_social_g12.conversations(id) ON DELETE CASCADE,
  sender_id UUID NOT NULL REFERENCES semi_social_g12.users(id) ON DELETE CASCADE,
  body TEXT NOT NULL CHECK (LENGTH(TRIM(body)) > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  read_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS messages_conversation_created_idx
  ON semi_social_g12.messages (conversation_id, created_at DESC);

INSERT INTO semi_social_g12.schema_migrations (version)
VALUES ('001_initial'), ('002_profile_image_url'), ('003_social_constraints'),
       ('004_cognito_sub_unique')
ON CONFLICT (version) DO NOTHING;

COMMIT;
