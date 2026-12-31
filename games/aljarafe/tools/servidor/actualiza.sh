#!/bin/bash
# Coge la última versión web publicada en GitHub, si ha cambiado. Lo lanza un temporizador, con un usuario sin permisos fuera de /opt/aljarafe/web.
# Solo baja archivos para servir: no ejecuta nada de lo que descarga.
set -euo pipefail
W=${CARPETA:-/opt/aljarafe/web}; cd "$W"
S=$(curl -fsSL --retry 2 -m 30 "$ORIGEN/aljarafe-web.sha256" | tr -d '[:space:]'); [[ $S =~ ^[0-9a-f]{64}$ ]] || { echo "huella rara; lo dejo para luego"; exit 0; }
[ "$S" != "$(cat .version 2>/dev/null || true)" ] || exit 0
T=$(mktemp -d "$W/.baja.XXXXXX"); trap 'rm -rf "$T"' EXIT
curl -fsSL --retry 2 -m 600 --max-filesize 200000000 -o "$T/j.tgz" "$ORIGEN/aljarafe-web.tar.gz"
[ "$(sha256sum "$T/j.tgz" | cut -d' ' -f1)" = "$S" ] || { echo "la descarga no cuadra con su huella (puede estar publicándose); reintento luego"; exit 0; }
mkdir "$T/nuevo"; tar -xzf "$T/j.tgz" -C "$T/nuevo" --no-same-owner --no-same-permissions
[ -f "$T/nuevo/sw.js" ] && [ -f "$T/nuevo/index.html" ] && [ -z "$(find "$T/nuevo" ! -type f ! -type d)" ] || { echo "el paquete no es válido"; exit 1; }
chmod -R a+rX "$T/nuevo"; rm -rf anterior; [ ! -d actual ] || mv actual anterior; mv "$T/nuevo" actual; echo "$S" > .version
echo "actualizado a ${S:0:12}"
