# Arquitectura del Sistema e Infraestructura — Intranet Corporativa

Este documento define las especificaciones técnicas, topología de red, dimensionamiento de hardware y directrices de desarrollo que deben seguirse durante la implementación de la intranet corporativa.

---

## 1. Perfil y Alcance del Sistema

* **Usuarios totales:** ~120 usuarios registrados.
* **Concurrencia estimada:** 15 a 30 conexiones activas simultáneas en picos de operación.
* **Casos de uso principales:**
  * Formularios dinámicos y flujos de aprobación (operaciones transaccionales rápidas).
  * Comunicación interna y notificaciones en tiempo real (conexiones persistentes).

---

## 2. Topología e Infraestructura (Microsoft Hyper-V)

La arquitectura se divide en **dos máquinas virtuales (VMs) aisladas** dentro de **Microsoft Hyper-V** para separar la capa de aplicación de la capa de persistencia.

### Resumen de Dimensionamiento

| Máquina Virtual | Sistema Operativo | Recursos Asignados | Almacenamiento | Rol y Servicios |
| :--- | :--- | :--- | :--- | :--- |
| **`VM-DB` (Base de Datos)** | Ubuntu Server 24.04 LTS (Minimal) | 6–8 vCPU<br>**16 GB RAM (Fija)** | 250+ GB SSD NVMe<br>(VHDX Tamaño Fijo) | PostgreSQL 16/17 + PgBouncer |
| **`VM-App` (Backend / Web)** | Ubuntu Server 24.04 LTS (Minimal) | 4 vCPU<br>8 GB RAM | 100+ GB SSD<br>(VHDX Dinámico) | Nginx (Proxy Inverso/SSL) + Node.js |

### Reglas Obligatorias de Virtualización en Hyper-V

1. **Generación de VM:** Ambas máquinas deben ser **Generación 2** (UEFI). En *Seguridad*, configurar la plantilla de arranque en `Microsoft UEFI Certificate Authority` para compatibilidad con Linux.
2. **Memoria RAM Estática en BD:** Desactivar *Memoria Dinámica* (`Dynamic Memory`) en `VM-DB`. Asignar los 16 GB de forma fija para evitar degradación de caché y bloqueos en PostgreSQL.
3. **Discos Virtuales:** El disco de `VM-DB` debe ser de **Tamaño Fijo (`Fixed Size`)** sobre almacenamiento NVMe físico para maximizar los IOPS y evitar fragmentación.
4. **Aislamiento de Red (Switch Privado):**
   * Crear un **Virtual Switch Privado** en Hyper-V que conecte exclusivamente a `VM-App` y `VM-DB`.
   * Todo el tráfico entre Node.js y PostgreSQL debe cursar por esta interfaz interna (latencia < 1 ms, sin exposición a la red LAN corporativa).
   * `VM-DB` **no debe tener acceso directo** desde la red de usuarios.

---

## 3. Stack Tecnológico y Directrices de Desarrollo

Los agentes de desarrollo deben ceñirse estrictamente a este stack y patrones de diseño:

### Backend (`VM-App`)
* **Entorno:** **Node.js (LTS)** con **TypeScript**.
* **Framework recomendado:** **NestJS** o **Express** (arquitectura modular).
* **Tiempo Real:** **Socket.io** (o WebSockets nativos) para el sistema de notificaciones y comunicación en vivo, aprovechando el *Event Loop* de Node.js para mantener ~120 canales abiertos con bajo consumo de memoria.
* **ORM / Query Builder:** **Prisma** o **TypeORM** (con soporte estricto de migraciones y tipado).
* **Servidor Web / Proxy:** **Nginx** escuchando en puertos 80/443, gestionando certificados SSL/TLS, compresión Gzip/Brotli y haciendo *proxy_pass* hacia Node.js y actualización de cabeceras para WebSockets (`Upgrade` / `Connection`).

### Base de Datos (`VM-DB`)
* **Motor:** **PostgreSQL 16 o 17**.
* **Connection Pooling:** **PgBouncer** obligatorio entre `VM-App` y PostgreSQL (en modo *Transaction Pooling*) para reutilizar un pool de 20–30 conexiones reales y evitar saturar procesos del motor.
* **Ajustes base recomendados (`postgresql.conf` para 16 GB RAM):**
  * `shared_buffers = 4GB` (25% de la RAM total)
  * `effective_cache_size = 12GB` (75% de la RAM total)
  * `work_mem = 16MB` a `32MB`
  * `maintenance_work_mem = 1GB`
  * `max_connections = 100` (gestionado frontalmente por PgBouncer)

---

## 4. Directrices para Agentes de Programación (Claude)

Al generar código, esquemas o configuraciones para este proyecto, respetar las siguientes restricciones:

1. **Conexión a Base de Datos:** Configurar las cadenas de conexión (`DATABASE_URL`) apuntando a la IP interna del **Switch Privado** y al puerto de **PgBouncer** (por defecto `6432`), deshabilitando *prepared statements* a nivel de cliente si se usa *transaction pooling* (ej. `?pgbouncer=true` en Prisma).
2. **Gestión de Estado y Concurrencia:** No almacenar sesiones ni estado de WebSockets en memoria local si se planea escalar procesos con PM2; estructurar los eventos en tiempo real de forma desacoplada.
3. **Operaciones Transaccionales:** Todos los flujos de aprobación que modifiquen múltiples tablas (ej. cambio de estado + registro de auditoría + disparo de notificación) deben ejecutarse dentro de transacciones atómicas (`BEGIN ... COMMIT`).
4. **Almacenamiento de Archivos:** Evitar guardar archivos binarios (`BYTEA`) dentro de PostgreSQL; almacenar únicamente rutas/metadatos en la base de datos y guardar los adjuntos en el sistema de archivos o volumen dedicado.
5. **Seguridad:** Implementar autenticación basada en tokens (JWT con *Refresh Tokens* en cookies `HttpOnly`), validación estricta de entradas en cada endpoint (ej. `class-validator` o `zod`) y consultas parametrizadas para prevenir inyección SQL.
