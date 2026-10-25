import { randomUUID } from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { query, withTransaction } from '../../database/pool';
import { requireAuth } from '../../middleware/auth';
import { getImageLabelGateway } from '../integrations/image-label.gateway';
import { AppError, asyncHandler, requireParam } from '../../utils/http';

const router = Router();
const imageLabels = getImageLabelGateway();

const createPostSchema = z.object({
  imageKey: z.string().trim().min(1).max(500),
  imageUrl: z.string().trim().url().max(1_000),
  description: z.string().trim().max(10_000).default('')
});

const commentSchema = z.object({
  content: z.string().trim().min(1).max(2_000)
});

interface PostRow {
  id: string;
  author_id: string;
  image_key: string;
  image_url: string;
  description: string | null;
  created_at: Date;
  author_username: string;
  author_full_name: string;
  author_profile_image_url: string | null;
  labels: string[];
  comments?: CommentView[];
}

interface CommentView {
  id: string;
  author: { id: string; fullName: string; username: string; photoUrl: string | null };
  content: string;
  createdAt: Date;
}

function mapPost(post: PostRow) {
  return {
    id: post.id,
    author: {
      id: post.author_id,
      fullName: post.author_full_name,
      username: post.author_username,
      photoUrl: post.author_profile_image_url
    },
    imageUrl: post.image_url,
    description: post.description ?? '',
    labels: post.labels ?? [],
    createdAt: post.created_at,
    comments: post.comments ?? []
  };
}

async function commentsForPosts(postIds: string[]): Promise<Map<string, CommentView[]>> {
  const grouped = new Map<string, CommentView[]>();
  if (postIds.length === 0) return grouped;

  const result = await query<{
    post_id: string;
    id: string;
    body: string;
    created_at: Date;
    author_id: string;
    username: string;
    full_name: string;
    profile_image_url: string | null;
  }>(
    `SELECT c.post_id, c.id, c.body, c.created_at,
            u.id AS author_id, u.username, u.full_name, u.profile_image_url
     FROM comments c
     INNER JOIN users u ON u.id = c.author_id
     WHERE c.post_id = ANY($1::uuid[])
     ORDER BY c.created_at ASC`,
    [postIds]
  );

  for (const row of result.rows) {
    const comments = grouped.get(row.post_id) ?? [];
    comments.push({
      id: row.id,
      author: {
        id: row.author_id,
        fullName: row.full_name,
        username: row.username,
        photoUrl: row.profile_image_url
      },
      content: row.body,
      createdAt: row.created_at
    });
    grouped.set(row.post_id, comments);
  }

  return grouped;
}

async function canAccessPost(postId: string, userId: string): Promise<boolean> {
  const result = await query(
    `SELECT 1 FROM posts p
     WHERE p.id = $1
       AND (p.author_id = $2 OR EXISTS (
         SELECT 1 FROM friendships f
         WHERE f.user_a_id = LEAST($2::uuid, p.author_id)
           AND f.user_b_id = GREATEST($2::uuid, p.author_id)
       ))`,
    [postId, userId]
  );
  return (result.rowCount ?? 0) > 0;
}

router.get('/', requireAuth, asyncHandler(async (request, response) => {
  const result = await query<PostRow>(
    `SELECT p.id, p.author_id, p.image_key, p.image_url, p.description, p.created_at,
            u.username AS author_username,
            u.full_name AS author_full_name,
            u.profile_image_url AS author_profile_image_url,
            COALESCE(
              ARRAY_AGG(DISTINCT t.name) FILTER (WHERE t.name IS NOT NULL),
              '{}'
            ) AS labels
     FROM posts p
     INNER JOIN users u ON u.id = p.author_id
     LEFT JOIN post_tags pt ON pt.post_id = p.id
     LEFT JOIN tags t ON t.id = pt.tag_id
     WHERE p.author_id = $1 OR EXISTS (
       SELECT 1 FROM friendships f
       WHERE f.user_a_id = LEAST($1::uuid, p.author_id)
         AND f.user_b_id = GREATEST($1::uuid, p.author_id)
     )
     GROUP BY p.id, u.id
     ORDER BY p.created_at DESC`,
    [request.authUser?.id]
  );
  const comments = await commentsForPosts(result.rows.map((post) => post.id));
  response.json(result.rows.map((post) => mapPost({
    ...post,
    comments: comments.get(post.id) ?? []
  })));
}));

router.post('/', requireAuth, asyncHandler(async (request, response) => {
  const input = createPostSchema.parse(request.body);
  const authorId = request.authUser?.id as string;
  const labels = [...new Set((await imageLabels.detectLabels(input.imageKey))
    .map((label) => label.trim())
    .filter(Boolean))];

  const post = await withTransaction(async (client) => {
    const inserted = await client.query<{
      id: string;
      author_id: string;
      image_key: string;
      image_url: string;
      description: string;
      created_at: Date;
    }>(
      `INSERT INTO posts (id, author_id, image_key, image_url, description)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, author_id, image_key, image_url, description, created_at`,
      [randomUUID(), authorId, input.imageKey, input.imageUrl, input.description]
    );

    for (const label of labels) {
      const tag = await client.query<{ id: string }>(
        `INSERT INTO tags (id, name) VALUES ($1, $2)
         ON CONFLICT (name) DO UPDATE SET name = EXCLUDED.name
         RETURNING id`,
        [randomUUID(), label]
      );
      await client.query(
        'INSERT INTO post_tags (post_id, tag_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
        [inserted.rows[0].id, tag.rows[0].id]
      );
    }

    return inserted.rows[0];
  });

  const author = await query<{
    username: string;
    full_name: string;
    profile_image_url: string | null;
  }>('SELECT username, full_name, profile_image_url FROM users WHERE id = $1', [authorId]);

  response.status(201).json(mapPost({
    ...post,
    author_username: author.rows[0].username,
    author_full_name: author.rows[0].full_name,
    author_profile_image_url: author.rows[0].profile_image_url,
    labels,
    comments: []
  }));
}));

router.post('/:postId/comments', requireAuth, asyncHandler(async (request, response) => {
  const postId = requireParam(request.params.postId, 'postId');
  const { content } = commentSchema.parse(request.body);
  const authorId = request.authUser?.id as string;

  if (!(await canAccessPost(postId, authorId))) {
    throw new AppError(404, 'Publicacion no encontrada', 'POST_NOT_FOUND');
  }

  const result = await query<{
    id: string;
    body: string;
    created_at: Date;
    username: string;
    full_name: string;
    profile_image_url: string | null;
  }>(
    `WITH inserted AS (
       INSERT INTO comments (id, post_id, author_id, body)
       VALUES ($1, $2, $3, $4)
       RETURNING id, author_id, body, created_at
     )
     SELECT i.id, i.body, i.created_at, u.username, u.full_name, u.profile_image_url
     FROM inserted i INNER JOIN users u ON u.id = i.author_id`,
    [randomUUID(), postId, authorId, content]
  );
  const comment = result.rows[0];

  response.status(201).json({
    id: comment.id,
    author: {
      id: authorId,
      fullName: comment.full_name,
      username: comment.username,
      photoUrl: comment.profile_image_url
    },
    content: comment.body,
    createdAt: comment.created_at
  });
}));

export { router as postsRouter };
