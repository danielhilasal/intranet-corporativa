// Cliente Prisma único para toda la app, conectado a PgBouncer (DATABASE_URL con ?pgbouncer=true).
// En desarrollo se reutiliza entre recargas de `tsx watch` para no agotar conexiones.
import { PrismaClient } from '@prisma/client';
import { env } from './env.js';

const globalParaPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma: PrismaClient =
  globalParaPrisma.prisma ??
  new PrismaClient({
    log: env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
  });

if (env.NODE_ENV !== 'production') globalParaPrisma.prisma = prisma;
