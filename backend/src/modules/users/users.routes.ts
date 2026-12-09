// /api/users — Administrador de Permisos (solo rol ADMIN).
import { RoleName } from '@prisma/client';
import { Router } from 'express';
import { z } from 'zod';
import { requiereSesion, sesionDe } from '../../middlewares/auth.js';
import { requiereRol } from '../../middlewares/rbac.js';
import { manejarAsync } from '../../middlewares/errorHandler.js';
import { codigoEmpresaSchema } from '../auth/auth.schemas.js';
import * as servicio from './users.service.js';

const idSchema = z.object({ id: z.string().uuid('Id de colaborador inválido.') });
const empresaQuery = z.object({ empresa: codigoEmpresaSchema, buscar: z.string().trim().max(100).optional() });

const permisosSchema = z.object({
  empresa: codigoEmpresaSchema,
  permisos: z
    .array(
      z.object({
        modulo: z.string().trim().min(1).max(50),
        nivel: z.enum(['total', 'lectura', 'ninguno']),
      }),
    )
    .min(1)
    .max(200),
});

const empresasSchema = z.object({ empresas: z.array(codigoEmpresaSchema).max(20) });

export const usersRoutes = Router();

usersRoutes.use(requiereSesion, requiereRol(RoleName.ADMIN));

usersRoutes.get(
  '/empresas',
  manejarAsync(async (_req, res) => {
    res.json(await servicio.listarEmpresas());
  }),
);

usersRoutes.get(
  '/',
  manejarAsync(async (req, res) => {
    const { empresa, buscar } = empresaQuery.parse(req.query);
    res.json(await servicio.listarColaboradores(empresa, buscar || undefined));
  }),
);

usersRoutes.get(
  '/:id/permisos',
  manejarAsync(async (req, res) => {
    const { id } = idSchema.parse(req.params);
    const { empresa } = empresaQuery.parse(req.query);
    res.json(await servicio.obtenerPermisos(id, empresa));
  }),
);

usersRoutes.put(
  '/:id/permisos',
  manejarAsync(async (req, res) => {
    const { id } = idSchema.parse(req.params);
    const { empresa, permisos } = permisosSchema.parse(req.body);
    res.json(await servicio.guardarPermisos(sesionDe(req).sub, id, empresa, permisos));
  }),
);

usersRoutes.put(
  '/:id/empresas',
  manejarAsync(async (req, res) => {
    const { id } = idSchema.parse(req.params);
    const { empresas } = empresasSchema.parse(req.body);
    res.json(await servicio.guardarEmpresas(id, [...new Set(empresas)]));
  }),
);
