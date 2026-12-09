// Freno a la fuerza bruta en el login: cuenta fallos por (IP + usuario) y por IP en una ventana.
// Vive en memoria del proceso: suficiente para una sola instancia de Node (PM2 fork).
// Si se pasa a varias instancias (cluster), mover a PostgreSQL o Redis.
import { ErrorHttp } from '../../middlewares/errorHandler.js';

const VENTANA_MS = 15 * 60_000;
const MAX_POR_USUARIO = 8;
const MAX_POR_IP = 40;

interface Contador {
  fallos: number;
  inicio: number;
}

const contadores = new Map<string, Contador>();

function vigente(clave: string, ahora: number): Contador | undefined {
  const c = contadores.get(clave);
  if (c && ahora - c.inicio > VENTANA_MS) {
    contadores.delete(clave);
    return undefined;
  }
  return c;
}

function claves(ip: string, usuario: string): [string, string] {
  return [`u:${ip}:${usuario.toLowerCase()}`, `ip:${ip}`];
}

/** Lanza 429 si la IP o la combinación IP + usuario superó el límite. */
export function verificarIntentos(ip: string, usuario: string): void {
  const ahora = Date.now();
  const [cUsuario, cIp] = claves(ip, usuario);
  const porUsuario = vigente(cUsuario, ahora);
  const porIp = vigente(cIp, ahora);
  if ((porUsuario?.fallos ?? 0) >= MAX_POR_USUARIO || (porIp?.fallos ?? 0) >= MAX_POR_IP) {
    throw new ErrorHttp(429, 'Demasiados intentos fallidos. Espera 15 minutos e intenta de nuevo.', 'DEMASIADOS_INTENTOS');
  }
}

export function registrarFallo(ip: string, usuario: string): void {
  const ahora = Date.now();
  for (const clave of claves(ip, usuario)) {
    const c = vigente(clave, ahora);
    if (c) c.fallos += 1;
    else contadores.set(clave, { fallos: 1, inicio: ahora });
  }
}

export function limpiarFallos(ip: string, usuario: string): void {
  contadores.delete(claves(ip, usuario)[0]);
}

// Limpieza periódica para que el mapa no crezca sin límite.
setInterval(() => {
  const ahora = Date.now();
  for (const [clave, c] of contadores) if (ahora - c.inicio > VENTANA_MS) contadores.delete(clave);
}, VENTANA_MS).unref();
