# Estado del proyecto — Intranet Corporativa Hilasal

> Contexto para Claude Code y para el equipo. Se carga en cada sesión desde `CLAUDE.md`.
> **Mantener actualizado:** al terminar una etapa, actualizar las secciones "Hecho" y "Pendiente".
> Última actualización: 30/12/2026.

## Empresa y responsables
- **Hilasal** (Grupo Hilasal), empresa textil de El Salvador fundada en 1942. Las empresas usuarias son Textiles San Andrés S.A. de C.V. y Exportadora TSA S.A. de C.V. (DPA). Fabrica y exporta toallas (Estampado y Liso).
- **Responsable técnico:** Daniel (TI / sistemas). Desarrolla en Windows con VS Code, Docker Desktop y Node.js 20.
- **Idioma:** español en código, comentarios, mensajes de la interfaz, documentación y respuestas.

## Objetivo
Intranet para unas 120 personas (15–30 conectadas a la vez en picos). Incluye formularios dinámicos con flujos de aprobación por pasos, notificaciones en vivo y una vista Smart TV (`/tv`). Se usa en la LAN y por VPN.

## Decisiones tomadas
| Tema | Decisión |
|---|---|
| Infraestructura | 2 VMs Ubuntu 26.04 en Hyper-V: VM-DB `vmdb` (LAN `192.10.10.145`, privada `10.10.10.2`; PostgreSQL 17 + PgBouncer) y VM-App `appsrv` (LAN `192.10.10.181`, privada `10.10.10.1`; Nginx 1.28 + Node 22 + PM2). Base `app_db`, usuario `app_user` (sin `CREATEDB`) |
| Backend | Express + Socket.io + Prisma + Zod + JWT (access + refresh en cookie HttpOnly) + bcryptjs |
| Frontend | React 18 + TypeScript + Vite 5 + **Tailwind 3.4** (la v4 usa `oklch`/`color-mix`, que no soportan los Smart TV), target ES2020 |
| Diseño | Google Stitch, proyecto `16490033421785389258` (Portal HILASAL), conectado por MCP (`stitch`, alcance usuario). Modo oscuro por defecto + modo claro. Tokens en `frontend/src/styles/tokens.css` (se generan con `npm run tokens`) |
| Fuentes e íconos | Servidos desde el propio portal (sin Google Fonts, por LAN/VPN): `@fontsource` + subconjunto de Material Symbols de 7.5 KB (`npm run iconos`) |
| Conexión a la base | App → PgBouncer `?pgbouncer=true`; migraciones → `DIRECT_URL` directo a 5432 |
| Configuración | `backend/src/config/env.ts` valida todo con Zod. Sin valores por defecto para secretos |
| Acceso al portal | Login con empresa + (usuario o código de empleado). Permisos por **usuario + módulo + empresa** (`READ`/`FULL`); sin registro = el módulo **no se muestra**. ADMIN no ve módulos automáticamente: solo entra al Administrador de Permisos |
| Sesión | Access JWT 15 min en memoria; refresh opaco en cookie HttpOnly `intranet_rt` (`Path=/api/auth`, `SameSite=Strict`), guardado como HMAC en `refresh_tokens` y rotado en cada uso (reuso fuera de 20 s = cierre de todas las sesiones) |
| Fuente de verdad del modelo | `backend/prisma/schema.prisma` (modelos `FormSubmission`, `ApprovalStep`, `ApprovalLog`…) |
| Nginx | Un solo archivo para producción y local: `infra/nginx/intranet-nginx-v2.conf` |
| Documentos vigentes | `CLAUDE.md` (v2), `docs/guia-agentes.md` (v2). Las versiones v1 están archivadas en `C:\Claude\proyectos\capacidades\` |

## Ambiente local (funcionando)
- `docker compose up -d --build` levanta PostgreSQL (5432), PgBouncer (6432) y Nginx (80/443) con la configuración de producción.
- El backend corre en la PC: `cd backend; npm run dev` (puerto 3000). Nginx lo alcanza en `host.docker.internal:3000`.
- Para revisar: `https://localhost` muestra una página de prueba que verifica HTTPS, la API y el WebSocket.
- Migraciones `init` y `acceso_portal_empresas_modulos_permisos` aplicadas. El seed crea 2 empresas (TSA, EXP), 16 módulos y 4 usuarios (`admin`/EMP-0001 sin módulos, `jefe.ti`/EMP-0002, `gerente.rrhh`/EMP-0003, `juan.perez`/EMP-0004; clave de desarrollo en `seed.ts`).
- Frontend: `cd frontend; npm run dev` (5173, proxy a 3000). Modo demo solo con `VITE_MODO_DEMO=true`.
- Guía completa: `docs/ambiente-local-docker.md`.

