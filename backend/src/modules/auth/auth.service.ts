// Lógica de sesión: login con empresa + (usuario o código de empleado), renovación con rotación
// del refresh token, cambio de empresa activa y cierre de sesión.
import bcrypt from 'bcryptjs';
import type { Prisma } from '@prisma/client';
import { prisma } from '../../config/prisma.js';
import { ErrorHttp, noAutorizado, prohibido } from '../../middlewares/errorHandler.js';
import type { LoginEntrada, SesionRespuestaDto, UsuarioSesionDto } from './auth.schemas.js';
import { limpiarFallos, registrarFallo, verificarIntentos } from './limiteIntentos.js';
import { firmarAcceso, generarRefresh, hashRefresh, MS_ACCESO, MS_REFRESH } from './tokens.js';

const MENSAJE_CREDENCIALES = 'Usuario o contraseña incorrectos.';

// Varias pestañas pueden renovar a la vez con la misma cookie. Dentro de esta ventana,
// reusar un token recién rotado no se trata como robo.
const GRACIA_ROTACION_MS = 20_000;

// Hash válido de una clave aleatoria: iguala el tiempo de respuesta cuando el usuario no existe.
const HASH_FICTICIO = bcrypt.hashSync('usuario-inexistente-intranet', 10);

export interface MetaCliente {
  ip: string;
  userAgent: string | null;
}

export interface ResultadoSesion {
  respuesta: SesionRespuestaDto;
  refreshToken: string;
  persistente: boolean;
}

const seleccionUsuario = {
  id: true,
  username: true,
  employeeCode: true,
  fullName: true,
  jobTitle: true,
  role: true,
  isActive: true,
  departmentId: true,
  companies: {
    where: { company: { isActive: true } },
    select: { company: { select: { id: true, code: true } } },
    orderBy: { company: { code: 'asc' } },
  },
} satisfies Prisma.UserSelect;

type UsuarioCargado = Prisma.UserGetPayload<{ select: typeof seleccionUsuario }>;

function empresaAutorizada(usuario: UsuarioCargado, codigo: string): { id: string; code: string } | null {
  return usuario.companies.find((c) => c.company.code === codigo)?.company ?? null;
}

function aDto(usuario: UsuarioCargado, empresaActiva: string): UsuarioSesionDto {
  return {
    id: usuario.id,
    nombreCompleto: usuario.fullName,
    usuario: usuario.username,
    codigoEmpleado: usuario.employeeCode,
    cargo: usuario.jobTitle,
    rol: usuario.role,
    departmentId: usuario.departmentId,
    empresaActiva,
    empresasAutorizadas: usuario.companies.map((c) => c.company.code),
  };
}

/** Crea el refresh token en la base y firma el access token. */
async function emitirSesion(
  usuario: UsuarioCargado,
  empresa: { id: string; code: string },
  persistente: boolean,
  meta: MetaCliente,
): Promise<ResultadoSesion & { refreshId: string }> {
  const refreshToken = generarRefresh();
  const fila = await prisma.refreshToken.create({
    data: {
      tokenHash: hashRefresh(refreshToken),
      persistent: persistente,
      userAgent: meta.userAgent?.slice(0, 255) ?? null,
      ip: meta.ip.slice(0, 64),
      expiresAt: new Date(Date.now() + MS_REFRESH),
      userId: usuario.id,
      companyId: empresa.id,
    },
    select: { id: true },
  });

  const accessToken = firmarAcceso({
    sub: usuario.id,
    rol: usuario.role,
    emp: empresa.code,
    cid: empresa.id,
    dep: usuario.departmentId,
  });

  return {
    refreshId: fila.id,
    refreshToken,
    persistente,
    respuesta: { accessToken, expiraEn: Math.floor(MS_ACCESO / 1000), usuario: aDto(usuario, empresa.code) },
  };
}

