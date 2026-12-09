// Aplicación Express (sin listen): middlewares globales y registro de rutas por módulo.
import cors from 'cors';
import express, { type Request, type Response } from 'express';
import helmet from 'helmet';
import { env } from './config/env.js';
import { prisma } from './config/prisma.js';
import { errorHandler, rutaNoEncontrada } from './middlewares/errorHandler.js';
import { authRoutes } from './modules/auth/auth.routes.js';
import { portalRoutes } from './modules/portal/portal.routes.js';
import { usersRoutes } from './modules/users/users.routes.js';

export const app = express();

// Nginx (en la misma VM) es el único proxy de confianza: así req.ip es la IP real del cliente.
app.set('trust proxy', 'loopback');
app.disable('x-powered-by');

app.use(helmet());
app.use(cors({ origin: env.CORS_ORIGIN, credentials: true }));
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true }));

// Salud: verifica la conexión a PostgreSQL a través de PgBouncer.
app.get('/api/health', async (_req: Request, res: Response) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.status(200).json({ status: 'ok', database: 'connected', timestamp: new Date().toISOString() });
  } catch {
    res.status(503).json({ status: 'error', database: 'disconnected' });
  }
});

app.use('/api/auth', authRoutes);
app.use('/api/portal', portalRoutes);
app.use('/api/users', usersRoutes);
// Próximas etapas: /api/departments, /api/forms, /api/approvals, /api/notifications

app.use('/api', rutaNoEncontrada);
app.use(errorHandler);
