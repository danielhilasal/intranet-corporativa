// Validación de entradas y forma de las respuestas de /api/auth.
// Las respuestas deben coincidir con UsuarioSesion / SesionRespuesta de frontend/src/types/index.ts.
import type { RoleName } from '@prisma/client';
import { z } from 'zod';

export const codigoEmpresaSchema = z
  .string({ required_error: 'Selecciona la empresa.' })
  .trim()
  .toUpperCase()
  .regex(/^[A-Z0-9]{2,10}$/, 'Empresa inválida.');

export const loginSchema = z.object({
  empresa: codigoEmpresaSchema,
  usuario: z
    .string({ required_error: 'Ingresa tu usuario o código de empleado.' })
    .trim()
    .min(1, 'Ingresa tu usuario o código de empleado.')
    .max(60),
  contrasena: z.string({ required_error: 'Ingresa tu contraseña.' }).min(1, 'Ingresa tu contraseña.').max(200),
  recordar: z.boolean().default(false),
});

export const cambiarEmpresaSchema = z.object({ empresa: codigoEmpresaSchema });

export type LoginEntrada = z.infer<typeof loginSchema>;

export interface UsuarioSesionDto {
  id: string;
  nombreCompleto: string;
  usuario: string;
  codigoEmpleado: string | null;
  cargo: string | null;
  rol: RoleName;
  departmentId: string | null;
  empresaActiva: string;
  empresasAutorizadas: string[];
}

export interface SesionRespuestaDto {
  accessToken: string;
  /** Segundos hasta que vence el access token. */
  expiraEn: number;
  usuario: UsuarioSesionDto;
}
