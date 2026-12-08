#!/usr/bin/env bash
# ==============================================================================
# SCRIPT DE APROVISIONAMIENTO DE BASE DE DATOS (VM-DB - Hyper-V)
# ==============================================================================
# Sistema Objetivo: Ubuntu Server 24.04 LTS (6-8 vCPU, 16 GB RAM Fija, NVMe)
# Servicios: PostgreSQL 16 + PgBouncer (Transaction Pooling) + UFW Firewall
# Uso: sudo bash setup-db.sh
# ==============================================================================

set -euo pipefail

# --- VARIABLES CONFIGURABLES ---
DB_NAME="intranet_db"
DB_USER="intranet_admin"
DB_PASS="${DB_PASS:-}"                # Pasar por entorno: sudo DB_PASS='...' bash setup-db.sh
DB_PRIVATE_IP="10.10.10.10"           # IP de ESTA VM (VM-DB) en el Switch Privado de Hyper-V
APP_SERVER_PRIVATE_IP="10.10.10.20"   # IP de VM-App en el Switch Privado de Hyper-V
PRIVATE_SUBNET="10.10.10.0/24"        # Subred del Switch Privado de Hyper-V
PG_VERSION="16"

if [[ -z "${DB_PASS}" ]]; then
  echo "Error: defina la clave de la base: sudo DB_PASS='clave-segura' bash setup-db.sh"
  exit 1
fi

# Verificar que la IP privada exista en esta VM (si no, PostgreSQL no arrancaría)
if ! ip -4 addr show | grep -q "inet ${DB_PRIVATE_IP}/"; then
  echo "Error: la IP ${DB_PRIVATE_IP} no está asignada a ninguna interfaz de esta VM."
  echo "       Configure la NIC del Switch Privado (netplan) o ajuste DB_PRIVATE_IP."
  exit 1
fi

echo "=================================================================="
echo " Iniciando aprovisionamiento de PostgreSQL ${PG_VERSION} + PgBouncer"
echo "=================================================================="

if [[ $EUID -ne 0 ]]; then
   echo "Error: Este script debe ejecutarse como root (usa sudo)."
   exit 1
fi

# 1. Actualización del sistema y paquetes base
echo "[1/6] Actualizando paquetes del sistema..."
apt-get update -y && apt-get upgrade -y
apt-get install -y curl ca-certificates gnupg lsb-release ufw

# 2. Instalación de PostgreSQL 16 (Repositorio Oficial PGDG) y PgBouncer
echo "[2/6] Instalando PostgreSQL ${PG_VERSION} y PgBouncer..."
install -d /usr/share/postgresql-common/pgdg
curl -o /usr/share/postgresql-common/pgdg/apt.postgresql.org.asc --fail https://www.postgresql.org/media/keys/ACCC4CF8.asc
sh -c 'echo "deb [signed-by=/usr/share/postgresql-common/pgdg/apt.postgresql.org.asc] https://apt.postgresql.org/pub/repos/apt $(lsb_release -cs)-pgdg main" > /etc/apt/sources.list.d/pgdg.list'

apt-get update -y
apt-get install -y postgresql-${PG_VERSION} postgresql-contrib-${PG_VERSION} pgbouncer

# 3. Creación de Usuario y Base de Datos en PostgreSQL
echo "[3/6] Configurando base de datos '${DB_NAME}' y usuario '${DB_USER}'..."
sudo -u postgres psql -tc "SELECT 1 FROM pg_roles WHERE rolname = '${DB_USER}'" | grep -q 1 ||   sudo -u postgres psql -c "CREATE USER ${DB_USER} WITH PASSWORD '${DB_PASS}' CREATEDB;"

sudo -u postgres psql -tc "SELECT 1 FROM pg_database WHERE datname = '${DB_NAME}'" | grep -q 1 ||   sudo -u postgres psql -c "CREATE DATABASE ${DB_NAME} OWNER ${DB_USER};"

# 4. Ajuste de rendimiento en PostgreSQL (Perfil: 16 GB RAM / NVMe / 120 Usuarios)
echo "[4/6] Aplicando optimizaciones de hardware en PostgreSQL..."
PG_CONF_DIR="/etc/postgresql/${PG_VERSION}/main/conf.d"
mkdir -p "${PG_CONF_DIR}"

cat <<EOF > "${PG_CONF_DIR}/99-intranet-tuning.conf"
# Optimización para VM-DB (16 GB RAM fija, 6-8 vCPU, Disco NVMe, 120 usuarios)
# Escuchar solo en localhost (PgBouncer) y en la IP privada de VM-DB (migraciones desde VM-App)
listen_addresses = 'localhost,${DB_PRIVATE_IP}'

# Memoria (25% RAM para shared_buffers, 75% para effective_cache_size)
shared_buffers = 4GB
effective_cache_size = 12GB
maintenance_work_mem = 1GB
work_mem = 16MB

