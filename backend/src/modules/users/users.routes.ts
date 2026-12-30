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

// Texto opcional: "" o solo espacios se guarda como null.
const textoOpcional = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Máximo ${max} caracteres.`)
    .nullish()
    .transform((v) => (v ? v : null));

const nuevoUsuarioSchema = z.object({
  nombreCompleto: z.string().trim().min(3, 'Ingresa el nombre completo.').max(150),
  usuario: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9._-]{3,60}$/, 'Usuario: 3 a 60 caracteres, solo letras sin tilde, números, punto, guion o guion bajo.'),
  codigoEmpleado: textoOpcional(20)
    .transform((v) => v?.toUpperCase() ?? null)
    .refine((v) => v === null || /^[A-Z0-9-]{2,20}$/.test(v), 'Código de empleado: letras, números y guion (ej. EMP-1042).'),
  cargo: textoOpcional(100),
  correo: textoOpcional(150)
    .transform((v) => v?.toLowerCase() ?? null)
    .refine((v) => v === null || z.string().email().safeParse(v).success, 'Correo inválido.'),
  rol: z.nativeEnum(RoleName).default(RoleName.EMPLOYEE),
  departmentId: z.string().uuid('Departamento inválido.').nullish().transform((v) => v ?? null),
  contrasena: z
    .string()
    .min(10, 'La contraseña debe tener al menos 10 caracteres.')
    .max(200)
    .refine((v) => /[A-Za-z]/.test(v) && /\d/.test(v), 'La contraseña debe combinar letras y números.'),
  empresas: z.array(codigoEmpresaSchema).min(1, 'Selecciona al menos una empresa.').max(20),
});

export const usersRoutes = Router();

usersRoutes.use(requiereSesion, requiereRol(RoleName.ADMIN));

usersRoutes.get(
  '/departamentos',
  manejarAsync(async (_req, res) => {
    res.json(await servicio.listarDepartamentos());
  }),
);

usersRoutes.post(
  '/',
  manejarAsync(async (req, res) => {
    const datos = nuevoUsuarioSchema.parse(req.body);
    const creado = await servicio.crearUsuario({ ...datos, empresas: [...new Set(datos.empresas)] });
    res.status(201).json(creado);
  }),
);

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
