import { randomUUID } from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { query, withTransaction } from '../../database/pool';
import { requireAuth } from '../../middleware/auth';
import { localImageAnalyzer } from '../integrations/local-adapters';
import { AppError, asyncHandler, requireParam } from '../../utils/http';

const router = Router();

const createPostSchema = z.object({
  imageKey: z.string().trim().min(1).max(500),
  imageUrl: z.string().trim().url().max(1_000).optional(),
  description: z.string().trim().max(10_000).optional(),
  tags: z.array(z.string().trim().min(1).max(80)).max(20).optional()
});

const commentSchema = z.object({
  body: z.string().trim().min(1).max(2_000)
});

function mapPost(post: {
  id: string;
  author_id: string;
  image_key: string;
  image_url: string | null;
  description: string | null;
  created_at: Date;
  updated_at: Date;
  author_username: string;
  author_full_name: string;
  author_profile_image_key: string | null;
  tags: string[];
  comments?: unknown[];
}) {
  return {
    id: post.id,
    author: {
      id: post.author_id,
      username: post.author_username,
      fullName: post.author_full_name,
      profileImageKey: post.author_profile_image_key
    },
    imageKey: post.image_key,
    imageUrl: post.image_url ?? `/media/${post.image_key}`,
    description: post.description,
    tags: post.tags ?? [],
    comments: post.comments ?? [],
    createdAt: post.created_at,
    updatedAt: post.updated_at
  };
}

async function getComments(postIds: string[]): Promise<Map<string, unknown[]>> {
  const commentsByPost = new Map<string, unknown[]>();

  if (postIds.length === 0) {
    return commentsByPost;
  }

  const result = await query<{ post_id: string; comments: unknown[] }>(
    `SELECT c.post_id,
            json_agg(
              json_build_object(
                'id', c.id,
                'body', c.body,
                'createdAt', c.created_at,
                'author', json_build_object(
                  'id', u.id,
                  'username', u.username,
                  'fullName', u.full_name,
                  'profileImageKey', u.profile_image_key
                )
              ) ORDER BY c.created_at ASC
            ) AS comments
     FROM comments c
     INNER JOIN users u ON u.id = c.author_id
     WHERE c.post_id = ANY($1::uuid[])
     GROUP BY c.post_id`,
    [postIds]
  );

  for (const row of result.rows) {
    commentsByPost.set(row.post_id, row.comments);
  }

  return commentsByPost;
}

async function canAccessPost(postId: string, userId: string): Promise<boolean> {
  const result = await query(
    `SELECT 1
     FROM posts p
     WHERE p.id = $1
       AND (p.author_id = $2 OR EXISTS (
         SELECT 1 FROM friendships f
         WHERE (f.user_a_id = LEAST($2::uuid, p.author_id)
           AND f.user_b_id = GREATEST($2::uuid, p.author_id))
       ))`,
    [postId, userId]
  );
  return (result.rowCount ?? 0) > 0;
}

router.post('/', requireAuth, asyncHandler(async (request, response) => {
  const input = createPostSchema.parse(request.body);
  const authorId = request.authUser?.id as string;
  const detectedTags = await localImageAnalyzer.analyze(input.imageKey);
  const tags = [...new Set([...(input.tags ?? []), ...detectedTags]
    .map((tag) => tag.trim().toLowerCase())
    .filter(Boolean))];

  const post = await withTransaction(async (client) => {
    const inserted = await client.query<{
      id: string;
      author_id: string;
      image_key: string;
      image_url: string | null;
      description: string | null;
      created_at: Date;
      updated_at: Date;
    }>(
      `INSERT INTO posts (id, author_id, image_key, image_url, description)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, author_id, image_key, image_url, description, created_at, updated_at`,
      [randomUUID(), authorId, input.imageKey, input.imageUrl ?? null, input.description ?? null]
    );

    for (const tag of tags) {
      const tagResult = await client.query<{ id: string }>(
        `INSERT INTO tags (id, name) VALUES ($1, $2)
         ON CONFLICT (name) DO UPDATE SET name = EXCLUDED.name
         RETURNING id`,
        [randomUUID(), tag]
      );
      await client.query(
        `INSERT INTO post_tags (post_id, tag_id) VALUES ($1, $2)
         ON CONFLICT DO NOTHING`,
        [inserted.rows[0].id, tagResult.rows[0].id]
      );
    }

    return inserted.rows[0];
  });

  const author = await query<{
    username: string;
    full_name: string;
    profile_image_key: string | null;
  }>(
    'SELECT username, full_name, profile_image_key FROM users WHERE id = $1',
    [authorId]
  );

  response.status(201).json({
    post: mapPost({
      ...post,
      author_id: authorId,
      author_username: author.rows[0].username,
      author_full_name: author.rows[0].full_name,
      author_profile_image_key: author.rows[0].profile_image_key,
      tags,
      comments: []
    })
  });
}));

