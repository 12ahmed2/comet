// init-db.js — Database schema initialisation (ESM)
//
// Usage:
//   Standalone (run once, or on every deploy):  node init-db.js
//   npm script:                                  npm run db:init
//   Programmatic (called by server.js):          import { initDb } from './init-db.js'

import 'dotenv/config';
import pg from 'pg';

const { Pool } = pg;

/* ------------------------------------------------------------------ */
/*  Full schema — all tables, foreign keys, and indexes                */
/* ------------------------------------------------------------------ */
const SCHEMA_SQL = /* sql */ `
BEGIN;

-- ------------------------------------------------------------------ --
--  Core user table                                                     --
-- ------------------------------------------------------------------ --
CREATE TABLE IF NOT EXISTS public.users (
  id            BIGSERIAL    NOT NULL,
  email         TEXT         NOT NULL,
  password_hash TEXT         NOT NULL,
  fullname      VARCHAR(200) NOT NULL,
  is_admin      BOOLEAN      NOT NULL DEFAULT false,
  created_at    TIMESTAMPTZ  NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ,
  avatar_url    TEXT,
  bio           TEXT,
  website       TEXT,
  CONSTRAINT users_pkey      PRIMARY KEY (id),
  CONSTRAINT users_email_key UNIQUE (email)
);

-- ------------------------------------------------------------------ --
--  Auth                                                                --
-- ------------------------------------------------------------------ --
CREATE TABLE IF NOT EXISTS public.refresh_tokens (
  id         BIGSERIAL   NOT NULL,
  user_id    BIGINT      NOT NULL,
  token      TEXT        NOT NULL,
  session_id UUID        NOT NULL,
  ua_hash    TEXT        NOT NULL,
  fp_hash    TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  revoked_at TIMESTAMPTZ,
  CONSTRAINT refresh_tokens_pkey PRIMARY KEY (id)
);

CREATE TABLE IF NOT EXISTS public.pending_users (
  email         TEXT    NOT NULL,
  fullname      TEXT    NOT NULL,
  password_hash TEXT    NOT NULL,
  otp_hash      TEXT    NOT NULL,
  attempts      INTEGER DEFAULT 0,
  created_at    TIMESTAMP WITHOUT TIME ZONE DEFAULT now(),
  expires_at    TIMESTAMP WITHOUT TIME ZONE NOT NULL,
  CONSTRAINT pending_users_pkey PRIMARY KEY (email)
);

-- ------------------------------------------------------------------ --
--  Products & shopping                                                 --
-- ------------------------------------------------------------------ --
CREATE TABLE IF NOT EXISTS public.products (
  id          BIGSERIAL    NOT NULL,
  name        VARCHAR(200) NOT NULL,
  description TEXT,
  price_cents INTEGER      NOT NULL,
  image_url   TEXT,
  stock       INTEGER,
  created_at  TIMESTAMPTZ  NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ,
  CONSTRAINT products_pkey PRIMARY KEY (id)
);

CREATE TABLE IF NOT EXISTS public.categories (
  id   BIGSERIAL NOT NULL,
  name TEXT      NOT NULL,
  CONSTRAINT categories_pkey     PRIMARY KEY (id),
  CONSTRAINT categories_name_key UNIQUE (name)
);

CREATE TABLE IF NOT EXISTS public.product_categories (
  product_id  BIGINT NOT NULL,
  category_id BIGINT NOT NULL,
  CONSTRAINT product_categories_pkey PRIMARY KEY (product_id, category_id)
);

CREATE TABLE IF NOT EXISTS public.carts (
  id         BIGSERIAL   NOT NULL,
  user_id    BIGINT      NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT carts_pkey        PRIMARY KEY (id),
  CONSTRAINT carts_user_id_key UNIQUE (user_id)
);

CREATE TABLE IF NOT EXISTS public.cart_items (
  id         BIGSERIAL NOT NULL,
  cart_id    BIGINT    NOT NULL,
  product_id BIGINT    NOT NULL,
  qty        INTEGER   NOT NULL,
  CONSTRAINT cart_items_pkey                   PRIMARY KEY (id),
  CONSTRAINT cart_items_cart_id_product_id_key UNIQUE (cart_id, product_id)
);

CREATE TABLE IF NOT EXISTS public.orders (
  id               BIGSERIAL   NOT NULL,
  user_id          BIGINT      NOT NULL,
  items            JSONB,
  total_cents      INTEGER     NOT NULL,
  status           VARCHAR(32) NOT NULL DEFAULT 'created',
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at       TIMESTAMPTZ,
  shipping_address JSONB       DEFAULT '{}'::jsonb,
  customer_phone   TEXT,
  billing_address  JSONB       DEFAULT '{}'::jsonb,
  CONSTRAINT orders_pkey PRIMARY KEY (id)
);

-- ------------------------------------------------------------------ --
--  Articles                                                            --
-- ------------------------------------------------------------------ --
CREATE TABLE IF NOT EXISTS public.articles (
  id         SERIAL  NOT NULL,
  user_id    BIGINT,
  title      TEXT    NOT NULL,
  content    TEXT    NOT NULL,
  image_url  TEXT,
  created_at TIMESTAMP WITHOUT TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITHOUT TIME ZONE,
  CONSTRAINT articles_pkey PRIMARY KEY (id)
);

CREATE TABLE IF NOT EXISTS public.article_stars (
  id         SERIAL NOT NULL,
  user_id    BIGINT NOT NULL,
  article_id BIGINT NOT NULL,
  created_at TIMESTAMP WITHOUT TIME ZONE DEFAULT now(),
  CONSTRAINT article_stars_pkey             PRIMARY KEY (id),
  CONSTRAINT article_stars_user_article_key UNIQUE (user_id, article_id)
);

-- ------------------------------------------------------------------ --
--  Posts, images, reactions, likes                                     --
-- ------------------------------------------------------------------ --
CREATE TABLE IF NOT EXISTS public.posts (
  id         SERIAL NOT NULL,
  user_id    BIGINT,
  content    TEXT   NOT NULL,
  created_at TIMESTAMP WITHOUT TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITHOUT TIME ZONE,
  CONSTRAINT posts_pkey PRIMARY KEY (id)
);

CREATE TABLE IF NOT EXISTS public.post_images (
  id        SERIAL NOT NULL,
  post_id   BIGINT NOT NULL,
  image_url TEXT   NOT NULL,
  CONSTRAINT post_images_pkey PRIMARY KEY (id)
);

CREATE TABLE IF NOT EXISTS public.post_reactions (
  id         SERIAL      NOT NULL,
  post_id    INTEGER,
  user_id    INTEGER,
  reaction   VARCHAR(10),
  created_at TIMESTAMP WITHOUT TIME ZONE DEFAULT now(),
  CONSTRAINT post_reactions_pkey                PRIMARY KEY (id),
  CONSTRAINT post_reactions_post_id_user_id_key UNIQUE (post_id, user_id)
);

CREATE TABLE IF NOT EXISTS public.likes (
  id         SERIAL NOT NULL,
  user_id    BIGINT NOT NULL,
  post_id    BIGINT NOT NULL,
  created_at TIMESTAMP WITHOUT TIME ZONE DEFAULT now(),
  CONSTRAINT post_likes_pkey       PRIMARY KEY (id),
  CONSTRAINT unique_user_post_like UNIQUE (user_id, post_id)
);

-- ------------------------------------------------------------------ --
--  Comments & reactions                                                --
-- ------------------------------------------------------------------ --
CREATE TABLE IF NOT EXISTS public.comments (
  id                SERIAL  NOT NULL,
  user_id           BIGINT  NOT NULL,
  post_id           BIGINT  NOT NULL,
  parent_comment_id INTEGER,
  content           TEXT    NOT NULL,
  created_at        TIMESTAMP WITHOUT TIME ZONE DEFAULT now(),
  updated_at        TIMESTAMP WITHOUT TIME ZONE,
  likes             INTEGER DEFAULT 0,
  CONSTRAINT comments_pkey PRIMARY KEY (id)
);

CREATE TABLE IF NOT EXISTS public.comment_reactions (
  id         SERIAL      NOT NULL,
  comment_id BIGINT      NOT NULL,
  user_id    BIGINT      NOT NULL,
  reaction   VARCHAR(10) NOT NULL,
  created_at TIMESTAMP WITHOUT TIME ZONE DEFAULT now(),
  CONSTRAINT comment_reactions_pkey                   PRIMARY KEY (id),
  CONSTRAINT comment_reactions_comment_id_user_id_key UNIQUE (comment_id, user_id)
);

-- ------------------------------------------------------------------ --
--  Social graph                                                        --
-- ------------------------------------------------------------------ --
CREATE TABLE IF NOT EXISTS public.follows (
  id           SERIAL NOT NULL,
  follower_id  BIGINT NOT NULL,
  following_id BIGINT NOT NULL,
  created_at   TIMESTAMP WITHOUT TIME ZONE DEFAULT now(),
  CONSTRAINT follows_pkey                   PRIMARY KEY (id),
  CONSTRAINT follows_follower_following_key UNIQUE (follower_id, following_id)
);

-- ------------------------------------------------------------------ --
--  Notifications                                                       --
-- ------------------------------------------------------------------ --
CREATE TABLE IF NOT EXISTS public.notifications (
  id         BIGSERIAL   NOT NULL,
  user_id    BIGINT      NOT NULL,
  actor_id   BIGINT,
  type       VARCHAR(50),
  message    TEXT,
  is_read    BOOLEAN     DEFAULT false,
  created_at TIMESTAMP WITHOUT TIME ZONE DEFAULT now(),
  CONSTRAINT notifications_pkey PRIMARY KEY (id)
);

-- ------------------------------------------------------------------ --
--  Courses & quizzes                                                   --
-- ------------------------------------------------------------------ --
CREATE TABLE IF NOT EXISTS public.courses (
  id               SERIAL  NOT NULL,
  title            TEXT    NOT NULL,
  description      TEXT,
  image_url        TEXT,
  modules          JSONB   NOT NULL DEFAULT '[]'::jsonb,
  created_at       TIMESTAMP WITHOUT TIME ZONE DEFAULT now(),
  updated_at       TIMESTAMP WITHOUT TIME ZONE DEFAULT now(),
  completed_course BOOLEAN NOT NULL DEFAULT false,
  CONSTRAINT courses_pkey PRIMARY KEY (id)
);

CREATE TABLE IF NOT EXISTS public.course_modules (
  id        BIGSERIAL NOT NULL,
  course_id INTEGER   NOT NULL,
  title     TEXT      NOT NULL,
  position  INTEGER   NOT NULL,
  has_quiz  BOOLEAN   DEFAULT false,
  CONSTRAINT course_modules_pkey PRIMARY KEY (id)
);

CREATE TABLE IF NOT EXISTS public.enrollments (
  id           BIGSERIAL   NOT NULL,
  user_id      BIGINT      NOT NULL,
  course_id    BIGINT      NOT NULL,
  enrolled_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  meta         JSONB       DEFAULT '{}'::jsonb,
  status       VARCHAR(32) DEFAULT 'active',
  completed_at TIMESTAMP WITHOUT TIME ZONE,
  CONSTRAINT enrollments_pkey PRIMARY KEY (id),
  CONSTRAINT uq_user_course   UNIQUE (user_id, course_id)
);

CREATE TABLE IF NOT EXISTS public.module_quizzes (
  id         BIGSERIAL NOT NULL,
  module_id  BIGINT    NOT NULL,
  pass_score INTEGER   DEFAULT 70,
  required   BOOLEAN   DEFAULT true,
  CONSTRAINT module_quizzes_pkey PRIMARY KEY (id)
);

CREATE TABLE IF NOT EXISTS public.quiz_questions (
  id       BIGSERIAL   NOT NULL,
  quiz_id  BIGINT      NOT NULL,
  question TEXT        NOT NULL,
  type     VARCHAR(20) NOT NULL,
  points   INTEGER     DEFAULT 1,
  CONSTRAINT quiz_questions_pkey PRIMARY KEY (id)
);

CREATE TABLE IF NOT EXISTS public.quiz_answers (
  id          BIGSERIAL NOT NULL,
  question_id BIGINT    NOT NULL,
  answer      TEXT      NOT NULL,
  is_correct  BOOLEAN   DEFAULT false,
  CONSTRAINT quiz_answers_pkey PRIMARY KEY (id)
);

CREATE TABLE IF NOT EXISTS public.user_quiz_attempts (
  id           BIGSERIAL NOT NULL,
  user_id      BIGINT    NOT NULL,
  quiz_id      BIGINT    NOT NULL,
  score        INTEGER   NOT NULL,
  passed       BOOLEAN   DEFAULT false,
  attempted_at TIMESTAMP WITHOUT TIME ZONE DEFAULT now(),
  CONSTRAINT user_quiz_attempts_pkey PRIMARY KEY (id)
);

CREATE TABLE IF NOT EXISTS public.user_quiz_answers (
  id          BIGSERIAL NOT NULL,
  attempt_id  BIGINT    NOT NULL,
  question_id BIGINT    NOT NULL,
  answer_id   BIGINT    NOT NULL,
  CONSTRAINT user_quiz_answers_pkey PRIMARY KEY (id)
);

-- ================================================================== --
--  Foreign keys                                                        --
-- ================================================================== --

ALTER TABLE public.refresh_tokens
  ADD CONSTRAINT IF NOT EXISTS refresh_tokens_user_id_fkey
  FOREIGN KEY (user_id) REFERENCES public.users (id) ON DELETE CASCADE;

ALTER TABLE public.articles
  ADD CONSTRAINT IF NOT EXISTS articles_user_id_fkey
  FOREIGN KEY (user_id) REFERENCES public.users (id) ON DELETE CASCADE;

ALTER TABLE public.article_stars
  ADD CONSTRAINT IF NOT EXISTS article_stars_article_id_fkey
  FOREIGN KEY (article_id) REFERENCES public.articles (id) ON DELETE CASCADE;
ALTER TABLE public.article_stars
  ADD CONSTRAINT IF NOT EXISTS article_stars_user_id_fkey
  FOREIGN KEY (user_id) REFERENCES public.users (id) ON DELETE CASCADE;

ALTER TABLE public.posts
  ADD CONSTRAINT IF NOT EXISTS posts_user_id_fkey
  FOREIGN KEY (user_id) REFERENCES public.users (id) ON DELETE CASCADE;

ALTER TABLE public.post_images
  ADD CONSTRAINT IF NOT EXISTS post_images_post_id_fkey
  FOREIGN KEY (post_id) REFERENCES public.posts (id) ON DELETE CASCADE;

ALTER TABLE public.post_reactions
  ADD CONSTRAINT IF NOT EXISTS post_reactions_post_id_fkey
  FOREIGN KEY (post_id) REFERENCES public.posts (id) ON DELETE CASCADE;
ALTER TABLE public.post_reactions
  ADD CONSTRAINT IF NOT EXISTS post_reactions_user_id_fkey
  FOREIGN KEY (user_id) REFERENCES public.users (id) ON DELETE CASCADE;

ALTER TABLE public.likes
  ADD CONSTRAINT IF NOT EXISTS likes_post_fk
  FOREIGN KEY (post_id) REFERENCES public.posts (id) ON DELETE CASCADE;
ALTER TABLE public.likes
  ADD CONSTRAINT IF NOT EXISTS likes_user_fk
  FOREIGN KEY (user_id) REFERENCES public.users (id) ON DELETE CASCADE;

ALTER TABLE public.comments
  ADD CONSTRAINT IF NOT EXISTS comments_post_fk
  FOREIGN KEY (post_id) REFERENCES public.posts (id) ON DELETE CASCADE;
ALTER TABLE public.comments
  ADD CONSTRAINT IF NOT EXISTS comments_user_id_fkey
  FOREIGN KEY (user_id) REFERENCES public.users (id) ON DELETE NO ACTION;
ALTER TABLE public.comments
  ADD CONSTRAINT IF NOT EXISTS comments_parent_comment_id_fkey
  FOREIGN KEY (parent_comment_id) REFERENCES public.comments (id) ON DELETE NO ACTION;

ALTER TABLE public.comment_reactions
  ADD CONSTRAINT IF NOT EXISTS comment_reactions_comment_id_fkey
  FOREIGN KEY (comment_id) REFERENCES public.comments (id) ON DELETE CASCADE;
ALTER TABLE public.comment_reactions
  ADD CONSTRAINT IF NOT EXISTS comment_reactions_user_id_fkey
  FOREIGN KEY (user_id) REFERENCES public.users (id) ON DELETE CASCADE;

ALTER TABLE public.follows
  ADD CONSTRAINT IF NOT EXISTS follows_follower_id_fkey
  FOREIGN KEY (follower_id) REFERENCES public.users (id) ON DELETE NO ACTION;
ALTER TABLE public.follows
  ADD CONSTRAINT IF NOT EXISTS follows_following_id_fkey
  FOREIGN KEY (following_id) REFERENCES public.users (id) ON DELETE NO ACTION;

ALTER TABLE public.product_categories
  ADD CONSTRAINT IF NOT EXISTS product_categories_product_id_fkey
  FOREIGN KEY (product_id) REFERENCES public.products (id) ON DELETE CASCADE;
ALTER TABLE public.product_categories
  ADD CONSTRAINT IF NOT EXISTS product_categories_category_id_fkey
  FOREIGN KEY (category_id) REFERENCES public.categories (id) ON DELETE CASCADE;

ALTER TABLE public.cart_items
  ADD CONSTRAINT IF NOT EXISTS cart_items_cart_id_fkey
  FOREIGN KEY (cart_id) REFERENCES public.carts (id) ON DELETE CASCADE;
ALTER TABLE public.cart_items
  ADD CONSTRAINT IF NOT EXISTS cart_items_product_id_fkey
  FOREIGN KEY (product_id) REFERENCES public.products (id) ON DELETE CASCADE;

ALTER TABLE public.course_modules
  ADD CONSTRAINT IF NOT EXISTS fk_module_course
  FOREIGN KEY (course_id) REFERENCES public.courses (id) ON DELETE CASCADE;

ALTER TABLE public.enrollments
  ADD CONSTRAINT IF NOT EXISTS enrollments_course_id_fkey
  FOREIGN KEY (course_id) REFERENCES public.courses (id) ON DELETE CASCADE;
ALTER TABLE public.enrollments
  ADD CONSTRAINT IF NOT EXISTS enrollments_user_id_fkey
  FOREIGN KEY (user_id) REFERENCES public.users (id) ON DELETE CASCADE;

ALTER TABLE public.module_quizzes
  ADD CONSTRAINT IF NOT EXISTS fk_quiz_module
  FOREIGN KEY (module_id) REFERENCES public.course_modules (id) ON DELETE CASCADE;

ALTER TABLE public.quiz_questions
  ADD CONSTRAINT IF NOT EXISTS fk_question_quiz
  FOREIGN KEY (quiz_id) REFERENCES public.module_quizzes (id) ON DELETE CASCADE;

ALTER TABLE public.quiz_answers
  ADD CONSTRAINT IF NOT EXISTS fk_answer_question
  FOREIGN KEY (question_id) REFERENCES public.quiz_questions (id) ON DELETE CASCADE;

ALTER TABLE public.user_quiz_attempts
  ADD CONSTRAINT IF NOT EXISTS fk_attempt_user
  FOREIGN KEY (user_id) REFERENCES public.users (id) ON DELETE NO ACTION;
ALTER TABLE public.user_quiz_attempts
  ADD CONSTRAINT IF NOT EXISTS fk_attempt_quiz
  FOREIGN KEY (quiz_id) REFERENCES public.module_quizzes (id) ON DELETE NO ACTION;

ALTER TABLE public.user_quiz_answers
  ADD CONSTRAINT IF NOT EXISTS fk_uqa_attempt
  FOREIGN KEY (attempt_id) REFERENCES public.user_quiz_attempts (id) ON DELETE CASCADE;

-- ================================================================== --
--  Indexes                                                             --
-- ================================================================== --

CREATE INDEX IF NOT EXISTS idx_refresh_tokens_user       ON public.refresh_tokens (user_id);
CREATE INDEX IF NOT EXISTS idx_refresh_tokens_session    ON public.refresh_tokens (session_id);

CREATE INDEX IF NOT EXISTS idx_articles_user             ON public.articles (user_id);
CREATE INDEX IF NOT EXISTS idx_article_stars_article     ON public.article_stars (article_id);
CREATE INDEX IF NOT EXISTS idx_article_stars_user        ON public.article_stars (user_id);

CREATE INDEX IF NOT EXISTS idx_posts_user                ON public.posts (user_id);
CREATE INDEX IF NOT EXISTS idx_posts_created             ON public.posts (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_post_images_post          ON public.post_images (post_id);
CREATE INDEX IF NOT EXISTS idx_post_reactions_post       ON public.post_reactions (post_id);

CREATE INDEX IF NOT EXISTS idx_likes_post                ON public.likes (post_id);
CREATE INDEX IF NOT EXISTS idx_likes_user                ON public.likes (user_id);

CREATE INDEX IF NOT EXISTS idx_comments_post             ON public.comments (post_id);
CREATE INDEX IF NOT EXISTS idx_comments_user             ON public.comments (user_id);
CREATE INDEX IF NOT EXISTS idx_comment_reactions_comment ON public.comment_reactions (comment_id);

CREATE INDEX IF NOT EXISTS idx_follows_follower          ON public.follows (follower_id);
CREATE INDEX IF NOT EXISTS idx_follows_following         ON public.follows (following_id);

CREATE INDEX IF NOT EXISTS idx_notifications_user        ON public.notifications (user_id);

CREATE INDEX IF NOT EXISTS idx_cart_items_cart           ON public.cart_items (cart_id);
CREATE INDEX IF NOT EXISTS idx_cart_items_product        ON public.cart_items (product_id);

CREATE INDEX IF NOT EXISTS idx_enrollments_user          ON public.enrollments (user_id);
CREATE INDEX IF NOT EXISTS idx_enrollments_course        ON public.enrollments (course_id);

CREATE INDEX IF NOT EXISTS idx_uqa_attempt               ON public.user_quiz_answers (attempt_id);
CREATE INDEX IF NOT EXISTS idx_uqa_attempts_user         ON public.user_quiz_attempts (user_id);

COMMIT;
`;

