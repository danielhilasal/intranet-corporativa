#!/usr/bin/env bash
# ==============================================================================
# Script de aprovisionamiento para VM-App (Hyper-V - Ubuntu Server 26.04 LTS)
# VM-App: 192.10.10.181 (LAN/VPN) · 10.10.10.1 (switch privado hacia VM-DB 10.10.10.2)
# Arquitectura: Intranet Corporativa (120 usuarios) - Node.js + PM2 + Nginx
# ==============================================================================
set -euo pipefail

# --- Variables ajustables (Actualizar segun tu red en Hyper-V) ---
APP_USER="intranet"
APP_DIR="/var/www/intranet-backend"
UPLOADS_DIR="/var/data/intranet-uploads"
APP_PORT="3000"
DOMAIN_OR_IP="hilasal.internal"
LAN_IP="192.10.10.181"                    # IP de VM-App en la LAN de usuarios (para el certificado)
FRONTEND_DIR="/var/www/intranet-frontend"
FRONTEND_DIST_DIR="${FRONTEND_DIR}/dist"   # Debe coincidir con root en intranet-nginx-v2.conf
NODE_MAJOR="22"
ACTUALIZAR_SO="${ACTUALIZAR_SO:-1}"       # 0 = no ejecutar apt-get upgrade

echo ">>> [1/6] Actualizando sistema e instalando utilidades base..."
export DEBIAN_FRONTEND=noninteractive
sudo apt-get update -y
if [[ "${ACTUALIZAR_SO}" == "1" ]]; then sudo -E apt-get upgrade -y; fi
sudo -E apt-get install -y curl git build-essential ufw nginx openssl rsync

echo ">>> [2/6] Instalando Node.js ${NODE_MAJOR}.x LTS y PM2..."
if ! node -v 2>/dev/null | grep -q "^v${NODE_MAJOR}\."; then
    curl -fsSL https://deb.nodesource.com/setup_${NODE_MAJOR}.x | sudo -E bash -
    sudo apt-get install -y nodejs
fi
command -v pm2 >/dev/null || sudo npm install -g pm2

echo ">>> [3/6] Creando usuario de servicio y directorios de aplicacion/archivos..."
if ! id -u "${APP_USER}" >/dev/null 2>&1; then
    sudo useradd -m -s /bin/bash "${APP_USER}"
fi
sudo mkdir -p "${APP_DIR}" "${UPLOADS_DIR}"
sudo chown -R "${APP_USER}:${APP_USER}" "${APP_DIR}" "${UPLOADS_DIR}"
sudo chmod 750 "${UPLOADS_DIR}"

echo ">>> [4/6] Instalando configuracion Nginx v2 (HTTPS + SPA + API + WebSockets)..."
# Se usa intranet-nginx-v2.conf como unica fuente de verdad (no se genera config inline).
# Busca el archivo en la estructura del repo (infra/nginx/) o junto a este script.
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
NGINX_CONF_SRC=""
for candidate in "${SCRIPT_DIR}/../nginx/intranet-nginx-v2.conf" "${SCRIPT_DIR}/intranet-nginx-v2.conf"; do
    if [[ -f "${candidate}" ]]; then NGINX_CONF_SRC="${candidate}"; break; fi
done
if [[ -z "${NGINX_CONF_SRC}" ]]; then
    echo "Error: no se encontro intranet-nginx-v2.conf (infra/nginx/ o junto al script)."
    exit 1
fi

# Directorio del build del frontend (debe coincidir con 'root' en intranet-nginx-v2.conf)
sudo mkdir -p "${FRONTEND_DIST_DIR}"
sudo chown -R "${APP_USER}:${APP_USER}" "${FRONTEND_DIR}"
if ! grep -q "root ${FRONTEND_DIST_DIR};" "${NGINX_CONF_SRC}"; then
    echo "Advertencia: el 'root' de ${NGINX_CONF_SRC} no apunta a ${FRONTEND_DIST_DIR}."
fi
if ! grep -q "proxy_pass http://127.0.0.1:${APP_PORT};" "${NGINX_CONF_SRC}"; then
    echo "Advertencia: ${NGINX_CONF_SRC} no hace proxy_pass al puerto ${APP_PORT} de Node.js."
fi

# Certificado SSL autofirmado (10 anos) si aun no existe uno de la CA interna
sudo mkdir -p /etc/nginx/ssl
if [[ ! -f /etc/nginx/ssl/intranet.crt || ! -f /etc/nginx/ssl/intranet.key ]]; then
    sudo openssl req -x509 -nodes -days 3650 -newkey rsa:2048 \
        -keyout /etc/nginx/ssl/intranet.key \
        -out /etc/nginx/ssl/intranet.crt \
        -subj "/C=SV/O=Hilasal/CN=${DOMAIN_OR_IP}" \
        -addext "subjectAltName=DNS:${DOMAIN_OR_IP},IP:${LAN_IP}"
    sudo chmod 600 /etc/nginx/ssl/intranet.key
fi

sudo cp "${NGINX_CONF_SRC}" /etc/nginx/sites-available/intranet
sudo ln -sf /etc/nginx/sites-available/intranet /etc/nginx/sites-enabled/intranet
sudo rm -f /etc/nginx/sites-enabled/default /etc/nginx/sites-enabled/mi_app
sudo nginx -t
sudo systemctl restart nginx
sudo systemctl enable nginx

echo ">>> [5/6] Configurando Firewall (UFW) en VM-App..."
sudo ufw default deny incoming
sudo ufw default allow outgoing
sudo ufw allow OpenSSH
sudo ufw allow 'Nginx Full'
sudo ufw --force enable

echo ">>> [6/6] Preparando inicio automatico de PM2..."
sudo env PATH=$PATH:/usr/bin pm2 startup systemd -u "${APP_USER}" --hp "/home/${APP_USER}"

echo "======================================================================"
echo " VM-App aprovisionada correctamente."
echo " Siguientes pasos:"
echo "  1. Crea ${APP_DIR}/.env (dueño ${APP_USER}, permisos 600) apuntando a VM-DB 10.10.10.2"
echo "     (DATABASE_URL al 6432 con ?pgbouncer=true; DIRECT_URL al 5432)"
echo "  2. Despliega con: sudo bash desplegar-app.sh intranet-backend.tgz intranet-frontend.tgz"
echo "  3. Solo la primera vez: sudo -u ${APP_USER} -H bash -c 'cd ${APP_DIR} && npm run prisma:produccion'"
echo "======================================================================"
