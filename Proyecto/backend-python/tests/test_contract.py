from uuid import UUID

import httpx
import pytest

from app.auth import current_user
from app.main import app
from app.schemas import UserContext

TEST_USER = UserContext(
    id=UUID("00000000-0000-0000-0000-000000000001"),
    username="ana",
    email="ana@example.com",
)


async def authenticated_user() -> UserContext:
    return TEST_USER


@pytest.fixture
async def client():
    app.dependency_overrides[current_user] = authenticated_user
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://test") as current:
        yield current
    app.dependency_overrides.clear()


def test_exposes_frontend_contract_routes() -> None:
    routes = {
        (method, route.path) for route in app.routes for method in getattr(route, "methods", set())
    }
    expected = {
        ("POST", "/auth/register"),
        ("POST", "/auth/confirm"),
        ("POST", "/auth/resend-code"),
        ("POST", "/auth/login"),
        ("POST", "/auth/face-login"),
        ("GET", "/users/me"),
        ("PUT", "/users/me"),
        ("GET", "/users"),
        ("GET", "/friends"),
        ("GET", "/friends/requests"),
        ("POST", "/friends/requests"),
        ("PUT", "/friends/requests/{request_id}"),
        ("GET", "/posts"),
        ("POST", "/posts"),
        ("POST", "/posts/{post_id}/comments"),
        ("GET", "/chat/{friend_id}/messages"),
        ("POST", "/chat/{friend_id}/messages"),
        ("POST", "/translate"),
        ("POST", "/bot/message"),
    }
    assert expected <= routes
    assert any(route.path == "/ws" for route in app.routes)
    assert all(not path.startswith("/api/") for _, path in routes)


@pytest.mark.parametrize("path", ["/translate", "/bot/message"])
async def test_pending_integrations_are_explicit(client: httpx.AsyncClient, path: str) -> None:
    response = await client.post(path, json={})
    assert response.status_code == 501
    assert response.json()["message"]


async def test_validation_errors_follow_spanish_message_contract(
    client: httpx.AsyncClient,
) -> None:
    response = await client.post(
        "/chat/00000000-0000-0000-0000-000000000002/messages",
        json={"content": ""},
    )
    assert response.status_code == 400
    assert response.json() == {"message": "Los datos enviados no son validos"}


async def test_unknown_route_uses_contract_error(client: httpx.AsyncClient) -> None:
    response = await client.get("/does-not-exist")
    assert response.status_code == 404
    assert response.json() == {"message": "Ruta no encontrada"}


async def test_rejects_declared_bodies_over_two_megabytes(client: httpx.AsyncClient) -> None:
    response = await client.post(
        "/translate", content=b"{}", headers={"Content-Length": str(2 * 1024 * 1024 + 1)}
    )
    assert response.status_code == 413
    assert response.json()["message"]


async def test_authentication_is_required_without_override() -> None:
    app.dependency_overrides.clear()
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
        response = await client.get("/friends")
    assert response.status_code == 401
    assert response.json() == {"message": "Se requiere un token Bearer"}
