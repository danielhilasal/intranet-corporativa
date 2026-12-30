// Administración de acceso de colaboradores: empresas autorizadas y permisos por módulo.
import bcrypt from 'bcryptjs';
import type { PermissionLevel, RoleName } from '@prisma/client';
import { prisma } from '../../config/prisma.js';
import { ErrorHttp, noEncontrado, solicitudInvalida } from '../../middlewares/errorHandler.js';
import { areaDto, nivelDesdeDto, nivelDto, type ModuloPortalDto, type NivelDto } from '../portal/portal.mapeo.js';
import { emitirAUsuario } from '../../sockets/index.js';

export const EVENTO_PERMISOS = 'permisos:actualizados';

export interface ColaboradorDto {
  id: string;
  nombre: string;
  codigo: string;
  cargo: string;
  empresas: Record<string, boolean>;
  modulosActivos: number;
  modulosTotales: number;
}

export interface PermisosColaboradorDto {
  colaboradorId: string;
  empresa: string;
  tieneAccesoEmpresa: boolean;
  modulos: ModuloPortalDto[];
}

async function empresaPorCodigo(codigo: string): Promise<{ id: string; code: string }> {
  const empresa = await prisma.company.findUnique({ where: { code: codigo }, select: { id: true, code: true } });
  if (!empresa) throw noEncontrado(`La empresa ${codigo} no existe.`);
  return empresa;
}

async function asegurarUsuario(userId: string): Promise<void> {
  const existe = await prisma.user.findUnique({ where: { id: userId }, select: { id: true } });
  if (!existe) throw noEncontrado('El colaborador no existe.');
}

export async function listarEmpresas() {
  const empresas = await prisma.company.findMany({ where: { isActive: true }, orderBy: { code: 'asc' } });
  return empresas.map((e) => ({
    codigo: e.code,
    nombre: e.name,
    nombreCorto: e.shortName,
    descripcion: e.description ?? '',
  }));
}

export async function listarColaboradores(codigoEmpresa: string, buscar?: string): Promise<ColaboradorDto[]> {
  const empresa = await empresaPorCodigo(codigoEmpresa);
  const [empresas, totalModulos, usuarios] = await Promise.all([
    prisma.company.findMany({ where: { isActive: true }, select: { code: true } }),
    prisma.portalModule.count({ where: { isActive: true } }),
    prisma.user.findMany({
      where: {
        isActive: true,
        ...(buscar
          ? {
              OR: [
                { fullName: { contains: buscar, mode: 'insensitive' } },
                { username: { contains: buscar, mode: 'insensitive' } },
                { employeeCode: { contains: buscar, mode: 'insensitive' } },
              ],
            }
          : {}),
      },
      select: {
        id: true,
        fullName: true,
        username: true,
        employeeCode: true,
        jobTitle: true,
        companies: { select: { company: { select: { code: true } } } },
        _count: { select: { modulePermissions: { where: { companyId: empresa.id, module: { isActive: true } } } } },
      },
      orderBy: { fullName: 'asc' },
      take: 300,
    }),
  ]);

  return usuarios.map((u) => {
    const autorizadas = new Set(u.companies.map((c) => c.company.code));
    return {
      id: u.id,
      nombre: u.fullName,
      codigo: u.employeeCode ?? u.username,
      cargo: u.jobTitle ?? '',
      empresas: Object.fromEntries(empresas.map((e) => [e.code, autorizadas.has(e.code)])),
      modulosActivos: u._count.modulePermissions,
      modulosTotales: totalModulos,
    };
  });
}

export async function obtenerPermisos(userId: string, codigoEmpresa: string): Promise<PermisosColaboradorDto> {
  await asegurarUsuario(userId);
  const empresa = await empresaPorCodigo(codigoEmpresa);
  const [acceso, modulos] = await Promise.all([
    prisma.userCompany.findUnique({ where: { userId_companyId: { userId, companyId: empresa.id } } }),
    prisma.portalModule.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
      include: { permissions: { where: { userId, companyId: empresa.id }, select: { level: true } } },
    }),
  ]);

  return {
    colaboradorId: userId,
    empresa: empresa.code,
    tieneAccesoEmpresa: acceso !== null,
    modulos: modulos.map((m) => ({
      id: m.code,
      nombre: m.name,
      descripcion: m.description ?? '',
      icono: m.icon,
      area: areaDto(m.area),
      nivel: nivelDto(m.permissions[0]?.level),
      ...(m.route ? { ruta: m.route } : {}),
    })),
  };
}

/** Cambia solo los módulos indicados; "ninguno" quita el permiso. */
export async function guardarPermisos(
  adminId: string,
  userId: string,
  codigoEmpresa: string,
  cambios: { modulo: string; nivel: NivelDto }[],
): Promise<PermisosColaboradorDto> {
  await asegurarUsuario(userId);
  const empresa = await empresaPorCodigo(codigoEmpresa);

  const acceso = await prisma.userCompany.findUnique({ where: { userId_companyId: { userId, companyId: empresa.id } } });
  if (!acceso && cambios.some((c) => c.nivel !== 'ninguno')) {
    throw solicitudInvalida(`Primero habilita la empresa ${empresa.code} para este colaborador.`);
  }

  const codigos = [...new Set(cambios.map((c) => c.modulo))];
  const modulos = await prisma.portalModule.findMany({ where: { code: { in: codigos } }, select: { id: true, code: true } });
  const idPorCodigo = new Map(modulos.map((m) => [m.code, m.id]));
  const faltantes = codigos.filter((c) => !idPorCodigo.has(c));
  if (faltantes.length) throw solicitudInvalida(`Módulos inexistentes: ${faltantes.join(', ')}.`);

  await prisma.$transaction(
    cambios.map(({ modulo, nivel }) => {
      const moduleId = idPorCodigo.get(modulo) as string;
      const clave = { userId_moduleId_companyId: { userId, moduleId, companyId: empresa.id } };
      const level: PermissionLevel | null = nivelDesdeDto(nivel);
      return level
        ? prisma.modulePermission.upsert({
            where: clave,
            update: { level, grantedById: adminId },
            create: { userId, moduleId, companyId: empresa.id, level, grantedById: adminId },
          })
        : prisma.modulePermission.deleteMany({ where: { userId, moduleId, companyId: empresa.id } });
    }),
  );

  emitirAUsuario(userId, EVENTO_PERMISOS, { empresa: empresa.code });
  return obtenerPermisos(userId, empresa.code);
}

