#!/bin/bash
# Instala o actualiza El Farolero en el servidor. Se puede lanzar las veces que haga falta.
# Solo escribe en /opt/farolero, crea el temporizador farolero-actualiza y añade UN bloque al Caddyfile de cracked-web (con copia antes). Si algo falla, lo deja como estaba.
set -euo pipefail
AQUI=$(cd "$(dirname "$0")" && pwd); B=/opt/farolero; CF=/opt/cracked-web/Caddyfile; CASA=${IP:-}; . "$AQUI/datos.env"; DOM=$DOMINIO; IP=${CASA:-$IP} # datos.env: DOMINIO, IP, OTRA_WEB y ORIGEN; no se sube al repositorio
di() { echo; echo "== $*"; }; mal() { echo; echo "ERROR: $*"; exit 1; }
[ "$(id -u)" = 0 ] || mal "hay que lanzarlo con sudo"

di "Compruebo antes de tocar nada"
[ -f "$AQUI/juego/sw.js" ] || mal "falta la carpeta juego en el paquete"
[ -f "$CF" ] || mal "no encuentro $CF"
docker inspect -f '{{.State.Running}}' cracked-web 2>/dev/null | grep -q true || mal "cracked-web no está en marcha"
docker network inspect cracked-web_default >/dev/null 2>&1 || mal "no existe la red cracked-web_default"
R=$(getent ahostsv4 "$DOM" | awk 'NR==1{print $1}') || true
[ "$R" = "$IP" ] || mal "$DOM apunta a '${R:-nada}' y tendría que apuntar a $IP"
if docker inspect farolero-web >/dev/null 2>&1; then [ "$(docker inspect -f '{{index .Config.Labels "com.docker.compose.project.working_dir"}}' farolero-web)" = "$B" ] || mal "ya hay un farolero-web que no es de $B"; fi
echo "bien"

di "Copio el juego a $B"
mkdir -p $B/web $B/conf; cp "$AQUI/compose.yaml" $B/compose.yaml; cp "$AQUI/Caddyfile" $B/conf/Caddyfile
rm -rf $B/web/nuevo; cp -r "$AQUI/juego" $B/web/nuevo; chmod -R a+rX $B/web $B/conf
rm -rf $B/web/anterior; [ ! -d $B/web/actual ] || mv $B/web/actual $B/web/anterior; mv $B/web/nuevo $B/web/actual

di "Preparo las actualizaciones automáticas desde GitHub"
id farolero >/dev/null 2>&1 || useradd --system --no-create-home --home-dir /nonexistent --shell /usr/sbin/nologin farolero
install -o root -g root -m 755 "$AQUI/actualiza.sh" $B/actualiza.sh; rm -f $B/web/.version; chown -R farolero:farolero $B/web
cat > /etc/systemd/system/farolero-actualiza.service <<FIN
[Unit]
Description=El Farolero: coge la última versión web de GitHub
After=network-online.target
Wants=network-online.target
[Service]
Type=oneshot
User=farolero
Environment=ORIGEN=$ORIGEN
ExecStart=$B/actualiza.sh
NoNewPrivileges=yes
ProtectSystem=strict
ProtectHome=yes
PrivateTmp=yes
ReadWritePaths=$B/web
MemoryMax=200M
Nice=15
FIN
cat > /etc/systemd/system/farolero-actualiza.timer <<FIN
[Unit]
Description=El Farolero: mira cada 5 minutos si hay versión nueva
[Timer]
OnBootSec=3min
OnUnitActiveSec=5min
RandomizedDelaySec=30
[Install]
WantedBy=timers.target
FIN
systemctl daemon-reload; systemctl enable --now farolero-actualiza.timer >/dev/null 2>&1; systemctl start farolero-actualiza.service || echo "aviso: ahora no he podido mirar GitHub; lo reintenta solo cada 5 minutos"
journalctl -u farolero-actualiza.service -n 3 --no-pager -o cat || true

di "Arranco su contenedor"
(cd $B && docker compose up -d)
dentro() { docker exec farolero-web wget -q -O /dev/null http://127.0.0.1/sw.js; }
for i in $(seq 15); do dentro 2>/dev/null && break; sleep 1; done; dentro || { docker logs --tail 15 farolero-web; mal "el contenedor no sirve el juego (la otra web no se ha tocado)"; }
echo "bien"

if grep -qF "$DOM {" "$CF"; then di "La dirección ya estaba puesta en Caddy"; else
  di "Añado la dirección al Caddy de cracked-web (copia: antes)"
  CP=$CF.antes-farolero-$(date +%Y%m%d-%H%M%S); cp -p "$CF" "$CP"; echo "copia en $CP"
  # se escribe sobre el mismo archivo, sin sustituirlo: el contenedor lo tiene enganchado
  vuelve() { cat "$CP" > "$CF"; docker exec cracked-web caddy reload --config /etc/caddy/Caddyfile --adapter caddyfile >/dev/null 2>&1 || true; mal "$1. He dejado el Caddyfile como estaba"; }
  printf '\n# El Farolero (/opt/farolero)\n%s {\n\treverse_proxy farolero-web:80\n}\n' "$DOM" >> "$CF"
  docker exec cracked-web grep -qF "$DOM {" /etc/caddy/Caddyfile || vuelve "el contenedor cracked-web no ve el cambio en /etc/caddy/Caddyfile"
  docker exec cracked-web caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile >/tmp/farolero-caddy.log 2>&1 || { tail -5 /tmp/farolero-caddy.log; vuelve "Caddy no acepta el cambio"; }
  docker exec cracked-web caddy reload --config /etc/caddy/Caddyfile --adapter caddyfile >/tmp/farolero-caddy.log 2>&1 || { tail -5 /tmp/farolero-caddy.log; vuelve "Caddy no ha podido recargar"; }
  echo "bien"
fi

di "Espero al certificado (puede tardar un minuto)"
OK=; for i in $(seq 30); do curl -fsS -m 8 -o /dev/null "https://$DOM/sw.js" 2>/dev/null && { OK=1; break; }; sleep 3; done
OTRA=$(curl -s -m 10 -o /dev/null -w '%{http_code}' $OTRA_WEB || true); echo "la otra web ($OTRA_WEB) responde: $OTRA"
[ -n "$OK" ] || { docker logs --since 3m cracked-web 2>&1 | grep -iE "error|farolero" | tail -5; mal "el juego está puesto, pero https://$DOM aún no responde. Copia estas líneas"; }
echo; echo "LISTO: https://$DOM"