## Producción (desplegado 30/12/2026)
- URL: **`https://192.10.10.181`** (certificado autofirmado para `hilasal.internal` e IP `192.10.10.181`). Desde fuera de la empresa, por la VPN Check Point.
- VM-App: backend en `/var/www/intranet-backend` (usuario de servicio `intranet`, PM2 `intranet-api`, arranque con `pm2-intranet.service`), frontend en `/var/www/intranet-frontend/dist`, adjuntos en `/var/data/intranet-uploads`. `.env` solo en el servidor (600).
- VM-DB: PostgreSQL escucha en `localhost` y `10.10.10.2`; PgBouncer en `127.0.0.1` y `10.10.10.2:6432`; ufw permite 5432/6432 solo desde `10.10.10.1`. Respaldo de la configuración original en `/root/respaldo-intranet-20261230-190657/`.
- **Actualizar:** en la PC, `cd frontend; npm run build` y empaquetar `dist` y el código del backend (sin `node_modules` ni `.env`); en VM-App, `sudo bash desplegar-app.sh backend.tgz frontend.tgz`.
- Arranque inicial de la base: `npm run prisma:produccion` (catálogo + un `admin` con clave aleatoria; no crea usuarios de prueba). El seed de desarrollo sigue bloqueado en producción.

## Hecho
- 07/12/2026: se corrigieron `schema.prisma` (agregado `directUrl` e índice `submittedAt`; el esquema original no validaba), `seed.ts` (reescrito, idempotente, bloqueado en producción), `setup-db.sh` (IP correcta en `listen_addresses`) y `setup-app.sh` (instala nginx-v2 con root en `/dist`).
- 07/12/2026: se quitó la clave JWT por defecto; se crearon `env.ts` y `.env.example`.
- 08/12/2026: contenedor Nginx que emula VM-App (`infra/docker/nginx/`).
- 09/12/2026: **Frontend base (etapa 4, parte 1)** a partir de Stitch: `frontend/` con Vite + proxy, `AuthContext` (token en memoria + refresh), `SocketContext` (reconexión agresiva), `TemaContext`, `AppLayout`, `ModuloLayout`, `KioskLayout` (`/tv`) y las pantallas Login, Portal de Departamentos, Administrador de Permisos, Control de Calidad y Tintorería. `tsc` y `vite build` pasan sin errores; el bundle no contiene sintaxis posterior a ES2020. Funciona en **modo demo** (datos de ejemplo de Stitch en `src/data/demo.ts`) hasta que exista `/api/auth`.
- 09/12/2026: **Login y permisos del portal (backend etapas 1–2 parcial).** Migración `acceso_portal_empresas_modulos_permisos` (tablas `companies`, `user_companies`, `portal_modules`, `module_permissions`, `refresh_tokens`; `users.username` rellenado desde el correo, `employeeCode`, `email` opcional). Backend: `config/prisma.ts`, `app.ts`/`server.ts`, middlewares `auth`, `rbac` (`requiereRol`, `requiereModulo`), `errorHandler`; módulos `auth` (`/login`, `/refresh`, `/logout`, `/perfil`, `/empresa`, `/empresas`; freno de fuerza bruta en memoria), `portal` (`/modulos`) y `users` (Administrador de Permisos); sockets con salas `user`, `dept`, `emp` y `global`, evento `permisos:actualizados`. Frontend: modo demo apagado por defecto, `ModulosContext`, `RutaModulo` (bloquea rutas sin permiso), Portal y Administrador de Permisos conectados a la API. 26 pruebas de API pasan (script en el scratchpad de la sesión, no versionado).
- 10/12/2026: **Alta de colaboradores** desde el Administrador de Permisos (`POST /api/users`, `GET /api/users/departamentos`). Se crea sin módulos; contraseña inicial de mínimo 10 caracteres con letras y números (bcrypt 12), generada en pantalla y mostrada una sola vez.
- 30/12/2026: **Primer despliegue en producción.** Scripts de `infra/` ajustados a las IPs y versiones reales (Ubuntu 26.04, PostgreSQL 17, Node 22, nginx 1.28 con `http2 on`; la imagen Docker local pasó a `nginx:1.28-alpine`). `setup-db.sh`: no duplica el repositorio PGDG, quita `CREATEDB`, `pg_hba` solo para `10.10.10.1/32`, ajuste para 11 GB/6 vCPU, opción `ACTUALIZAR_SO=0`. Nuevos: `infra/hyperv/desplegar-app.sh`, `backend/ecosystem.config.cjs` (PM2, 1 instancia), `prisma/catalogo.ts` (catálogo compartido) y `prisma/produccion.ts`. 17 pruebas contra producción por la VPN: SPA, API, login, cookie `Secure`, refresh, Socket.io y puertos internos cerrados.

