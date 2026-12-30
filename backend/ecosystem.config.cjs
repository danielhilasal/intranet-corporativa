// ecosystem.config.cjs — Proceso PM2 del backend en VM-App.
// Una sola instancia (modo fork): el freno de fuerza bruta del login vive en memoria.
// Si algún día se usa modo cluster, mover ese freno a PostgreSQL antes.
module.exports = {
  apps: [
    {
      name: 'intranet-api',
      script: 'dist/server.js',
      cwd: __dirname, // dotenv lee el .env de esta carpeta
      exec_mode: 'fork',
      instances: 1,
      max_memory_restart: '600M',
      kill_timeout: 10000, // da tiempo al cierre ordenado (sockets y Prisma)
      time: true,
      env: { NODE_ENV: 'production' },
    },
  ],
};
