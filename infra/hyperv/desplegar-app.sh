#!/usr/bin/env bash
# ==============================================================================
# Despliegue (o actualización) de la intranet en VM-App (192.10.10.181)
# Requiere haber corrido setup-app.sh una vez y tener el .env del backend creado.
#
# Uso:  sudo bash desplegar-app.sh /tmp/intranet-backend.tgz /tmp/intranet-frontend.tgz
#   - intranet-backend.tgz:  código del backend (sin node_modules, dist ni .env)
#   - intranet-frontend.tgz: contenido de frontend/dist (resultado de `npm run build`)
# ==============================================================================
set -euo pipefail

APP_USER="intranet"
APP_DIR="/var/www/intranet-backend"
FRONTEND_DIST_DIR="/var/www/intranet-frontend/dist"
TGZ_BACKEND="${1:?Falta el .tgz del backend}"
TGZ_FRONTEND="${2:?Falta el .tgz del frontend}"

if [[ $EUID -ne 0 ]]; then echo "Error: ejecutar con sudo."; exit 1; fi
if [[ ! -f "${APP_DIR}/.env" ]]; then
  echo "Error: falta ${APP_DIR}/.env (copiar de .env.example y completar; permisos 600, dueño ${APP_USER})."
  exit 1
fi

como_app() { sudo -u "${APP_USER}" -H bash -c "cd '${APP_DIR}' && $*"; }
TMP="$(mktemp -d)"; trap 'rm -rf "${TMP}"' EXIT

echo ">>> [1/5] Copiando backend (se conservan .env, node_modules y uploads)..."
mkdir -p "${TMP}/backend" && tar -xzf "${TGZ_BACKEND}" -C "${TMP}/backend"
rsync -a --delete --exclude '.env' --exclude 'node_modules/' --exclude 'uploads/' "${TMP}/backend/" "${APP_DIR}/"
chown -R "${APP_USER}:${APP_USER}" "${APP_DIR}"
chmod 600 "${APP_DIR}/.env"

echo ">>> [2/5] Instalando dependencias y compilando..."
como_app "npm ci --no-audit --no-fund"
como_app "npx prisma generate"
como_app "npm run build"

echo ">>> [3/5] Aplicando migraciones (DIRECT_URL, PostgreSQL directo)..."
como_app "npx prisma migrate deploy"

echo ">>> [4/5] Publicando frontend..."
mkdir -p "${TMP}/frontend" "${FRONTEND_DIST_DIR}" && tar -xzf "${TGZ_FRONTEND}" -C "${TMP}/frontend"
if [[ ! -f "${TMP}/frontend/index.html" ]]; then echo "Error: el .tgz del frontend no trae index.html"; exit 1; fi
rsync -a --delete "${TMP}/frontend/" "${FRONTEND_DIST_DIR}/"
chown -R "${APP_USER}:${APP_USER}" "${FRONTEND_DIST_DIR}"
chmod -R a+rX "${FRONTEND_DIST_DIR}"

echo ">>> [5/5] Reiniciando el backend con PM2..."
como_app "pm2 startOrReload ecosystem.config.cjs --update-env && pm2 save"

for i in $(seq 1 15); do
  if curl -fsS http://127.0.0.1:3000/api/health >/dev/null 2>&1; then
    echo "Backend arriba: $(curl -fsS http://127.0.0.1:3000/api/health)"; exit 0
  fi
  sleep 2
done
echo "Error: el backend no responde en 127.0.0.1:3000. Revisar: sudo -u ${APP_USER} pm2 logs intranet-api"
exit 1
