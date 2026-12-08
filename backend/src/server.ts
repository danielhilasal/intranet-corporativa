import http from 'node:http';
import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { Server as SocketIOServer } from 'socket.io';
import jwt from 'jsonwebtoken';
import { PrismaClient } from '@prisma/client';
// env.ts carga .env y valida todo con Zod; si falta JWT_SECRET la app no arranca.
import { env } from './config/env.js';

// Instancia unica de Prisma conectada a PgBouncer (puerto 6432 con ?pgbouncer=true)
export const prisma = new PrismaClient({
  log: env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
});

const app = express();
const httpServer = http.createServer(app);

const CORS_ORIGIN = env.CORS_ORIGIN;
const JWT_SECRET = env.JWT_SECRET;
const PORT = env.PORT;

// Configuracion de Socket.io para notificaciones y chat interno en vivo
export const io = new SocketIOServer(httpServer, {
  cors: {
    origin: CORS_ORIGIN,
    methods: ['GET', 'POST'],
    credentials: true,
  },
  pingTimeout: 60000,
  pingInterval: 25000,
});

// Middleware de autenticacion JWT en handshake de WebSockets
io.use((socket, next) => {
  const token = socket.handshake.auth?.token as string | undefined;
  if (!token) {
    return next(new Error('No autorizado: Token faltante'));
  }
  try {
    const decoded = jwt.verify(token, JWT_SECRET) as {
      userId: string;
      departmentId?: string;
      role?: string;
    };
    socket.data.user = decoded;
    next();
  } catch {
    next(new Error('No autorizado: Token invalido o expirado'));
  }
});

// Gestion de salas privadas por usuario y departamento (segun CLAUDE.md)
io.on('connection', (socket) => {
  const user = socket.data.user as { userId: string; departmentId?: string };

  socket.join(`user:${user.userId}`);
  if (user.departmentId) {
    socket.join(`dept:${user.departmentId}`);
  }

  socket.on('disconnect', () => {
    // Limpieza automatica de salas manejada por Socket.io
  });
});

// Middlewares globales HTTP
app.use(helmet());
app.use(cors({ origin: CORS_ORIGIN, credentials: true }));
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true }));

// Endpoint de salud para monitoreo y verificacion de conexion a PostgreSQL/PgBouncer
app.get('/api/health', async (_req: Request, res: Response) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.status(200).json({
      status: 'ok',
      database: 'connected',
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    res.status(503).json({
      status: 'error',
      database: 'disconnected',
      message: error instanceof Error ? error.message : 'Error de conexion',
    });
  }
});

// Registro de rutas modulares (descomentar conforme se implementen)
// import authRoutes from './modules/auth/auth.routes.js';
// import formsRoutes from './modules/forms/forms.routes.js';
// import approvalsRoutes from './modules/approvals/approvals.routes.js';
// app.use('/api/auth', authRoutes);
// app.use('/api/forms', formsRoutes);
// app.use('/api/approvals', approvalsRoutes);

// Manejador global de errores
app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  console.error('[Error API]:', err);
  res.status(500).json({
    error: 'Error interno del servidor',
    message: env.NODE_ENV === 'development' ? err.message : undefined,
  });
});

// Inicio del servidor y cierre limpio (Graceful Shutdown)
httpServer.listen(PORT, () => {
  console.log(`Servidor Intranet ejecutandose en puerto ${PORT} [${env.NODE_ENV}]`);
});

const shutdown = async () => {
  console.log('Cerrando conexiones de servidor y Prisma...');
  io.close();
  httpServer.close();
  await prisma.$disconnect();
  process.exit(0);
};

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
