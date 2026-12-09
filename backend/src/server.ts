// Punto de entrada: servidor HTTP + Socket.io y cierre limpio (PM2 envía SIGINT/SIGTERM).
import http from 'node:http';
import { app } from './app.js';
import { env } from './config/env.js';
import { prisma } from './config/prisma.js';
import { cerrarSockets, iniciarSockets } from './sockets/index.js';

const servidor = http.createServer(app);
iniciarSockets(servidor);

servidor.listen(env.PORT, () => {
  console.log(`Servidor Intranet en el puerto ${env.PORT} [${env.NODE_ENV}]`);
});

let cerrando = false;
async function apagar(senal: string): Promise<void> {
  if (cerrando) return;
  cerrando = true;
  console.log(`${senal} recibido: cerrando sockets, HTTP y Prisma...`);
  await cerrarSockets();
  servidor.close();
  await prisma.$disconnect();
  process.exit(0);
}

process.on('SIGINT', () => void apagar('SIGINT'));
process.on('SIGTERM', () => void apagar('SIGTERM'));
