# Guía de Orquestación para Agentes de Claude

Este documento indica cómo organizar el repositorio, qué rol cumple cada archivo de infraestructura/configuración y cómo deben trabajar los agentes de Claude para construir tanto el **Backend** como el **Frontend** de la intranet.

---

## 1. Estructura Oficial del Repositorio

Coloca los archivos generados exactamente en las siguientes rutas antes de iniciar las sesiones de programación con Claude:

```text
intranet-corporativa/
├── CLAUDE.md                        # Contrato técnico obligatorio (Backend + Frontend)
├── .gitignore                       # Excluye node_modules, dist, .env y uploads
├── docker-compose.yml               # PostgreSQL 16 + PgBouncer para desarrollo local
├── docs/
│   ├── arquitectura-intranet.md     # Especificaciones de Hyper-V, VMs y topología de red
│   └── guia-agentes.md              # Este manual de trabajo para los agentes
├── infra/
│   ├── hyperv/
│   │   ├── setup-db.sh              # Aprovisionamiento automático de VM-DB (PostgreSQL + PgBouncer)
│   │   └── setup-app.sh             # Aprovisionamiento automático de VM-App (Node.js + PM2 + Nginx)
│   └── nginx/
│       └── intranet-nginx-v2.conf   # Configuración Nginx con HTTPS (SSL) + SPA + WebSockets
├── backend/
│   ├── .env.example                 # Plantilla de variables de entorno (Docker y Producción)
│   ├── package.json                 # Dependencias y scripts del servidor Node.js
│   ├── tsconfig.json                # Configuración estricta de TypeScript
│   ├── prisma/
│   │   ├── schema.prisma            # Modelo relacional completo de PostgreSQL
│   │   └── seed.ts                  # Datos iniciales de prueba (usuarios, departamentos, flujo)
│   └── src/
│       ├── config/env.ts            # Variables de entorno validadas con Zod
│       └── server.ts                # Punto de entrada Express + Socket.io
└── frontend/                        # Aplicación SPA (React + TypeScript + Vite + Tailwind)
```

---

## 2. Inventario y Rol de Cada Archivo

Los agentes deben respetar el propósito de cada archivo y no duplicar ni contradecir sus definiciones:

| Archivo | Rol en el Proyecto | Regla para el Agente |
| :--- | :--- | :--- |
| `CLAUDE.md` | **Constitución del código.** Define arquitectura, estructura de carpetas, reglas de Prisma/PgBouncer y estándares ES2020/Mobile-First. | Leer siempre al iniciar cualquier tarea; nunca violar sus restricciones. |
| `docs/arquitectura-intranet.md` | **Referencia de infraestructura.** Explica el hardware de Hyper-V (`VM-DB` y `VM-App`) y los límites de 120 usuarios. | Consultar al tomar decisiones de rendimiento, memoria o almacenamiento. |
| `backend/prisma/schema.prisma` | **Fuente única de verdad de datos.** Define tablas, relaciones, índices y estados de aprobación. | No modificar modelos sin justificación; generar migraciones con `npx prisma migrate dev`. |
| `backend/prisma/seed.ts` | **Datos base de desarrollo.** Crea 3 departamentos, 4 usuarios y 1 solicitud de ejemplo. | Mantener sincronizado si se agregan campos obligatorios al esquema. |
| `docker-compose.yml` | **Base de datos local.** Levanta PostgreSQL (`5432`) y PgBouncer (`6432`) en Docker. | Usar exclusivamente en desarrollo local; no modificar puertos sin actualizar `.env.example`. |
| `.env.example` | **Contrato de configuración.** Documenta `DATABASE_URL` (`6432`) y `DIRECT_URL` (`5432`). | Todo nuevo secreto o variable debe agregarse aquí y validarse con Zod en `src/config/env.ts`. |
| `infra/nginx/intranet-nginx-v2.conf` | **Proxy inverso y servidor SPA.** Enruta `/` (frontend), `/api/` (Node) y `/socket.io/` sobre HTTPS (`443`). | El frontend debe consumir rutas relativas (`/api`, `/socket.io`) para encajar con este archivo. |
| `infra/hyperv/setup-db.sh` | **Script de producción (`VM-DB`, 10.10.10.2).** Configura PostgreSQL 17, PgBouncer y ufw en Ubuntu 26.04 (idempotente). | No ejecutar en local; solo para aprovisionar la VM de base de datos en Hyper-V. |
| `infra/hyperv/setup-app.sh` | **Script de producción (`VM-App`, 10.10.10.1).** Node.js 22, PM2, Nginx, certificado y ufw en Ubuntu 26.04. | Mantener alineado con los directorios de despliegue (`/var/www/intranet-backend`, `/var/www/intranet-frontend/dist`). |
| `infra/hyperv/desplegar-app.sh` | **Despliegue en `VM-App`.** Copia backend y frontend, `npm ci`, build, `migrate deploy` y recarga PM2. | Se ejecuta en cada actualización; conserva `.env`, `node_modules` y `uploads`. |

