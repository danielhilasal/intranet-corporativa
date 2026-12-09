// Control de acceso: por rol (ADMIN, APPROVER, EMPLOYEE) y por permiso de módulo en la empresa activa.
// Usar siempre después de requiereSesion.
import type { NextFunction, Request, Response } from 'express';
import { PermissionLevel, type RoleName } from '@prisma/client';
import { prisma } from '../config/prisma.js';
import { sesionDe } from './auth.js';
import { manejarAsync, prohibido } from './errorHandler.js';

export function requiereRol(...roles: RoleName[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const sesion = sesionDe(req);
    if (!roles.includes(sesion.rol)) {
      next(prohibido());
      return;
    }
    next();
  };
}

/** Nivel de permiso del usuario sobre un módulo en su empresa activa, o null si no tiene acceso. */
export async function nivelEnModulo(
  userId: string,
  companyId: string,
  codigoModulo: string,
): Promise<PermissionLevel | null> {
  const permiso = await prisma.modulePermission.findFirst({
    where: { userId, companyId, module: { code: codigoModulo, isActive: true } },
    select: { level: true },
  });
  return permiso?.level ?? null;
}

/**
 * Exige permiso sobre un módulo del portal. Por defecto basta lectura;
 * con nivel FULL se exige acceso total (para crear, editar o aprobar).
 * El rol ADMIN no da acceso automático a los módulos: también necesita permiso asignado.
 */
export function requiereModulo(codigoModulo: string, nivelMinimo: PermissionLevel = PermissionLevel.READ) {
  return manejarAsync(async (req, _res, next) => {
    const sesion = sesionDe(req);
    const nivel = await nivelEnModulo(sesion.sub, sesion.cid, codigoModulo);
    if (!nivel || (nivelMinimo === PermissionLevel.FULL && nivel !== PermissionLevel.FULL)) {
      throw prohibido('No tienes permiso para este módulo.');
    }
    next();
  });
}
