# Ambiente local de pruebas con Docker (Windows)

Este ambiente reproduce la capa de datos de producción en tu PC:

| Producción (Hyper-V) | Local (Docker Desktop) |
|---|---|
| `VM-DB`: PostgreSQL 16 (5432) | Contenedor `intranet_postgres_dev` → `localhost:5432` |
| `VM-DB`: PgBouncer modo transaction (6432) | Contenedor `intranet_pgbouncer_dev` → `localhost:6432` |
| `VM-App`: Node.js 20 + PM2 | Node.js 20 en tu PC (`npm run dev`) → `localhost:3000` |
| `VM-App`: Nginx HTTPS (443) | Contenedor `intranet_nginx_dev` → `https://localhost` (misma configuración `intranet-nginx-v2.conf`) |

La app se conecta igual que en producción: por PgBouncer (`?pgbouncer=true`), y las migraciones van directo a PostgreSQL (`DIRECT_URL`).

---

## 0. Requisitos (una sola vez)

1. **Docker Desktop** abierto y en estado *Running* (motor WSL 2).
2. **Node.js 20 LTS**: `node -v` debe mostrar `v20.x`. Si no, instalar desde nodejs.org.
3. **Puertos libres 5432, 6432 y 3000.** Si tienes PostgreSQL instalado en Windows, ocupa el 5432:
   ```powershell
   Get-NetTCPConnection -LocalPort 5432,6432,3000 -ErrorAction SilentlyContinue
   ```
   Si aparece algo en 5432, detén ese servicio (`services.msc` → postgresql) o cambia el puerto en `docker-compose.yml` y en `.env`.

## 1. Abrir el proyecto

```powershell
cd C:\Claude\proyectos\capacidades\intranet-corporativa
```

## 2. Levantar PostgreSQL, PgBouncer y Nginx

```powershell
docker compose up -d --build
docker compose ps
```
Los tres servicios deben quedar `running` y PostgreSQL `healthy` (tarda unos 10 segundos; la primera vez también se construye la imagen de Nginx).

Prueba rápida de PgBouncer:
```powershell
docker exec -it intranet_postgres_dev psql -U intranet_user -d intranet_db -c "select version();"
```

## 3. Configurar variables de entorno

```powershell
cd backend
Copy-Item .env.example .env
# Generar dos secretos y copiarlos en JWT_SECRET y JWT_REFRESH_SECRET dentro de .env
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
notepad .env
```
Si falta un secreto, `env.ts` detiene la app y muestra qué variable corregir.

## 4. Instalar dependencias, migrar y cargar datos de prueba

```powershell
npm install
npx prisma migrate dev --name init   # crea las tablas (usa DIRECT_URL, puerto 5432)
npx prisma db seed                   # departamentos, 4 usuarios y 1 solicitud de ejemplo
```

## 5. Arrancar la API

```powershell
npm run dev
```
En otra terminal:
```powershell
Invoke-RestMethod http://localhost:3000/api/health
```
Resultado esperado: `status = ok`, `database = connected` (esta consulta pasa por PgBouncer).

## 6. Herramientas útiles

| Acción | Comando |
|---|---|
| Ver tablas y datos en el navegador | `npx prisma studio` |
| Ver logs de la base | `docker compose logs -f postgres pgbouncer` |
| Detener contenedores (conserva datos) | `docker compose stop` |
| Volver a encender | `docker compose start` |
| Borrar TODO y empezar de cero | `docker compose down -v` y repetir pasos 2 y 4 |
| Nueva migración tras cambiar `schema.prisma` | `npx prisma migrate dev --name <descripcion>` |
| Compilar como en producción | `npm run build` y `npm start` |

Usuarios de prueba (clave `Intranet2026!` o la que definas en `SEED_PASSWORD`): `admin@empresa.local`, `jefe.ti@empresa.local`, `gerente.rrhh@empresa.local`, `juan.perez@empresa.local`.

## 7. Nginx en Docker (emula VM-App)

El contenedor `intranet_nginx_dev` usa **el mismo archivo** `infra/nginx/intranet-nginx-v2.conf` que irá a producción. Al arrancar, un script (`infra/docker/nginx/40-intranet-config.sh`) hace solo tres cosas:
1. Genera un certificado autofirmado la primera vez (se guarda en el volumen `nginx_ssl`).
2. Cambia `127.0.0.1:3000` por `host.docker.internal:3000`, porque Node.js corre en tu PC y no dentro del contenedor.
3. Si el contenedor no tiene IPv6, quita las líneas `listen [::]`.

```
Navegador ──HTTPS 443──> [nginx contenedor] ──/api, /socket.io──> Node.js en la PC :3000 ──> PgBouncer :6432 ──> PostgreSQL
                              └── /  → frontend/dist (SPA)
```