# Conexiones (El pooling lo gestiona PgBouncer; PostgreSQL mantiene margen directo)
max_connections = 100

# Almacenamiento NVMe y Write-Ahead Log (WAL)
wal_buffers = 16MB
min_wal_size = 1GB
max_wal_size = 4GB
checkpoint_completion_target = 0.9
random_page_cost = 1.1
effective_io_concurrency = 200

# Paralelismo (Ajustado para 6-8 vCPU)
max_worker_processes = 8
max_parallel_workers_per_gather = 2
max_parallel_workers = 4
max_parallel_maintenance_workers = 2

# Autenticación moderna
password_encryption = scram-sha-256
EOF

# Asegurar que postgresql.conf cargue conf.d (en Ubuntu viene activo por defecto).
# Ya no se fuerza listen_addresses='*': el valor correcto está en 99-intranet-tuning.conf.
PG_MAIN_CONF="/etc/postgresql/${PG_VERSION}/main/postgresql.conf"
if ! grep -qE "^include_dir = 'conf.d'" "${PG_MAIN_CONF}"; then
  echo "include_dir = 'conf.d'" >> "${PG_MAIN_CONF}"
fi

# Permitir conexiones desde la subred privada de Hyper-V en pg_hba.conf
PG_HBA="/etc/postgresql/${PG_VERSION}/main/pg_hba.conf"
if ! grep -q "${PRIVATE_SUBNET}" "${PG_HBA}"; then
  echo "host    ${DB_NAME}    ${DB_USER}    ${PRIVATE_SUBNET}    scram-sha-256" >> "${PG_HBA}"
fi

# 5. Configuración de PgBouncer (Puerto 6432 - Modo Transaction)
echo "[5/6] Configurando PgBouncer..."
PASS_HASH=$(sudo -u postgres psql -At -c "SELECT rolpassword FROM pg_authid WHERE rolname = '${DB_USER}';")

cat <<EOF > /etc/pgbouncer/userlist.txt
"${DB_USER}" "${PASS_HASH}"
EOF
chown postgres:postgres /etc/pgbouncer/userlist.txt
chmod 640 /etc/pgbouncer/userlist.txt

cat <<EOF > /etc/pgbouncer/pgbouncer.ini
[databases]
${DB_NAME} = host=127.0.0.1 port=5432 dbname=${DB_NAME}

[pgbouncer]
listen_addr = 127.0.0.1,${DB_PRIVATE_IP}
listen_port = 6432
auth_type = scram-sha-256
auth_file = /etc/pgbouncer/userlist.txt
admin_users = ${DB_USER}

# Modo Transaction: Ideal para Node.js + Prisma + 120 usuarios concurrentes
pool_mode = transaction
max_client_conn = 300
default_pool_size = 25
min_pool_size = 5
reserve_pool_size = 5
reserve_pool_timeout = 3

# Limpieza de conexiones inactivas
server_idle_timeout = 300
ignore_startup_parameters = extra_float_digits

logfile = /var/log/postgresql/pgbouncer.log
pidfile = /var/run/postgresql/pgbouncer.pid
EOF

# 6. Configuración de Firewall (UFW) - Aislamiento estricto hacia VM-App
echo "[6/6] Configurando Firewall UFW..."
ufw default deny incoming
ufw default allow outgoing
ufw allow ssh
# Permitir PgBouncer (6432) y PostgreSQL directo (5432, para migraciones) SOLO desde VM-App
ufw allow from "${APP_SERVER_PRIVATE_IP}" to any port 6432 proto tcp comment 'PgBouncer desde VM-App'
ufw allow from "${APP_SERVER_PRIVATE_IP}" to any port 5432 proto tcp comment 'PostgreSQL directo desde VM-App'
ufw --force enable

# Reiniciar servicios
systemctl restart postgresql
systemctl enable pgbouncer
systemctl restart pgbouncer

# Verificación: PostgreSQL y PgBouncer escuchando en la IP privada
sleep 2
ACTUAL_LISTEN=$(sudo -u postgres psql -At -c "SHOW listen_addresses;")
echo "listen_addresses efectivo: ${ACTUAL_LISTEN}"
ss -ltn | grep -E "${DB_PRIVATE_IP}:(5432|6432)" || {
  echo "Advertencia: no se detectan puertos 5432/6432 en ${DB_PRIVATE_IP}. Revise los logs."
}

echo "=================================================================="
echo " Aprovisionamiento completado con éxito."
echo " - PostgreSQL ${PG_VERSION} activo en puerto 5432 (Migraciones)"
echo " - PgBouncer activo en puerto 6432 (Pool de conexiones App)"
echo " - Acceso restringido por UFW únicamente a IP: ${APP_SERVER_PRIVATE_IP}"
echo "=================================================================="
