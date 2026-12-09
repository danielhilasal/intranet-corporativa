// Rutas de /api/auth. El refresh token viaja solo en una cookie HttpOnly limitada a /api/auth.
import { Router, type CookieOptions, type Request, type Response } from 'express';
import { isProduction } from '../../config/env.js';
import { requiereSesion, sesionDe } from '../../middlewares/auth.js';
import { ErrorHttp, manejarAsync, noAutorizado } from '../../middlewares/errorHandler.js';
import { cambiarEmpresaSchema, loginSchema } from './auth.schemas.js';
import * as servicio from './auth.service.js';
import { MS_REFRESH } from './tokens.js';
import { listarEmpresas } from '../users/users.service.js';

const COOKIE_REFRESH = 'intranet_rt';

const opcionesCookie: CookieOptions = {
  httpOnly: true,
  secure: isProduction, // En producción Nginx sirve todo por HTTPS
  sameSite: 'strict',
  path: '/api/auth',
};

function leerCookieRefresh(req: Request): string | null {
  const cabecera = req.headers.cookie;
  if (!cabecera) return null;
  for (const parte of cabecera.split(';')) {
    const [nombre, ...valor] = parte.trim().split('=');
    if (nombre === COOKIE_REFRESH) return decodeURIComponent(valor.join('='));
  }
  return null;
}

function meta(req: Request): servicio.MetaCliente {
  return { ip: req.ip ?? 'desconocida', userAgent: req.get('user-agent') ?? null };
}

function responderSesion(res: Response, resultado: servicio.ResultadoSesion): void {
  // "Recordarme" = cookie persistente; si no, se borra al cerrar el navegador.
  res.cookie(COOKIE_REFRESH, resultado.refreshToken, {
    ...opcionesCookie,
    ...(resultado.persistente ? { maxAge: MS_REFRESH } : {}),
  });
  res.set('Cache-Control', 'no-store');
  res.json(resultado.respuesta);
}

export const authRoutes = Router();

// Pública: empresas activas para el selector de la pantalla de login.
authRoutes.get(
  '/empresas',
  manejarAsync(async (_req, res) => {
    res.json(await listarEmpresas());
  }),
);

authRoutes.post(
  '/login',
  manejarAsync(async (req, res) => {
    const entrada = loginSchema.parse(req.body);
    responderSesion(res, await servicio.iniciarSesion(entrada, meta(req)));
  }),
);

authRoutes.post(
  '/refresh',
  manejarAsync(async (req, res) => {
    const token = leerCookieRefresh(req);
    if (!token) throw noAutorizado('No hay una sesión activa.');
    try {
      responderSesion(res, await servicio.renovarSesion(token, meta(req)));
    } catch (error) {
      // Solo se borra la cookie si la sesión es inválida; un fallo temporal (ej. base caída) no cierra sesión.
      if (error instanceof ErrorHttp && error.estado === 401) res.clearCookie(COOKIE_REFRESH, opcionesCookie);
      throw error;
    }
  }),
);

authRoutes.post(
  '/empresa',
  requiereSesion,
  manejarAsync(async (req, res) => {
    const { empresa } = cambiarEmpresaSchema.parse(req.body);
    const token = leerCookieRefresh(req);
    if (!token) throw noAutorizado('No hay una sesión activa.');
    responderSesion(res, await servicio.cambiarEmpresa(token, sesionDe(req).sub, empresa, meta(req)));
  }),
);

authRoutes.post(
  '/logout',
  manejarAsync(async (req, res) => {
    const token = leerCookieRefresh(req);
    if (token) await servicio.cerrarSesion(token);
    res.clearCookie(COOKIE_REFRESH, opcionesCookie);
    res.status(204).end();
  }),
);

authRoutes.get(
  '/perfil',
  requiereSesion,
  manejarAsync(async (req, res) => {
    const sesion = sesionDe(req);
    res.json(await servicio.perfil(sesion.sub, sesion.emp));
  }),
);
