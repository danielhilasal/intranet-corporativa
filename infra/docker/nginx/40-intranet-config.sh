#!/bin/sh
# Prepara Nginx igual que en VM-App, usando la MISMA configuración de producción
# (infra/nginx/intranet-nginx-v2.conf). La única diferencia: el backend no está en
# 127.0.0.1:3000 del contenedor sino en la PC (host.docker.internal:3000).
set -eu

SRC_CONF="/etc/intranet/intranet-nginx-v2.conf"
DEST_CONF="/etc/nginx/conf.d/default.conf"
SSL_DIR="/etc/nginx/ssl"
DIST_DIR="/var/www/intranet-frontend/dist"
DOMAIN="${INTRANET_DOMAIN:-intranet.empresa.local}"
UPSTREAM="${BACKEND_UPSTREAM:-host.docker.internal:3000}"

# 1. Certificado autofirmado (solo la primera vez; se guarda en el volumen nginx_ssl)
if [ ! -s "${SSL_DIR}/intranet.crt" ] || [ ! -s "${SSL_DIR}/intranet.key" ]; then
  echo "[intranet] Generando certificado autofirmado para ${DOMAIN}..."
  mkdir -p "${SSL_DIR}"
  SAN="DNS:${DOMAIN},DNS:localhost,IP:127.0.0.1"
  if [ -n "${EXTRA_SAN:-}" ]; then SAN="${SAN},${EXTRA_SAN}"; fi
  openssl req -x509 -nodes -days 3650 -newkey rsa:2048 \
    -keyout "${SSL_DIR}/intranet.key" \
    -out "${SSL_DIR}/intranet.crt" \
    -subj "/C=SV/O=Hilasal/CN=${DOMAIN}" \
    -addext "subjectAltName=${SAN}" 2>/dev/null
  chmod 600 "${SSL_DIR}/intranet.key"
fi

# 2. Configuración de producción con el backend apuntando a la PC
if [ ! -f "${SRC_CONF}" ]; then
  echo "[intranet] ERROR: no se encontró ${SRC_CONF} (revise el volumen en docker-compose.yml)"
  exit 1
fi
sed "s#http://127.0.0.1:3000#http://${UPSTREAM}#g" "${SRC_CONF}" | tr -d '\r' > "${DEST_CONF}"
echo "[intranet] Configuración de producción cargada; backend -> http://${UPSTREAM}"

# Si el contenedor no tiene IPv6, quitar las líneas 'listen [::]' (si no, Nginx no arranca)
if [ ! -f /proc/net/if_inet6 ]; then
  sed -i '/listen \[::\]/d' "${DEST_CONF}"
  echo "[intranet] IPv6 no disponible en el contenedor: se omiten las líneas 'listen [::]'"
fi

# 3. Aviso si aún no hay build del frontend
if [ ! -f "${DIST_DIR}/index.html" ]; then
  echo "[intranet] AVISO: no hay ${DIST_DIR}/index.html. Ejecute 'npm run build' en frontend/."
fi