router.get('/tags', requireAuth, asyncHandler(async (request, response) => {
  const search = typeof request.query.search === 'string' ? request.query.search.trim().toLowerCase() : '';
  const result = await query<{ name: string }>(
    `SELECT DISTINCT t.name
     FROM tags t
     INNER JOIN post_tags pt ON pt.tag_id = t.id
     INNER JOIN posts p ON p.id = pt.post_id
     WHERE (p.author_id = $1 OR EXISTS (
       SELECT 1 FROM friendships f
       WHERE (f.user_a_id = LEAST($1::uuid, p.author_id)
         AND f.user_b_id = GREATEST($1::uuid, p.author_id))
     ))
     AND ($2 = '' OR t.name LIKE $2 || '%')
     ORDER BY t.name ASC`,
    [request.authUser?.id, search]
  );

  response.json({ tags: ['all', ...result.rows.map((row) => row.name)] });
}));

router.get('/', requireAuth, asyncHandler(async (request, response) => {
  const tag = typeof request.query.tag === 'string' && request.query.tag !== 'all'
    ? request.query.tag.trim().toLowerCase()
    : null;
  const limit = Math.min(Math.max(Number(request.query.limit ?? 20), 1), 100);
  const offset = Math.max(Number(request.query.offset ?? 0), 0);

  const result = await query<Parameters<typeof mapPost>[0]>(
    `SELECT p.id,
            p.author_id,
            p.image_key,
            p.image_url,
            p.description,
            p.created_at,
            p.updated_at,
            u.username AS author_username,
            u.full_name AS author_full_name,
            u.profile_image_key AS author_profile_image_key,
            COALESCE(
              ARRAY_AGG(DISTINCT t.name) FILTER (WHERE t.name IS NOT NULL),
              '{}'
            ) AS tags
     FROM posts p
     INNER JOIN users u ON u.id = p.author_id
     LEFT JOIN post_tags pt ON pt.post_id = p.id
     LEFT JOIN tags t ON t.id = pt.tag_id
     WHERE (p.author_id = $1 OR EXISTS (
       SELECT 1 FROM friendships f
       WHERE (f.user_a_id = LEAST($1::uuid, p.author_id)
         AND f.user_b_id = GREATEST($1::uuid, p.author_id))
     ))
       AND ($2::text IS NULL OR EXISTS (
         SELECT 1 FROM post_tags pt_filter
         INNER JOIN tags t_filter ON t_filter.id = pt_filter.tag_id
         WHERE pt_filter.post_id = p.id AND t_filter.name = $2
       ))
     GROUP BY p.id, u.id
     ORDER BY p.created_at DESC
     LIMIT $3 OFFSET $4`,
    [request.authUser?.id, tag, limit, offset]
  );
  const comments = await getComments(result.rows.map((post) => post.id));

  response.json({
    posts: result.rows.map((post) => mapPost({ ...post, comments: comments.get(post.id) ?? [] })),
    pagination: { limit, offset, count: result.rowCount }
  });
}));

router.get('/:postId', requireAuth, asyncHandler(async (request, response) => {
  const postId = requireParam(request.params.postId, 'postId');
  const userId = request.authUser?.id as string;

  if (!(await canAccessPost(postId, userId))) {
    throw new AppError(404, 'Publicacion no encontrada', 'POST_NOT_FOUND');
  }

  const result = await query<Parameters<typeof mapPost>[0]>(
    `SELECT p.id,
            p.author_id,
            p.image_key,
            p.image_url,
            p.description,
            p.created_at,
            p.updated_at,
            u.username AS author_username,
            u.full_name AS author_full_name,
            u.profile_image_key AS author_profile_image_key,
            COALESCE(ARRAY_AGG(DISTINCT t.name) FILTER (WHERE t.name IS NOT NULL), '{}') AS tags
     FROM posts p
     INNER JOIN users u ON u.id = p.author_id
     LEFT JOIN post_tags pt ON pt.post_id = p.id
     LEFT JOIN tags t ON t.id = pt.tag_id
     WHERE p.id = $1
     GROUP BY p.id, u.id`,
    [postId]
  );
  const comments = await getComments([postId]);
  response.json({ post: mapPost({ ...result.rows[0], comments: comments.get(postId) ?? [] }) });
}));

router.get('/:postId/comments', requireAuth, asyncHandler(async (request, response) => {
  const postId = requireParam(request.params.postId, 'postId');
  if (!(await canAccessPost(postId, request.authUser?.id as string))) {
    throw new AppError(404, 'Publicacion no encontrada', 'POST_NOT_FOUND');
  }

  const result = await query(
    `SELECT c.id, c.body, c.created_at,
            json_build_object(
              'id', u.id,
              'username', u.username,
              'fullName', u.full_name,
              'profileImageKey', u.profile_image_key
            ) AS author
     FROM comments c
     INNER JOIN users u ON u.id = c.author_id
     WHERE c.post_id = $1
     ORDER BY c.created_at ASC`,
    [postId]
  );

  response.json({ comments: result.rows });
}));

router.post('/:postId/comments', requireAuth, asyncHandler(async (request, response) => {
  const postId = requireParam(request.params.postId, 'postId');
  const input = commentSchema.parse(request.body);
  const authorId = request.authUser?.id as string;

  if (!(await canAccessPost(postId, authorId))) {
    throw new AppError(404, 'Publicacion no encontrada', 'POST_NOT_FOUND');
  }

  const result = await query(
    `INSERT INTO comments (id, post_id, author_id, body)
     VALUES ($1, $2, $3, $4)
     RETURNING id, post_id, body, created_at`,
    [randomUUID(), postId, authorId, input.body]
  );

  response.status(201).json({ comment: result.rows[0] });
}));

export { router as postsRouter };
