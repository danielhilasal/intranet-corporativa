// Socket.io sobre el mismo servidor HTTP. El handshake exige el access token (auth.token).
// Salas (CLAUDE.md §2): user:{userId}, dept:{departmentId}, global; además emp:{código de empresa}.
import type http from 'node:http';
import { Server as SocketIOServer } from 'socket.io';
import { env } from '../config/env.js';
import { verificarAcceso, type SesionAcceso } from '../modules/auth/tokens.js';

let io: SocketIOServer | null = null;

export function iniciarSockets(servidor: http.Server): SocketIOServer {
  io = new SocketIOServer(servidor, {
    cors: { origin: env.CORS_ORIGIN, methods: ['GET', 'POST'], credentials: true },
    pingTimeout: 60_000,
    pingInterval: 25_000,
  });

  io.use((socket, next) => {
    const token: unknown = socket.handshake.auth?.token;
    if (typeof token !== 'string' || !token) {
      next(new Error('No autorizado: token faltante'));
      return;
    }
    try {
      socket.data.sesion = verificarAcceso(token);
      next();
    } catch {
      next(new Error('No autorizado: token inválido o expirado'));
    }
  });

  io.on('connection', (socket) => {
    const sesion = socket.data.sesion as SesionAcceso;
    void socket.join(`user:${sesion.sub}`);
    void socket.join(`emp:${sesion.emp}`);
    void socket.join('global');
    if (sesion.dep) void socket.join(`dept:${sesion.dep}`);
  });

  return io;
}

/** Emite a todas las conexiones de un usuario. Llamar solo después de confirmar la transacción. */
export function emitirAUsuario(userId: string, evento: string, datos: unknown): void {
  io?.to(`user:${userId}`).emit(evento, datos);
}

export function cerrarSockets(): Promise<void> {
  return new Promise((resolve) => {
    if (!io) {
      resolve();
      return;
    }
    void io.close(() => resolve());
  });
}
