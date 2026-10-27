from fastapi import Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from psycopg.errors import CheckViolation, ForeignKeyViolation, UniqueViolation


class AppError(Exception):
    def __init__(self, status_code: int, message: str, code: str = "APP_ERROR") -> None:
        super().__init__(message)
        self.status_code = status_code
        self.message = message
        self.code = code


async def app_error_handler(_request: Request, error: AppError) -> JSONResponse:
    return JSONResponse(status_code=error.status_code, content={"message": error.message})


async def validation_error_handler(
    _request: Request, _error: RequestValidationError
) -> JSONResponse:
    return JSONResponse(status_code=400, content={"message": "Los datos enviados no son validos"})


async def database_error_handler(_request: Request, error: Exception) -> JSONResponse:
    if isinstance(error, UniqueViolation):
        return JSONResponse(status_code=409, content={"message": "El recurso ya existe"})
    if isinstance(error, (ForeignKeyViolation, CheckViolation)):
        return JSONResponse(
            status_code=400,
            content={"message": "La referencia o los datos no son validos"},
        )
    return JSONResponse(status_code=500, content={"message": "Error interno del servidor"})
