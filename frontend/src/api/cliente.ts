/**
 * Cliente HTTP del portal. Siempre usa rutas relativas (/api/...) para trabajar detrás de Nginx
 * sin CORS ni puertos fijos (CLAUDE.md §3.4).
 * - El access token vive solo en memoria (no en localStorage).
 * - El refresh token viaja en cookie HttpOnly; ante un 401 se intenta renovar una vez.
 */
import type { SesionRespuesta } from '../types';

export class ErrorApi extends Error {
  constructor(
    public readonly estado: number,
    mensaje: string,
  ) {
    super(mensaje);
    this.name = 'ErrorApi';
  }
}

let tokenAcceso: string | null = null;
let alExpirarSesion: (() => void) | null = null;

export function establecerToken(token: string | null): void {
  tokenAcceso = token;
}

/** Token vigente (lo usa Socket.io al reconectar, para no reutilizar uno vencido). */
export function obtenerToken(): string | null {
  return tokenAcceso;
}

/** AuthContext registra aquí qué hacer si la renovación falla (cerrar sesión). */
export function registrarExpiracion(callback: () => void): void {
  alExpirarSesion = callback;
}

interface OpcionesSolicitud extends Omit<RequestInit, 'body'> {
  json?: unknown;
}

async function ejecutar(ruta: string, opciones: OpcionesSolicitud): Promise<Response> {
  const { json, headers, ...resto } = opciones;
  const cabeceras = new Headers(headers);
  cabeceras.set('Accept', 'application/json');
  if (json !== undefined) cabeceras.set('Content-Type', 'application/json');
  if (tokenAcceso) cabeceras.set('Authorization', `Bearer ${tokenAcceso}`);

  return fetch(`/api${ruta}`, {
    ...resto,
    headers: cabeceras,
    credentials: 'include',
    body: json !== undefined ? JSON.stringify(json) : undefined,
  });
}

async function leerError(resp: Response): Promise<ErrorApi> {
  let mensaje = `Error ${resp.status}`;
  try {
    const cuerpo: unknown = await resp.json();
    if (cuerpo && typeof cuerpo === 'object') {
      const c = cuerpo as { message?: unknown; error?: unknown };
      if (typeof c.message === 'string') mensaje = c.message;
      else if (typeof c.error === 'string') mensaje = c.error;
    }
  } catch {
    // Respuesta sin JSON (ej. 502 de Nginx): se usa el mensaje genérico.
  }
  return new ErrorApi(resp.status, mensaje);
}

let renovacionEnCurso: Promise<SesionRespuesta | null> | null = null;

/** POST /api/auth/refresh usando la cookie HttpOnly. Devuelve null si no hay sesión. */
export function renovarSesion(): Promise<SesionRespuesta | null> {
  // Varias peticiones con 401 simultáneas comparten una sola renovación.
  renovacionEnCurso ??= (async () => {
    try {
      const resp = await ejecutar('/auth/refresh', { method: 'POST' });
      if (!resp.ok) return null;
      const sesion = (await resp.json()) as SesionRespuesta;
      establecerToken(sesion.accessToken);
      return sesion;
    } catch {
      return null;
    } finally {
      renovacionEnCurso = null;
    }
  })();
  return renovacionEnCurso;
}

export async function solicitar<T>(ruta: string, opciones: OpcionesSolicitud = {}): Promise<T> {
  let resp = await ejecutar(ruta, opciones);

  if (resp.status === 401 && !ruta.startsWith('/auth/')) {
    const sesion = await renovarSesion();
    if (!sesion) {
      alExpirarSesion?.();
      throw new ErrorApi(401, 'Tu sesión expiró. Vuelve a ingresar.');
    }
    resp = await ejecutar(ruta, opciones);
  }

  if (!resp.ok) throw await leerError(resp);
  if (resp.status === 204) return undefined as T;
  return (await resp.json()) as T;
}
