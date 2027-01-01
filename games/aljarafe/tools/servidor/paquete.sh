#!/bin/bash
# Junta la versión web y el instalador del servidor en un solo zip: tools/servidor/paquete.sh salida.zip (después de npm run build:web)
set -e; A=$(cd "$(dirname "$0")" && pwd); O=$(realpath -m "$1"); T=$(mktemp -d); mkdir $T/aljarafe-servidor; cp $A/instalar.sh $A/actualiza.sh $A/compose.yaml $A/Caddyfile $A/datos.env $T/aljarafe-servidor/; cp -r $A/../../dist-web $T/aljarafe-servidor/juego; rm -f "$O"; (cd $T && zip -qr "$O" aljarafe-servidor); rm -rf $T; ls -la "$O"
