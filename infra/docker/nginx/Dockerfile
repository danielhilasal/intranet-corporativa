# Nginx que emula VM-App para el ambiente local.
# Misma versión mayor que Ubuntu Server 24.04 (nginx 1.24) para que la configuración
# se comporte igual que en producción.
FROM nginx:1.24-alpine

# openssl: para generar el certificado autofirmado la primera vez
RUN apk add --no-cache openssl

# Script que corre antes de arrancar Nginx (lo ejecuta /docker-entrypoint.sh de la imagen)
COPY infra/docker/nginx/40-intranet-config.sh /docker-entrypoint.d/40-intranet-config.sh
# Quitar finales de línea de Windows (CRLF) por si el archivo se editó en Windows
RUN sed -i 's/\r$//' /docker-entrypoint.d/40-intranet-config.sh \
    && chmod +x /docker-entrypoint.d/40-intranet-config.sh

EXPOSE 80 443