**Arrancar**
```powershell
cd C:\Claude\proyectos\capacidades\intranet-corporativa
docker compose up -d --build        # la primera vez construye la imagen de Nginx
cd backend; npm run dev             # el backend debe estar corriendo
```
Abrir **https://localhost**. El navegador avisará del certificado autofirmado (aceptar). Mientras no exista el frontend, se muestra una página de prueba que verifica HTTPS, la API y el WebSocket a través de Nginx: los tres deben salir en verde.

**Qué valida este ambiente igual que producción**
| Prueba | Resultado esperado |
|---|---|
| `http://localhost` | Redirige a `https://` |
| `https://localhost/cualquier/ruta` | Devuelve `index.html` (rutas de la SPA) |
| `https://localhost/api/health` | `ok` / `connected` |
| WebSocket `/socket.io` | Upgrade 101 (WSS) |
| Subida de más de 25 MB | 413 (límite de Nginx) |

**Comandos**
| Acción | Comando |
|---|---|
| Ver logs de Nginx | `docker compose logs -f nginx` |
| Aplicar cambios a `intranet-nginx-v2.conf` | `docker compose restart nginx` |
| Validar la sintaxis | `docker exec intranet_nginx_dev nginx -t` |
| Reconstruir la imagen | `docker compose build nginx` |
| Regenerar certificado | `docker compose rm -sf nginx`, `docker volume rm intranet-corporativa_nginx_ssl`, `docker compose up -d nginx` |
| Copiar el certificado a Windows | `docker cp intranet_nginx_dev:/etc/nginx/ssl/intranet.crt .` |

**Quitar el aviso del navegador (opcional):** doble clic en `intranet.crt` → Instalar certificado → Equipo local → *Entidades de certificación raíz de confianza*.

**Usar el nombre de producción (opcional):** como administrador, agregar `127.0.0.1  intranet.empresa.local` en `C:\Windows\System32\drivers\etc\hosts` y abrir `https://intranet.empresa.local`.

**Probar desde celular, tablet o Smart TV en la misma red:** en `docker-compose.yml` poner `EXTRA_SAN: "IP:<IP de tu PC>"`, regenerar el certificado y abrir `https://<IP de tu PC>`. Windows Firewall debe permitir el puerto 443.

## 8. Cuando exista el frontend (etapa 4 de la guía)

- **Para producción y para el contenedor Nginx:** `npm run build` en `frontend/` deja el resultado en `frontend/dist`. Nginx lo sirve al instante, sin reiniciar. El build borra la página de prueba.
- **Para programar con recarga en caliente:** usa `npm run dev` (Vite, puerto 5173). Vite debe redirigir `/api` y `/socket.io` al backend, igual que hace Nginx:

```ts
server: {
  proxy: {
    '/api': 'http://localhost:3000',
    '/socket.io': { target: 'http://localhost:3000', ws: true },
  },
},
```

## 9. Problemas comunes

| Síntoma | Causa probable | Solución |
|---|---|---|
| `port is already allocated` al levantar Docker | PostgreSQL de Windows u otro contenedor en 5432/6432 | Detener ese servicio o cambiar el puerto |
| `P1001: Can't reach database server` | Docker Desktop apagado o contenedores detenidos | `docker compose up -d` |
| Error de autenticación en 6432 pero 5432 funciona | PgBouncer no acepta el método SCRAM | En `docker-compose.yml` cambiar `AUTH_TYPE` a `md5`, luego `docker compose up -d --force-recreate pgbouncer` |
| `prepared statement "s0" already exists` | Falta `pgbouncer=true` en `DATABASE_URL` | Revisar `.env` |
| La app se cierra con "Configuración inválida" | Variable faltante o inválida en `.env` | Corregir la variable que indica el mensaje |
| `prisma migrate` se cuelga o falla en 6432 | Se usó PgBouncer para migrar | `DIRECT_URL` debe apuntar a 5432 |
| `ports are not available ... 0.0.0.0:80` o `:443` | IIS, Skype, VMware u otro servicio usa el puerto | Detener ese servicio. O cambiar a `"8443:443"`, pero la redirección de 80 a 443 dejará de funcionar |
| **502 Bad Gateway** en `/api` | El backend no está corriendo, o Windows Firewall bloquea Node.js | Ejecutar `npm run dev` en `backend/` y permitir Node.js en el firewall (redes privadas) |
| 403 o 500 en `/` | No hay `frontend/dist/index.html` | Compilar el frontend o restaurar la página de prueba |
| Nginx se reinicia en bucle | Error en `intranet-nginx-v2.conf` | `docker compose logs nginx` muestra la línea del error |
| `exec ... no such file or directory` en el script | El `.sh` quedó con fin de línea de Windows (CRLF) | Ya lo corrige el Dockerfile; reconstruir con `docker compose build nginx` |
