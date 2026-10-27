from typing import Any


def public_user(row: dict[str, Any]) -> dict[str, Any]:
    return {
        "id": row["id"],
        "fullName": row["full_name"],
        "username": row["username"],
        "photoUrl": row.get("profile_image_url"),
    }


def full_user(row: dict[str, Any]) -> dict[str, Any]:
    return {
        **public_user(row),
        "email": row["email"],
        "dpi": row["dpi"],
    }


def comment_view(row: dict[str, Any]) -> dict[str, Any]:
    return {
        "id": row["id"],
        "author": public_user(
            {
                "id": row["author_id"],
                "full_name": row["full_name"],
                "username": row["username"],
                "profile_image_url": row.get("profile_image_url"),
            }
        ),
        "content": row["body"],
        "createdAt": row["created_at"],
    }


def post_view(row: dict[str, Any], comments: list[dict[str, Any]] | None = None) -> dict[str, Any]:
    return {
        "id": row["id"],
        "author": public_user(
            {
                "id": row["author_id"],
                "full_name": row["author_full_name"],
                "username": row["author_username"],
                "profile_image_url": row.get("author_profile_image_url"),
            }
        ),
        "imageUrl": row["image_url"],
        "description": row.get("description") or "",
        "labels": row.get("labels") or [],
        "createdAt": row["created_at"],
        "comments": comments or [],
    }