---

## 3. Flujo de Inicialización Local (Docker)

Antes de pedirle a los agentes que escriban módulos nuevos, levanta el entorno local ejecutando:

```bash
# 1. Copiar variables de entorno en backend
cp backend/.env.example backend/.env

# 2. Levantar PostgreSQL y PgBouncer en Docker
docker compose up -d

# 3. Instalar dependencias, migrar esquema y poblar datos de prueba
cd backend
npm install
npx prisma migrate dev --name init
npx prisma db seed
```

---

## 4. Secuencia Recomendada de Prompts para Claude

Trabaja por etapas pequeñas y verificables. Copia y pega estos *prompts* en orden dentro de Claude:

### Etapa 1: Núcleo del Backend (`config` y `middlewares`)
> "Lee `CLAUDE.md` y `backend/prisma/schema.prisma`. Crea los archivos base en `backend/src/`: `config/env.ts` (validando todas las variables de `.env.example` con Zod), `config/prisma.ts` (instancia singleton de Prisma), `middlewares/error.middleware.ts` y `middlewares/auth.middleware.ts` (verificación de JWT y control de acceso por rol `ADMIN`, `APPROVER`, `EMPLOYEE`). Asegúrate de que `backend/src/server.ts` compile sin errores con `npm run build`."

### Etapa 2: Autenticación y Usuarios (`modules/auth` y `modules/users`)
> "Siguiendo las reglas de `CLAUDE.md`, implementa los módulos `auth` (endpoint `POST /api/auth/login` y `GET /api/auth/me` usando bcryptjs y jsonwebtoken) y `users` (listado de usuarios y jerarquía de `managerId`). Valida todas las entradas con Zod y prueba contra los usuarios creados en `backend/prisma/seed.ts`."

### Etapa 3: Motor de Formularios y Aprobaciones (`modules/forms` y `modules/approvals`)
> "Implementa `modules/forms` y `modules/approvals` según `CLAUDE.md` y `schema.prisma`. Al crear o aprobar/rechazar una solicitud, ejecuta dentro de `prisma.$transaction()` la actualización del paso actual (`currentStep`), el registro en `ApprovalLog`, la creación en `Notification` y emite el evento en tiempo real por Socket.io hacia la sala `user:{id}` del siguiente aprobador o del solicitante."

### Etapa 4: Inicialización del Frontend Multi-Dispositivo (`frontend/`)
> "Lee la sección 3 de `CLAUDE.md` y `infra/nginx/intranet-nginx-v2.conf`. Inicializa el proyecto en `frontend/` con Vite, React, TypeScript y Tailwind CSS. Configura `tsconfig.json` y `vite.config.ts` con objetivo `ES2020` para compatibilidad con Smart TVs. Crea `SocketContext.tsx` con reconexión automática y rutas relativas (`/socket.io`), además de los layouts `AppLayout` (Mobile-First para smartphone, tablet y PC) y `KioskLayout` (alto contraste para Smart TV)."

### Etapa 5: Vistas de Negocio y Modo TV en Frontend
> "Implementa en `frontend/src/pages/` las pantallas de Login, Bandeja de Aprobaciones (tarjetas responsivas en móvil y tabla en escritorio), Constructor/Llenado de Formularios Dinámicos y la vista `/tv` (modo Kiosco con actualizaciones en vivo vía Socket.io para mostrar comunicados y estado general en Smart TVs)."

---

## 5. Checklist de Revisión Antes de Pasar a Hyper-V

Antes de llevar el código a producción (`VM-App` y `VM-DB`), verifica con el agente:
- [ ] `npm run build` compila limpio tanto en `backend/` como en `frontend/` (target `ES2020`).
- [ ] Ninguna URL del frontend tiene `localhost` o puertos codificados (`http://...:3000`); todas usan rutas relativas (`/api`, `/socket.io`).
- [ ] Las subidas de archivos con `multer` apuntan a una ruta configurable por variable de entorno (`UPLOAD_DIR`).
- [ ] El archivo `infra/nginx/intranet-nginx-v2.conf` apunta en su directiva `root` a la carpeta `dist/` compilada del frontend.
