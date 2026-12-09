// src/config/env.ts — Variables de entorno validadas con Zod
// La aplicación NO arranca si falta una variable obligatoria o si un valor es inválido.
// Toda variable nueva debe agregarse aquí y en .env.example (regla de CLAUDE.md).

import 'dotenv/config';
import { z } from 'zod';

const PLACEHOLDER_PATTERN = /cambiar|change_me|changeme|secret|ejemplo|example/i;

// Duraciones tipo "30s", "15m", "12h", "7d"
const DURACION = /^(\d+)(s|m|h|d)$/;
const MS_POR_UNIDAD = { s: 1_000, m: 60_000, h: 3_600_000, d: 86_400_000 } as const;
const duracion = (porDefecto: string) =>
  z.string().regex(DURACION, 'Use un número seguido de s, m, h o d (ej. 15m, 7d)').default(porDefecto);

/** Convierte una duración validada ("15m", "7d") a milisegundos. */
export function duracionAMs(valor: string): number {
  const m = DURACION.exec(valor);
  if (!m?.[1] || !m[2]) throw new Error(`Duración inválida: ${valor}`);
  return Number(m[1]) * MS_POR_UNIDAD[m[2] as keyof typeof MS_POR_UNIDAD];
}

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().min(1).max(65535).default(3000),

    // Base de datos
    // App -> PgBouncer (6432) en modo transaction: requiere ?pgbouncer=true
    DATABASE_URL: z
      .string()
      .url()
      .refine((v) => v.startsWith('postgresql://') || v.startsWith('postgres://'), {
        message: 'Debe ser una cadena de conexión de PostgreSQL',
      })
      .refine((v) => v.includes('pgbouncer=true'), {
        message: 'Debe incluir ?pgbouncer=true (conexión vía PgBouncer en modo transaction)',
      }),
    // Migraciones -> PostgreSQL directo (5432). Solo lo usa Prisma CLI.
    DIRECT_URL: z.string().url(),

    // Autenticación (sin valores por defecto: deben venir del entorno)
    JWT_SECRET: z.string().min(32, 'JWT_SECRET debe tener al menos 32 caracteres'),
    JWT_REFRESH_SECRET: z.string().min(32, 'JWT_REFRESH_SECRET debe tener al menos 32 caracteres'),
    JWT_ACCESS_EXPIRES_IN: duracion('15m'),
    JWT_REFRESH_EXPIRES_IN: duracion('7d'),

    // HTTP / CORS (en producción Nginx sirve frontend y API en el mismo dominio)
    CORS_ORIGIN: z.string().min(1).default('http://localhost:5173'),

    // Archivos adjuntos (nunca en la base de datos)
    UPLOAD_DIR: z.string().min(1).default('./uploads'),
    MAX_FILE_SIZE_MB: z.coerce.number().positive().max(100).default(20),

    // Logs
    LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace']).default('info'),
  })
  .superRefine((env, ctx) => {
    if (env.JWT_SECRET === env.JWT_REFRESH_SECRET) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['JWT_REFRESH_SECRET'],
        message: 'Debe ser distinto de JWT_SECRET',
      });
    }

    if (env.NODE_ENV === 'production') {
      for (const key of ['JWT_SECRET', 'JWT_REFRESH_SECRET'] as const) {
        if (PLACEHOLDER_PATTERN.test(env[key])) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: [key],
            message: 'Parece un valor de ejemplo; use un secreto real en producción',
          });
        }
      }
      if (env.CORS_ORIGIN.includes('localhost')) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['CORS_ORIGIN'],
          message: 'En producción no puede apuntar a localhost',
        });
      }
    }
  });

export type Env = z.infer<typeof envSchema>;

function loadEnv(): Env {
  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    // Se usa console.error porque el logger aún no existe en este punto del arranque.
    console.error('Configuración inválida. Revise el archivo .env:');
    for (const issue of parsed.error.issues) {
      console.error(`  - ${issue.path.join('.') || '(raíz)'}: ${issue.message}`);
    }
    process.exit(1);
  }
  return Object.freeze(parsed.data);
}

export const env: Env = loadEnv();
export const isProduction = env.NODE_ENV === 'production';
