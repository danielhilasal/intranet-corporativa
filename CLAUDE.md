# CLAUDE.md — Reglas de Desarrollo y Arquitectura (Intranet Corporativa)

Este documento define las convenciones técnicas, estructura de código y restricciones obligatorias para los agentes de programación que trabajen en esta intranet (120 usuarios concurrentes en red local y VPN).

## 0. Contexto, estado y forma de trabajo
* Responder siempre en **español**. Código, comentarios y mensajes de la interfaz también en español.
* Estado actual, decisiones tomadas y pendientes: @docs/estado-proyecto.md
* Consultar según la tarea (no se cargan solos): `docs/arquitectura-intranet.md`, `docs/guia-agentes.md` (etapas y prompts), `docs/ambiente-local-docker.md` (ambiente local).
* El equipo de desarrollo usa **Windows** (PowerShell, Docker Desktop, Node 20). Al dar comandos para la PC, darlos para PowerShell.
* Al terminar una tarea relevante, actualizar las secciones "Hecho" y "Pendiente" de `docs/estado-proyecto.md`.
* Antes de dar por terminado un cambio en el backend: ejecutar `npm run lint` (tsc) en `backend/`. Si cambia `schema.prisma`: `npx prisma validate` y una migración con nombre descriptivo.

---

## 1. Arquitectura General y Despliegue

* **Topología:** Dos máquinas virtuales Ubuntu Server 26.04 LTS en Microsoft Hyper-V comunicadas mediante un Virtual Switch Privado (`10.10.10.0/24`).
  * `VM-DB` (`vmdb`, LAN `192.10.10.145`, privada `10.10.10.2`): PostgreSQL 17 + PgBouncer (puerto `6432`). Solo escucha en `localhost` y `10.10.10.2`; ufw permite 5432/6432 únicamente desde VM-App.
  * `VM-App` (`appsrv`, LAN `192.10.10.181`, privada `10.10.10.1`): Nginx (Proxy inverso HTTPS en puerto `443` + servidor de archivos estáticos SPA) + Node.js 22 con PM2 (API REST + Socket.io en `127.0.0.1:3000`). URL: `https://192.10.10.181` (`hilasal.internal`).
  * Despliegue: `infra/hyperv/desplegar-app.sh` (ver `docs/estado-proyecto.md`).
* **Entorno Local:** Docker Compose levanta PostgreSQL (`5432`), PgBouncer (`6432`) y Nginx (`80/443`, misma configuración de producción) replicando la infraestructura. Node.js corre en la PC (`npm run dev`).

---

## 2. Reglas del Backend (Node.js + TypeScript)

### Stack y Herramientas
* **Runtime:** Node.js 20+ (producción: 22) con TypeScript en modo estricto (`"strict": true`, prohibido el uso de `any`).
* **Framework HTTP:** Express.js.
* **Tiempo Real:** Socket.io (integrado sobre el mismo servidor HTTP de Express).
* **ORM:** Prisma ORM conectado a PgBouncer (`DATABASE_URL` con `?pgbouncer=true`) y conexión directa (`DIRECT_URL`) exclusivamente para migraciones.
* **Validación:** Zod para validar todos los cuerpos (`body`), parámetros (`params`) y consultas (`query`) antes de tocar la base de datos.

### Estructura Modular Obligatoria (`backend/src/`)
```text
backend/src/
├── config/          # Variables de entorno validadas (env.ts) y cliente Prisma singleton (prisma.ts)
├── middlewares/     # Autenticación JWT, control de roles (RBAC), manejo global de errores y Multer
├── modules/         # Módulos por dominio de negocio
│   ├── auth/        # Login, renovación de token y perfil
│   ├── users/       # Gestión de usuarios, roles y jerarquía (managerId)
│   ├── departments/ # Departamentos de la empresa
│   ├── forms/       # Plantillas de formularios dinámicos (JSON Schema)
│   ├── approvals/   # Solicitudes, flujo multi-paso y bitácora de auditoría
│   └── notifications/ # Persistencia y emisión de notificaciones en vivo
├── sockets/         # Configuración de Socket.io, autenticación en handshake y gestión de salas
└── server.ts        # Punto de entrada HTTP + WebSockets
```

