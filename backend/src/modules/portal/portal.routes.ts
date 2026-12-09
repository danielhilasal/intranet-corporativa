// /api/portal — módulos visibles para el usuario en su empresa activa.
// Regla: un módulo solo aparece si el usuario tiene permiso asignado (lectura o total) en esa empresa.
import { Router } from 'express';
import { prisma } from '../../config/prisma.js';
import { requiereSesion, sesionDe } from '../../middlewares/auth.js';
import { manejarAsync } from '../../middlewares/errorHandler.js';
import { areaDto, nivelDto, type ModuloPortalDto } from './portal.mapeo.js';

export const portalRoutes = Router();

portalRoutes.use(requiereSesion);

portalRoutes.get(
  '/modulos',
  manejarAsync(async (req, res) => {
    const { sub, cid } = sesionDe(req);
    const permisos = await prisma.modulePermission.findMany({
      where: { userId: sub, companyId: cid, module: { isActive: true } },
      select: { level: true, module: true },
      orderBy: [{ module: { sortOrder: 'asc' } }, { module: { name: 'asc' } }],
    });

    const modulos: ModuloPortalDto[] = permisos.map(({ level, module: m }) => ({
      id: m.code,
      nombre: m.name,
      descripcion: m.description ?? '',
      icono: m.icon,
      area: areaDto(m.area),
      nivel: nivelDto(level),
      ...(m.route ? { ruta: m.route } : {}),
    }));

    res.set('Cache-Control', 'no-store');
    res.json(modulos);
  }),
);