/**
 * Define a qué empresas puede entrar el colaborador. Al quitar una empresa se borran sus permisos
 * en esa empresa y se cierran sus sesiones abiertas en ella.
 */
export async function guardarEmpresas(userId: string, codigos: string[]): Promise<Record<string, boolean>> {
  await asegurarUsuario(userId);
  const empresas = await prisma.company.findMany({ where: { isActive: true }, select: { id: true, code: true } });
  const desconocidas = codigos.filter((c) => !empresas.some((e) => e.code === c));
  if (desconocidas.length) throw solicitudInvalida(`Empresas inexistentes: ${desconocidas.join(', ')}.`);

  const habilitar = empresas.filter((e) => codigos.includes(e.code));
  const quitar = empresas.filter((e) => !codigos.includes(e.code)).map((e) => e.id);

  await prisma.$transaction([
    prisma.userCompany.createMany({
      data: habilitar.map((e) => ({ userId, companyId: e.id })),
      skipDuplicates: true,
    }),
    prisma.userCompany.deleteMany({ where: { userId, companyId: { in: quitar } } }),
    prisma.modulePermission.deleteMany({ where: { userId, companyId: { in: quitar } } }),
    prisma.refreshToken.updateMany({
      where: { userId, companyId: { in: quitar }, revokedAt: null },
      data: { revokedAt: new Date() },
    }),
  ]);

  emitirAUsuario(userId, EVENTO_PERMISOS, { empresas: codigos });
  return Object.fromEntries(empresas.map((e) => [e.code, codigos.includes(e.code)]));
}

export async function listarDepartamentos() {
  const departamentos = await prisma.department.findMany({
    where: { isActive: true },
    select: { id: true, code: true, name: true },
    orderBy: { name: 'asc' },
  });
  return departamentos.map((d) => ({ id: d.id, codigo: d.code, nombre: d.name }));
}

export interface NuevoUsuario {
  nombreCompleto: string;
  usuario: string;
  codigoEmpleado: string | null;
  cargo: string | null;
  correo: string | null;
  rol: RoleName;
  departmentId: string | null;
  contrasena: string;
  empresas: string[];
}

/**
 * Crea un colaborador con sus empresas autorizadas. No recibe módulos: por defecto no ve ninguno
 * hasta que se le asignen permisos.
 */
export async function crearUsuario(datos: NuevoUsuario): Promise<ColaboradorDto> {
  // Mensajes claros por campo (el índice único igual protege ante altas simultáneas).
  const repetido = await prisma.user.findFirst({
    where: {
      OR: [
        { username: datos.usuario },
        ...(datos.codigoEmpleado ? [{ employeeCode: datos.codigoEmpleado }] : []),
        ...(datos.correo ? [{ email: datos.correo }] : []),
      ],
    },
    select: { username: true, employeeCode: true, email: true },
  });
  if (repetido) {
    const campo =
      repetido.username === datos.usuario
        ? `el usuario «${datos.usuario}»`
        : repetido.employeeCode === datos.codigoEmpleado
          ? `el código de empleado «${datos.codigoEmpleado}»`
          : `el correo «${datos.correo}»`;
    throw new ErrorHttp(409, `Ya existe un colaborador con ${campo}.`, 'DUPLICADO');
  }

  if (datos.departmentId) {
    const depto = await prisma.department.findFirst({ where: { id: datos.departmentId, isActive: true }, select: { id: true } });
    if (!depto) throw solicitudInvalida('El departamento seleccionado no existe.');
  }

  const empresas = await prisma.company.findMany({
    where: { code: { in: datos.empresas }, isActive: true },
    select: { id: true, code: true },
  });
  const desconocidas = datos.empresas.filter((c) => !empresas.some((e) => e.code === c));
  if (desconocidas.length) throw solicitudInvalida(`Empresas inexistentes: ${desconocidas.join(', ')}.`);

  const passwordHash = await bcrypt.hash(datos.contrasena, 12);
  const usuario = await prisma.user.create({
    data: {
      username: datos.usuario,
      employeeCode: datos.codigoEmpleado,
      email: datos.correo,
      fullName: datos.nombreCompleto,
      jobTitle: datos.cargo,
      role: datos.rol,
      departmentId: datos.departmentId,
      passwordHash,
      companies: { create: empresas.map((e) => ({ companyId: e.id })) },
    },
    select: { id: true },
  });

  const [todas, totalModulos] = await Promise.all([
    prisma.company.findMany({ where: { isActive: true }, select: { code: true } }),
    prisma.portalModule.count({ where: { isActive: true } }),
  ]);
  return {
    id: usuario.id,
    nombre: datos.nombreCompleto,
    codigo: datos.codigoEmpleado ?? datos.usuario,
    cargo: datos.cargo ?? '',
    empresas: Object.fromEntries(todas.map((e) => [e.code, datos.empresas.includes(e.code)])),
    modulosActivos: 0,
    modulosTotales: totalModulos,
  };
}