### Reglas Críticas de Base de Datos y Concurrencia
1. **PgBouncer en modo Transaction:** No utilizar *advisory locks* de sesión ni sentencias `PREPARE` manuales. Mantener el parámetro `?pgbouncer=true` en `DATABASE_URL`.
2. **Transacciones Atómicas:** Todo cambio de estado en un flujo de aprobación (`FormSubmission` / `ApprovalStep`) **debe** ejecutarse dentro de `prisma.$transaction()` junto con la creación del registro en `ApprovalLog` y la creación de la `Notification`.
3. **Almacenamiento de Archivos:** Nunca guardar archivos binarios (`BYTEA`) en PostgreSQL. Guardar los archivos en disco local (ruta en `UPLOAD_DIR`: `/var/data/intranet-uploads` en producción, `./uploads` en local) mediante `multer` y almacenar únicamente la ruta relativa y metadatos en la tabla `Attachment`.
4. **Salas de Socket.io:** Al autenticar un socket mediante JWT en el *handshake*, unirlo automáticamente a:
   * `user:{userId}` (notificaciones directas).
   * `dept:{departmentId}` (avisos departamentales).
   * `global` (comunicados generales y pantallas Smart TV).

---

## 3. Reglas del Frontend (SPA Multi-Dispositivo)

La interfaz debe operar de forma fluida desde **PC, Laptop, Tablet, Smartphone y Smart TV**, tanto en red LAN como a través de túneles VPN con latencia variable.

### Stack Recomendado
* **Framework:** React + TypeScript + Vite.
* **Estilos:** Tailwind CSS.
* **Cliente Tiempo Real:** `socket.io-client`.

### Estructura Modular Obligatoria (`frontend/src/`)
```text
frontend/src/
├── api/             # Cliente HTTP (fetch/axios) con interceptores JWT y manejo de errores
├── components/      # Componentes UI reutilizables y accesibles (botones, modales, inputs táctiles)
├── context/         # AuthContext y SocketContext (reconexión automática)
├── layouts/         # AppLayout (navegación responsiva) y KioskLayout (modo Smart TV)
├── pages/           # Vistas principales (Dashboard, Formularios, Aprobaciones, ComunicadoTV)
└── types/           # Interfaces compartidas sincronizadas con los DTOs del backend
```

### Reglas Críticas de Compatibilidad y Diseño
1. **Compilación ES2020 para Smart TVs:**
   * Los navegadores integrados en Smart TVs (Tizen, webOS, Android TV antiguos) suelen basarse en versiones antiguas de Chromium/WebKit y poseen poca memoria RAM.
   * Configurar `tsconfig.json` con `"target": "ES2020"` y `vite.config.ts` con `build: { target: 'es2020' }`.
   * Prohibido usar APIs experimentales del navegador sin *fallback* ni animaciones CSS/Canvas pesadas que saturen la GPU del televisor.
2. **Diseño Mobile-First y Táctil:**
   * Toda vista debe diseñarse primero para pantallas verticales de `360px` (smartphones) y escalar mediante *breakpoints* de Tailwind (`sm:`, `md:`, `lg:`, `xl:`, `2xl:`) hasta monitores de escritorio y pantallas 4K.
   * Los elementos interactivos (botones, filas aprobables, campos de formulario) deben tener un área táctil mínima de `44x44px` para uso cómodo en smartphones y tablets.
   * Las tablas extensas de solicitudes deben transformarse en tarjetas apiladas (*cards*) en pantallas menores a `768px`.
3. **Modo Kiosco / Pantalla para Smart TV (`/tv`):**
   * Incluir una vista dedicada de solo lectura con tipografía de alto contraste (`text-xl` a `text-4xl`), sin barras laterales ni menús pequeños, diseñada para mostrar comunicados y métricas en vivo en televisores de oficina.
   * Debe soportar navegación básica por teclado/control remoto (`Tab`, `Enter`, flechas direccionales) con indicadores visuales claros de foco (`focus-visible:ring-4`).
4. **Resiliencia en Redes VPN y Móviles:**
   * Configurar `socket.io-client` con reconexión automática agresiva (`reconnection: true`, `reconnectionAttempts: Infinity`, `reconnectionDelay: 1000`, `reconnectionDelayMax: 10000`) y transports `['websocket', 'polling']` para sobrevivir a cambios entre Wi-Fi y datos móviles o microcortes de VPN.
   * Todas las peticiones deben usar rutas relativas (`/api/...` y `/socket.io`) para operar bajo el mismo dominio HTTPS servido por Nginx sin errores de CORS ni puertos bloqueados por firewalls VPN.
