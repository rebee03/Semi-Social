from collections import defaultdict
from typing import Annotated
from uuid import UUID, uuid4

from fastapi import APIRouter, Depends

from app.auth import current_user
from app.database import connection, transaction
from app.errors import AppError
from app.integrations import ImageLabelGateway, get_image_label_gateway
from app.presenters import comment_view, post_view
from app.schemas import CommentInput, PostInput, UserContext

router = APIRouter(prefix="/posts", tags=["posts"])
AuthenticatedUser = Annotated[UserContext, Depends(current_user)]
Labels = Annotated[ImageLabelGateway, Depends(get_image_label_gateway)]


@router.get("")
async def list_posts(user: AuthenticatedUser) -> list[dict]:
    async with connection() as database:
        cursor = await database.execute(
            """SELECT p.id, p.author_id, p.image_key, p.image_url, p.description, p.created_at,
                      u.username AS author_username, u.full_name AS author_full_name,
                      u.profile_image_url AS author_profile_image_url,
                      COALESCE(ARRAY_AGG(DISTINCT t.name) FILTER (WHERE t.name IS NOT NULL),
                               '{}') AS labels
               FROM posts p INNER JOIN users u ON u.id = p.author_id
               LEFT JOIN post_tags pt ON pt.post_id = p.id
               LEFT JOIN tags t ON t.id = pt.tag_id
               WHERE p.author_id = %s OR EXISTS (
                 SELECT 1 FROM friendships f
                 WHERE f.user_a_id = LEAST(%s::uuid, p.author_id)
                   AND f.user_b_id = GREATEST(%s::uuid, p.author_id))
               GROUP BY p.id, u.id ORDER BY p.created_at DESC""",
            (user.id, user.id, user.id),
        )
        posts = await cursor.fetchall()
        grouped: dict[UUID, list[dict]] = defaultdict(list)
        if posts:
            comments_cursor = await database.execute(
                """SELECT c.post_id, c.id, c.body, c.created_at,
                          u.id AS author_id, u.username, u.full_name, u.profile_image_url
                   FROM comments c INNER JOIN users u ON u.id = c.author_id
                   WHERE c.post_id = ANY(%s::uuid[]) ORDER BY c.created_at ASC""",
                ([post["id"] for post in posts],),
            )
            for row in await comments_cursor.fetchall():
                grouped[row["post_id"]].append(comment_view(row))
    return [post_view(post, grouped[post["id"]]) for post in posts]


@router.post("", status_code=201)
async def create_post(input: PostInput, user: AuthenticatedUser, labels_gateway: Labels) -> dict:
    detected = await labels_gateway.detect_labels(input.imageKey)
    labels = list(dict.fromkeys(label.strip() for label in detected if label.strip()))
    post_id = uuid4()
    async with transaction() as database:
        cursor = await database.execute(
            """INSERT INTO posts (id, author_id, image_key, image_url, description)
               VALUES (%s, %s, %s, %s, %s)
               RETURNING id, author_id, image_key, image_url, description, created_at""",
            (post_id, user.id, input.imageKey, str(input.imageUrl), input.description.strip()),
        )
        post = await cursor.fetchone()
        for label in labels:
            tag_cursor = await database.execute(
                """INSERT INTO tags (id, name) VALUES (%s, %s)
                   ON CONFLICT (name) DO UPDATE SET name = EXCLUDED.name RETURNING id""",
                (uuid4(), label),
            )
            tag = await tag_cursor.fetchone()
            await database.execute(
                "INSERT INTO post_tags (post_id, tag_id) VALUES (%s, %s) ON CONFLICT DO NOTHING",
                (post_id, tag["id"]),
            )
        author_cursor = await database.execute(
            "SELECT username, full_name, profile_image_url FROM users WHERE id = %s",
            (user.id,),
        )
        author = await author_cursor.fetchone()
    return post_view(
        {
            **post,
            "author_username": author["username"],
            "author_full_name": author["full_name"],
            "author_profile_image_url": author["profile_image_url"],
            "labels": labels,
        }
    )


@router.post("/{post_id}/comments", status_code=201)
async def create_comment(post_id: UUID, input: CommentInput, user: AuthenticatedUser) -> dict:
    async with connection() as database:
        access = await database.execute(
            """SELECT 1 FROM posts p WHERE p.id = %s AND (p.author_id = %s OR EXISTS (
                 SELECT 1 FROM friendships f
                 WHERE f.user_a_id = LEAST(%s::uuid, p.author_id)
                   AND f.user_b_id = GREATEST(%s::uuid, p.author_id)))""",
            (post_id, user.id, user.id, user.id),
        )
        if await access.fetchone() is None:
            raise AppError(404, "Publicacion no encontrada", "POST_NOT_FOUND")
        cursor = await database.execute(
            """WITH inserted AS (
                 INSERT INTO comments (id, post_id, author_id, body)
                 VALUES (%s, %s, %s, %s)
                 RETURNING id, author_id, body, created_at)
               SELECT i.id, i.author_id, i.body, i.created_at,
                      u.username, u.full_name, u.profile_image_url
               FROM inserted i INNER JOIN users u ON u.id = i.author_id""",
            (uuid4(), post_id, user.id, input.content.strip()),
        )
        row = await cursor.fetchone()
    return comment_view(row)