## Pendiente (en orden)
1. **Backend:** logger pino; módulos `departments`, `forms`, `approvals` (transacción: estado + `ApprovalLog` + `Notification`; emitir Socket.io después del commit), `notifications`. Usar `requiereModulo(código)` en las APIs de cada módulo.
2. **Usuarios:** edición, desactivación, restablecer contraseña y cambio de contraseña por el propio usuario (¿obligarlo a cambiarla en el primer ingreso? requiere un campo nuevo en `schema.prisma`). Decidir si el catálogo de módulos se edita desde la interfaz (hoy solo por seed) y si hacen falta sub-módulos (el diseño de Stitch los muestra dentro de cada departamento).
3. Pruebas automáticas del backend (vitest + supertest) a partir del script de pruebas de API.
4. **Frontend, etapa 4 (resto):** páginas Formularios y Aprobaciones; contenido real de `/tv`. Íconos de módulos nuevos: correr `npm run iconos` (el subconjunto solo incluye los íconos presentes en el código).
4c. Validar en Stitch los colores del modo claro marcados como «completado» en `tokens.css`, y los textos que generó Stitch (dirección, «Ext. 1201») en `src/data/demo.ts`.
5. Seguridad: separar el usuario de base de datos de la app del usuario de migraciones (`CREATEDB` ya se quitó). Cambiar la contraseña SSH compartida de `admin_base`/`admin_app` y usar llaves SSH. Decidir si se mantiene la regla ufw de 5432 para `172.16.10.0/24` en VM-DB (hoy sin efecto: PostgreSQL ya no escucha en la LAN) y limpiar las reglas amplias de `pg_hba.conf` (`192.10.10.0/24`, `192.10.11.0/24`, `172.16.10.0/24`).
5b. Producción: respaldos automáticos de `app_db` (`pg_dump` diario + copia fuera de VM-DB); certificado de la CA interna; registro DNS `hilasal.internal`; departamentos reales (hoy TI, RRHH, FIN de ejemplo).
6. Alinear `@types/express` (hoy v5) con Express 4; activar `noUncheckedIndexedAccess` en `tsconfig`.
7. Definir el límite de subida de archivos (`MAX_FILE_SIZE_MB=20`; Nginx permite 25M) y la ruta de adjuntos en producción (`UPLOAD_DIR=/var/data/intranet-uploads`).

## Preguntas abiertas
- ¿Quién aprueba en el paso 2 además de RRHH? (el seed usa un aprobador de RRHH)
- ¿Adjuntos en disco local o en MinIO/S3?
- ¿Certificado autofirmado o emitido por la CA interna de Active Directory?
- ¿Login local o integrado con Active Directory/LDAP? Hoy es local (bcrypt) con usuario o código de empleado + empresa.
- El freno de fuerza bruta vive en memoria: si PM2 corre en modo cluster, moverlo a PostgreSQL.
- `registry.npmjs.org` corta la conexión desde la red de la empresa (09/12/2026); se instaló con `--registry=https://registry.yarnpkg.com` (espejo del mismo registro). ¿Lo bloquea el firewall a propósito?
