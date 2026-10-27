import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request, WebSocket
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from psycopg import Error as DatabaseError
from starlette.exceptions import HTTPException as StarletteHTTPException

from app.config import get_settings
from app.database import close_database, connection, open_database
from app.errors import (
    AppError,
    app_error_handler,
    database_error_handler,
    validation_error_handler,
)
from app.realtime import manager, subscriber, websocket_endpoint
from app.routers import auth, chat, friends, integrations, posts, users

settings = get_settings()
logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    await open_database()
    subscriber.start()
    yield
    await subscriber.stop()
    await manager.close()
    await close_database()


app = FastAPI(title="Semi-Social Backend", version="1.0.0", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=list(settings.cors_origins),
    allow_credentials=False,
    allow_methods=["GET", "POST", "PUT", "OPTIONS"],
    allow_headers=["Content-Type", "Authorization"],
)
app.add_exception_handler(AppError, app_error_handler)
app.add_exception_handler(RequestValidationError, validation_error_handler)
app.add_exception_handler(DatabaseError, database_error_handler)


@app.exception_handler(Exception)
async def unexpected_error(_request: Request, error: Exception) -> JSONResponse:
    logger.exception("Error no controlado", exc_info=error)
    return JSONResponse(status_code=500, content={"message": "Error interno del servidor"})


@app.middleware("http")
async def security_headers(request: Request, call_next):
    content_length = request.headers.get("content-length")
    if content_length:
        try:
            if int(content_length) > 2 * 1024 * 1024:
                return JSONResponse(
                    status_code=413,
                    content={"message": "El cuerpo de la solicitud es demasiado grande"},
                )
        except ValueError:
            return JSONResponse(status_code=400, content={"message": "Content-Length no es valido"})
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "no-referrer"
    return response


@app.exception_handler(StarletteHTTPException)
async def http_error(_request: Request, error: StarletteHTTPException) -> JSONResponse:
    message = "Ruta no encontrada" if error.status_code == 404 else str(error.detail)
    return JSONResponse(status_code=error.status_code, content={"message": message})


@app.get("/health")
async def health() -> JSONResponse:
    try:
        async with connection() as database:
            cursor = await database.execute(
                "SELECT NOW()::text AS now, current_database() AS database"
            )
            row = await cursor.fetchone()
        return JSONResponse(
            content={
                "status": "ok",
                "service": "semi-social-backend-python",
                "database": row["database"],
                "checkedAt": row["now"],
            }
        )
    except Exception:
        return JSONResponse(
            status_code=503,
            content={
                "status": "degraded",
                "service": "semi-social-backend-python",
                "database": "unavailable",
            },
        )


if settings.enable_local_auth and settings.environment != "production":
    app.include_router(auth.router)
app.include_router(users.router)
app.include_router(friends.router)
app.include_router(posts.router)
app.include_router(chat.router)
app.include_router(integrations.router)


@app.websocket("/ws")
async def chat_socket(websocket: WebSocket) -> None:
    await websocket_endpoint(websocket)
