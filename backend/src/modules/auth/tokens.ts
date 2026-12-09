// Emisión y verificación de tokens.
// - Access token: JWT corto (JWT_ACCESS_EXPIRES_IN) que el frontend guarda solo en memoria.
// - Refresh token: valor aleatorio opaco en cookie HttpOnly; en la base solo se guarda su HMAC.
import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { RoleName } from '@prisma/client';
import { z } from 'zod';
import { duracionAMs, env } from '../../config/env.js';

const EMISOR = 'intranet-hilasal';

export const MS_ACCESO = duracionAMs(env.JWT_ACCESS_EXPIRES_IN);
export const MS_REFRESH = duracionAMs(env.JWT_REFRESH_EXPIRES_IN);

const payloadSchema = z.object({
  sub: z.string().uuid(),
  rol: z.nativeEnum(RoleName),
  emp: z.string().min(1), // Código de la empresa activa (TSA, EXP)
  cid: z.string().uuid(), // Id de la empresa activa
  dep: z.string().uuid().nullable(),
});

export type SesionAcceso = z.infer<typeof payloadSchema>;

export function firmarAcceso(sesion: SesionAcceso): string {
  return jwt.sign(sesion, env.JWT_SECRET, {
    algorithm: 'HS256',
    issuer: EMISOR,
    expiresIn: Math.floor(MS_ACCESO / 1000),
  });
}

/** Devuelve la sesión si el token es válido; lanza si está vencido, alterado o mal formado. */
export function verificarAcceso(token: string): SesionAcceso {
  const decodificado = jwt.verify(token, env.JWT_SECRET, { algorithms: ['HS256'], issuer: EMISOR });
  return payloadSchema.parse(decodificado);
}

export function generarRefresh(): string {
  return crypto.randomBytes(48).toString('base64url');
}

/** HMAC con JWT_REFRESH_SECRET: si se filtra la tabla, los hashes no sirven sin el secreto. */
export function hashRefresh(token: string): string {
  return crypto.createHmac('sha256', env.JWT_REFRESH_SECRET).update(token).digest('hex');
}
