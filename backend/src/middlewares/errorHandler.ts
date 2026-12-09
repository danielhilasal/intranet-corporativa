// Errores HTTP controlados y manejador global. Las respuestas siempre llevan { error, message }
// (el frontend muestra `message`). Los errores no previstos no exponen detalles en producción.
import type { NextFunction, Request, RequestHandler, Response } from 'express';
import { Prisma } from '@prisma/client';
import { ZodError } from 'zod';
import { isProduction } from '../config/env.js';

export class ErrorHttp extends Error {
  constructor(
    public readonly estado: number,
    message: string,
    public readonly codigo: string = 'ERROR',
  ) {
    super(message);
    this.name = 'ErrorHttp';
  }
}

export const noAutorizado = (msg = 'Debes iniciar sesión.') => new ErrorHttp(401, msg, 'NO_AUTORIZADO');
export const prohibido = (msg = 'No tienes permiso para esta acción.') => new ErrorHttp(403, msg, 'PROHIBIDO');
export const noEncontrado = (msg = 'Recurso no encontrado.') => new ErrorHttp(404, msg, 'NO_ENCONTRADO');
export const solicitudInvalida = (msg: string) => new ErrorHttp(400, msg, 'SOLICITUD_INVALIDA');

/** Express 4 no captura promesas rechazadas: este envoltorio las pasa a next(). */
export function manejarAsync<Req extends Request = Request>(
  fn: (req: Req, res: Response, next: NextFunction) => Promise<unknown>,
): RequestHandler {
  return (req, res, next) => {
    fn(req as Req, res, next).catch(next);
  };
}

export function rutaNoEncontrada(_req: Request, _res: Response, next: NextFunction): void {
  next(noEncontrado('La ruta solicitada no existe.'));
}

export function errorHandler(err: unknown, req: Request, res: Response, _next: NextFunction): void {
  if (err instanceof ErrorHttp) {
    res.status(err.estado).json({ error: err.codigo, message: err.message });
    return;
  }

  if (err instanceof ZodError) {
    res.status(400).json({
      error: 'VALIDACION',
      message: 'Datos inválidos.',
      detalles: err.issues.map((i) => ({ campo: i.path.join('.'), mensaje: i.message })),
    });
    return;
  }

  // JSON mal formado en el body (lo lanza express.json)
  if (err instanceof SyntaxError && 'body' in err) {
    res.status(400).json({ error: 'JSON_INVALIDO', message: 'El cuerpo de la solicitud no es JSON válido.' });
    return;
  }

  if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
    res.status(409).json({ error: 'DUPLICADO', message: 'Ya existe un registro con esos datos.' });
    return;
  }

  console.error(`[Error API] ${req.method} ${req.originalUrl}:`, err);
  res.status(500).json({
    error: 'ERROR_INTERNO',
    message: isProduction ? 'Error interno del servidor.' : err instanceof Error ? err.message : String(err),
  });
}