export async function iniciarSesion(entrada: LoginEntrada, meta: MetaCliente): Promise<ResultadoSesion> {
  verificarIntentos(meta.ip, entrada.usuario);

  // El usuario se guarda en minúsculas y el código de empleado en mayúsculas.
  const usuario = await prisma.user.findFirst({
    where: {
      OR: [{ username: entrada.usuario.toLowerCase() }, { employeeCode: entrada.usuario.toUpperCase() }],
    },
    select: { ...seleccionUsuario, passwordHash: true },
  });

  const claveOk = await bcrypt.compare(entrada.contrasena, usuario?.passwordHash ?? HASH_FICTICIO);
  if (!usuario || !claveOk || !usuario.isActive) {
    registrarFallo(meta.ip, entrada.usuario);
    throw noAutorizado(MENSAJE_CREDENCIALES);
  }
  limpiarFallos(meta.ip, entrada.usuario);

  const empresa = empresaAutorizada(usuario, entrada.empresa);
  if (!empresa) throw prohibido('Tu usuario no tiene acceso a la empresa seleccionada.');

  // Limpieza de sesiones vencidas del usuario.
  await prisma.refreshToken.deleteMany({ where: { userId: usuario.id, expiresAt: { lt: new Date() } } });

  return emitirSesion(usuario, empresa, entrada.recordar, meta);
}

/**
 * Valida el refresh token, lo rota y devuelve una sesión nueva. Si se reusa un token ya rotado
 * fuera de la ventana de gracia (posible robo), se cierran todas las sesiones del usuario.
 * `empresaNueva` permite cambiar la empresa activa en la misma operación.
 */
export async function renovarSesion(
  refreshToken: string,
  meta: MetaCliente,
  empresaNueva?: string,
): Promise<ResultadoSesion> {
  const ahora = new Date();
  const fila = await prisma.refreshToken.findUnique({
    where: { tokenHash: hashRefresh(refreshToken) },
    include: { company: { select: { code: true } } },
  });
  if (!fila || fila.expiresAt <= ahora) throw noAutorizado('Tu sesión expiró. Vuelve a ingresar.');

  if (fila.revokedAt) {
    const enGracia = fila.replacedById !== null && ahora.getTime() - fila.revokedAt.getTime() < GRACIA_ROTACION_MS;
    if (!enGracia) {
      await prisma.refreshToken.updateMany({
        where: { userId: fila.userId, revokedAt: null },
        data: { revokedAt: ahora },
      });
      throw noAutorizado('Tu sesión fue cerrada por seguridad. Vuelve a ingresar.');
    }
  } else {
    // Se "reclama" el token de forma atómica; si otra petición lo rotó primero, cae en gracia.
    await prisma.refreshToken.updateMany({ where: { id: fila.id, revokedAt: null }, data: { revokedAt: ahora } });
  }

  const usuario = await prisma.user.findUnique({ where: { id: fila.userId }, select: seleccionUsuario });
  const codigo = empresaNueva ?? fila.company.code;
  const empresa = usuario?.isActive ? empresaAutorizada(usuario, codigo) : null;
  if (!usuario || !empresa) throw noAutorizado('Tu acceso cambió. Vuelve a ingresar.');

  const sesion = await emitirSesion(usuario, empresa, fila.persistent, meta);
  if (!fila.replacedById) {
    await prisma.refreshToken.update({ where: { id: fila.id }, data: { replacedById: sesion.refreshId } });
  }
  return sesion;
}

/** Cambia la empresa activa: valida el acceso antes de rotar el refresh token. */
export async function cambiarEmpresa(
  refreshToken: string,
  userId: string,
  empresa: string,
  meta: MetaCliente,
): Promise<ResultadoSesion> {
  const acceso = await prisma.userCompany.findFirst({
    where: { userId, company: { code: empresa, isActive: true } },
    select: { companyId: true },
  });
  if (!acceso) throw prohibido('No tienes acceso a esa empresa.');

  const fila = await prisma.refreshToken.findUnique({
    where: { tokenHash: hashRefresh(refreshToken) },
    select: { userId: true },
  });
  if (fila?.userId !== userId) throw noAutorizado('Tu sesión expiró. Vuelve a ingresar.');

  return renovarSesion(refreshToken, meta, empresa);
}

export async function cerrarSesion(refreshToken: string): Promise<void> {
  await prisma.refreshToken.updateMany({
    where: { tokenHash: hashRefresh(refreshToken), revokedAt: null },
    data: { revokedAt: new Date() },
  });
}

export async function perfil(userId: string, empresaActiva: string): Promise<UsuarioSesionDto> {
  const usuario = await prisma.user.findUnique({ where: { id: userId }, select: seleccionUsuario });
  if (!usuario?.isActive || !empresaAutorizada(usuario, empresaActiva)) {
    throw new ErrorHttp(401, 'Tu acceso cambió. Vuelve a ingresar.', 'NO_AUTORIZADO');
  }
  return aDto(usuario, empresaActiva);
}
