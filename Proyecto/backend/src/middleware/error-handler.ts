import type { ErrorRequestHandler } from 'express';
import { ZodError } from 'zod';
import { AppError } from '../utils/http';

export const errorHandler: ErrorRequestHandler = (error, _request, response, _next) => {
  if (error instanceof ZodError) {
    response.status(400).json({
      message: 'Los datos enviados no son validos'
    });
    return;
  }

  if (
    error?.code === 'LIMIT_FILE_SIZE'
    || error?.type === 'entity.too.large'
    || error?.status === 413
  ) {
    response.status(413).json({
      message: 'La imagen supera el limite de 5 MB'
    });
    return;
  }

  if (error?.code === '23505') {
    response.status(409).json({
      message: 'El recurso ya existe'
    });
    return;
  }

  if (error?.code === '23503' || error?.code === '23514') {
    response.status(400).json({
      message: 'La referencia o los datos no son validos'
    });
    return;
  }

  const appError = error instanceof AppError
    ? error
    : new AppError(500, 'Error interno del servidor', 'INTERNAL_ERROR');

  if (appError.statusCode >= 500) {
    console.error(error);
  }

  response.status(appError.statusCode).json({
    message: appError.message
  });
};
