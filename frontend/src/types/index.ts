/**
 * Interfaces compartidas del frontend.
 * Sincronizadas con el backend:
 * - RolUsuario ↔ enum RoleName (backend/prisma/schema.prisma).
 * - UsuarioSesion / SesionRespuesta ↔ backend/src/modules/auth/auth.schemas.ts.
 * - DepartamentoPortal ↔ ModuloPortalDto (backend/src/modules/portal/portal.mapeo.ts).
 * - ColaboradorPermisos / PermisosColaborador ↔ backend/src/modules/users/users.service.ts.
 * El detalle de módulos (DetalleEntidad) aún es solo del diseño de Stitch.
 */

export type RolUsuario = 'ADMIN' | 'APPROVER' | 'EMPLOYEE';

export type CodigoEmpresa = 'TSA' | 'EXP';

export interface Empresa {
  codigo: CodigoEmpresa;
  nombre: string;
  nombreCorto: string;
  descripcion: string;
}

export interface UsuarioSesion {
  id: string;
  nombreCompleto: string;
  usuario: string;
  codigoEmpleado: string | null;
  cargo: string | null;
  rol: RolUsuario;
  departmentId: string | null;
  empresaActiva: CodigoEmpresa;
  empresasAutorizadas: CodigoEmpresa[];
}

export interface LoginSolicitud {
  empresa: CodigoEmpresa;
  usuario: string;
  contrasena: string;
  recordar: boolean;
}

/** Respuesta esperada de POST /api/auth/login y POST /api/auth/refresh (refresh en cookie HttpOnly). */
export interface SesionRespuesta {
  accessToken: string;
  /** Segundos hasta que vence el access token. */
  expiraEn: number;
  usuario: UsuarioSesion;
}

/** Nivel de acceso a un departamento o módulo. */
export type NivelPermiso = 'total' | 'lectura' | 'ninguno';

export type AreaOperativa = 'produccion' | 'comercial' | 'admin';

export interface DepartamentoPortal {
  id: string;
  nombre: string;
  descripcion: string;
  icono: string;
  area: AreaOperativa;
  nivel: NivelPermiso;
  /** Ruta interna del módulo; si no existe, el módulo aún no está construido. */
  ruta?: string;
}

/** GET /api/users/:id/permisos?empresa=XXX — catálogo completo con el nivel del colaborador. */
export interface PermisosColaborador {
  colaboradorId: string;
  empresa: CodigoEmpresa;
  tieneAccesoEmpresa: boolean;
  modulos: DepartamentoPortal[];
}

export interface DepartamentoOpcion {
  id: string;
  codigo: string;
  nombre: string;
}

/** POST /api/users — alta de colaborador (se crea sin módulos). */
export interface NuevoUsuarioSolicitud {
  nombreCompleto: string;
  usuario: string;
  codigoEmpleado: string | null;
  cargo: string | null;
  correo: string | null;
  rol: RolUsuario;
  departmentId: string | null;
  contrasena: string;
  empresas: CodigoEmpresa[];
}

export interface ColaboradorPermisos {
  id: string;
  nombre: string;
  codigo: string;
  cargo: string;
  empresas: Record<CodigoEmpresa, boolean>;
  modulosActivos: number;
  modulosTotales: number;
}

/* ---------- Detalle de módulo (Control de Calidad, Tintorería) ---------- */

export type Tono = 'exito' | 'advertencia' | 'error' | 'info';

export interface OpcionModulo {
  id: string;
  etiqueta: string;
  icono: string;
}

export interface ParDato {
  etiqueta: string;
  valor: string;
  mono?: boolean;
  /** Si se indica, el valor se muestra como insignia de ese tono. */
  insignia?: Tono;
}

export interface DetalleEntidad {
  icono: string;
  categoria: string;
  titulo: string;
  codigo: string;
  metadatos: ParDato[];
  estado: { texto: string; tono: Tono };
  indicadores: ParDato[];
  pestanas: string[];
  estadoActual: { texto: string; tono: Tono; detalle: string; metricas: ParDato[] };
  informacion: { titulo: string; filas: ParDato[] };
  alerta: { etiqueta: string; titulo: string; ocurrencias: string; recomendacion: string };
  eventos: { fecha: string; texto: string; tono: Tono }[];
  historial: { titulo: string; filas: { encabezado: string; detalle: string }[] };
  orden: {
    titulo: string;
    estado: string;
    codigo: string;
    fecha: string;
    descripcion: string;
    lista: { texto: string; hecho: boolean }[];
  };
  insumos: { titulo: string; filas: { nombre: string; disponible: string | null }[] };
  nota: string;
}
