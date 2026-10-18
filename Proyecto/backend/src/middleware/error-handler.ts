import type { ErrorRequestHandler } from 'express';
import { ZodError } from 'zod';
import { AppError } from '../utils/http';

export const errorHandler: ErrorRequestHandler = (error, _request, response, _next) => {
  if (error instanceof ZodError) {
    response.status(400).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Los datos enviados no son validos',
        details: error.flatten().fieldErrors
      }
    });
    return;
  }

  if (error?.code === 'LIMIT_FILE_SIZE') {
    response.status(413).json({
      error: { code: 'IMAGE_TOO_LARGE', message: 'La imagen supera el limite de 5 MB' }
    });
    return;
  }

  if (error?.code === '23505') {
    response.status(409).json({
      error: { code: 'DUPLICATE_RESOURCE', message: 'El recurso ya existe' }
    });
    return;
  }

  if (error?.code === '23503' || error?.code === '23514') {
    response.status(400).json({
      error: { code: 'INVALID_REFERENCE', message: 'La referencia o los datos no son validos' }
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
    error: { code: appError.code, message: appError.message }
  });
};