/* ------------------------------------------------------------------ */
/*  Exported function — used by server.js on startup                   */
/* ------------------------------------------------------------------ */

/**
 * Initialise the database schema using the provided pg Pool (or a
 * temporary one created from DATABASE_URL when running standalone).
 *
 * All statements use CREATE TABLE IF NOT EXISTS / ADD CONSTRAINT IF NOT
 * EXISTS, so this is safe to call on every server start.
 *
 * @param {import('pg').Pool} [existingPool] - Optional pool to reuse.
 */
export async function initDb(existingPool) {
  const ownPool = !existingPool;
  const pool = existingPool ?? new Pool({
    connectionString: process.env.DATABASE_URL,
    // ssl: { rejectUnauthorized: false },
    max: 3,
    connectionTimeoutMillis: 10_000,
  });

  const client = await pool.connect();
  try {
    console.log('🔌  DB: initialising schema…');
    await client.query(SCHEMA_SQL);
    console.log('✅  DB: schema ready.');
  } catch (err) {
    console.error('❌  DB: schema initialisation failed:', err.message);
    throw err;
  } finally {
    client.release();
    if (ownPool) await pool.end();
  }
}

/* ------------------------------------------------------------------ */
/*  Standalone entry-point: node init-db.js                            */
/* ------------------------------------------------------------------ */
// Detect whether this module is the main script (works in ESM).
const isMain = process.argv[1] &&
  (new URL(import.meta.url)).pathname === (new URL(`file://${process.argv[1]}`)).pathname;

if (isMain) {
  if (!process.env.DATABASE_URL) {
    console.error('❌  DATABASE_URL environment variable is not set.');
    process.exit(1);
  }
  initDb().catch(() => process.exit(1));
}
