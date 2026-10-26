import os
from typing import Any

import httpx
import pytest


def shape(value: Any) -> Any:
    if isinstance(value, dict):
        return {key: shape(item) for key, item in sorted(value.items())}
    if isinstance(value, list):
        return [shape(value[0])] if value else []
    if value is None:
        return None
    return type(value).__name__


@pytest.mark.cross_backend
async def test_node_and_python_return_compatible_shapes() -> None:
    node_url = os.getenv("NODE_API_URL")
    python_url = os.getenv("PYTHON_API_URL")
    token = os.getenv("COMPAT_AUTH_TOKEN")
    if not all((node_url, python_url, token)):
        pytest.skip("Faltan URLs o token para comparar Node y Python")

    headers = {"Authorization": f"Bearer {token}"}
    paths = ["/users/me", "/users?scope=non-friends", "/friends", "/friends/requests", "/posts"]
    async with httpx.AsyncClient(headers=headers, timeout=10) as client:
        for path in paths:
            node_response = await client.get(f"{node_url.rstrip('/')}{path}")
            python_response = await client.get(f"{python_url.rstrip('/')}{path}")
            assert python_response.status_code == node_response.status_code, path
            assert shape(python_response.json()) == shape(node_response.json()), path
