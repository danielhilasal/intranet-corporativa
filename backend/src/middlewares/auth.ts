// Autenticación JWT para la API: exige "Authorization: Bearer <access token>".
import type { NextFunction, Request, Response } from 'express';
import { verificarAcceso, type SesionAcceso } from '../modules/auth/tokens.js';
import { noAutorizado } from './errorHandler.js';

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      sesion?: SesionAcceso;
    }
  }
}

export function requiereSesion(req: Request, _res: Response, next: NextFunction): void {
  const cabecera = req.headers.authorization;
  const token = cabecera?.startsWith('Bearer ') ? cabecera.slice(7).trim() : '';
  if (!token) {
    next(noAutorizado());
    return;
  }
  try {
    req.sesion = verificarAcceso(token);
    next();
  } catch {
    // 401 hace que el frontend intente renovar con la cookie de refresh.
    next(noAutorizado('Tu sesión expiró. Vuelve a ingresar.'));
  }
}

/** Sesión de una ruta protegida por requiereSesion (lanza si se usa fuera de ella). */
export function sesionDe(req: Request): SesionAcceso {
  if (!req.sesion) throw noAutorizado();
  return req.sesion;
}
