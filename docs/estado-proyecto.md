# Estado del proyecto — Intranet Corporativa Hilasal

> Contexto para Claude Code y para el equipo. Se carga en cada sesión desde `CLAUDE.md`.
> **Mantener actualizado:** al terminar una etapa, actualizar las secciones "Hecho" y "Pendiente".
> Última actualización: 09/12/2026.

## Empresa y responsables
- **Hilasal** (Grupo Hilasal), empresa textil de El Salvador fundada en 1942. Las empresas usuarias son Textiles San Andrés S.A. de C.V. y Exportadora TSA S.A. de C.V. (DPA). Fabrica y exporta toallas (Estampado y Liso).
- **Responsable técnico:** Daniel (TI / sistemas). Desarrolla en Windows con VS Code, Docker Desktop y Node.js 20.
- **Idioma:** español en código, comentarios, mensajes de la interfaz, documentación y respuestas.

## Objetivo
Intranet para unas 120 personas (15–30 conectadas a la vez en picos). Incluye formularios dinámicos con flujos de aprobación por pasos, notificaciones en vivo y una vista Smart TV (`/tv`). Se usa en la LAN y por VPN.

## Decisiones tomadas
| Tema | Decisión |
|---|---|
| Infraestructura | 2 VMs Ubuntu 24.04 en Hyper-V: VM-DB `10.10.10.10` (PostgreSQL 16 + PgBouncer) y VM-App `10.10.10.20` (Nginx + Node 20 + PM2) |
| Backend | Express + Socket.io + Prisma + Zod + JWT (access + refresh en cookie HttpOnly) + bcryptjs |
| Frontend | React 18 + TypeScript + Vite 5 + **Tailwind 3.4** (la v4 usa `oklch`/`color-mix`, que no soportan los Smart TV), target ES2020 |
| Diseño | Google Stitch, proyecto `16490033421785389258` (Portal HILASAL), conectado por MCP (`stitch`, alcance usuario). Modo oscuro por defecto + modo claro. Tokens en `frontend/src/styles/tokens.css` (se generan con `npm run tokens`) |
| Fuentes e íconos | Servidos desde el propio portal (sin Google Fonts, por LAN/VPN): `@fontsource` + subconjunto de Material Symbols de 7.5 KB (`npm run iconos`) |
| Conexión a la base | App → PgBouncer `?pgbouncer=true`; migraciones → `DIRECT_URL` directo a 5432 |
| Configuración | `backend/src/config/env.ts` valida todo con Zod. Sin valores por defecto para secretos |
| Fuente de verdad del modelo | `backend/prisma/schema.prisma` (modelos `FormSubmission`, `ApprovalStep`, `ApprovalLog`…) |
| Nginx | Un solo archivo para producción y local: `infra/nginx/intranet-nginx-v2.conf` |
| Documentos vigentes | `CLAUDE.md` (v2), `docs/guia-agentes.md` (v2). Las versiones v1 están archivadas en `C:\Claude\proyectos\capacidades\` |

## Ambiente local (funcionando)
- `docker compose up -d --build` levanta PostgreSQL (5432), PgBouncer (6432) y Nginx (80/443) con la configuración de producción.
- El backend corre en la PC: `cd backend; npm run dev` (puerto 3000). Nginx lo alcanza en `host.docker.internal:3000`.
- Para revisar: `https://localhost` muestra una página de prueba que verifica HTTPS, la API y el WebSocket.
- Migración `init` aplicada. El seed crea 4 usuarios de prueba (`admin@`, `jefe.ti@`, `gerente.rrhh@`, `juan.perez@empresa.local`).
- Guía completa: `docs/ambiente-local-docker.md`.

## Hecho
- 07/12/2026: se corrigieron `schema.prisma` (agregado `directUrl` e índice `submittedAt`; el esquema original no validaba), `seed.ts` (reescrito, idempotente, bloqueado en producción), `setup-db.sh` (IP correcta en `listen_addresses`) y `setup-app.sh` (instala nginx-v2 con root en `/dist`).
- 07/12/2026: se quitó la clave JWT por defecto; se crearon `env.ts` y `.env.example`.
- 08/12/2026: contenedor Nginx que emula VM-App (`infra/docker/nginx/`).
- 09/12/2026: **Frontend base (etapa 4, parte 1)** a partir de Stitch: `frontend/` con Vite + proxy, `AuthContext` (token en memoria + refresh), `SocketContext` (reconexión agresiva), `TemaContext`, `AppLayout`, `ModuloLayout`, `KioskLayout` (`/tv`) y las pantallas Login, Portal de Departamentos, Administrador de Permisos, Control de Calidad y Tintorería. `tsc` y `vite build` pasan sin errores; el bundle no contiene sintaxis posterior a ES2020. Funciona en **modo demo** (datos de ejemplo de Stitch en `src/data/demo.ts`) hasta que exista `/api/auth`.

## Pendiente (en orden)
1. **Backend, etapa 1:** `config/prisma.ts` (singleton), middlewares (`auth`, `rbac`, `errorHandler`), logger pino, `app.ts` separado de `server.ts`.
2. **Backend, etapas 2–3:** módulos `auth` (login, refresh, perfil), `users`, `departments`, `forms`, `approvals` (transacción: estado + `ApprovalLog` + `Notification`; emitir Socket.io después del commit), `notifications`.
3. Agregar la sala `global` en Socket.io (hoy solo se unen `user:{id}` y `dept:{id}`).
4. **Frontend, etapa 4 (resto):** páginas Formularios y Aprobaciones; contenido real de `/tv`; quitar el modo demo cuando el backend tenga `auth`.
4b. **Modelo de permisos del diseño (requiere cambio en `schema.prisma`, confirmar antes):** el diseño de Stitch usa empresas (TSA / Exportadora), permisos por departamento y módulo (total / lectura / ninguno) y login con empresa + usuario o código de empleado. Hoy el esquema solo tiene `User.email`, `role` y `departmentId`. Contratos propuestos en `frontend/src/types/index.ts`.
4c. Validar en Stitch los colores del modo claro marcados como «completado» en `tokens.css`, y los textos que generó Stitch (dirección, «Ext. 1201») en `src/data/demo.ts`.
5. Seguridad: separar el usuario de base de datos de la app del usuario de migraciones; quitar el permiso `CREATEDB`.
6. Alinear `@types/express` (hoy v5) con Express 4; activar `noUncheckedIndexedAccess` en `tsconfig`.
7. Definir el límite de subida de archivos (`MAX_FILE_SIZE_MB=20`; Nginx permite 25M) y la ruta de adjuntos en producción (`UPLOAD_DIR=/var/data/intranet-uploads`).

## Preguntas abiertas
- ¿Quién aprueba en el paso 2 además de RRHH? (el seed usa un aprobador de RRHH)
- ¿Adjuntos en disco local o en MinIO/S3?
- ¿IPs reales de producción (LAN de VM-App)? Los scripts usan `192.168.1.50`.
- ¿Certificado autofirmado o emitido por la CA interna de Active Directory?
- ¿Login local (email + clave) o integrado con Active Directory/LDAP? El diseño de Stitch pide «usuario o código de empleado» + empresa.
- `registry.npmjs.org` corta la conexión desde la red de la empresa (09/12/2026); se instaló con `--registry=https://registry.yarnpkg.com` (espejo del mismo registro). ¿Lo bloquea el firewall a propósito?
