#!/bin/sh
# T10 (E193): Von welchen Adressen L.E.O. die echte Absender-IP (X-Forwarded-For) übernimmt.
# LEO_PROXY leer = alle privaten Netze (wie bisher, passt für NPM im Heimnetz oder im Docker-Netz).
# LEO_PROXY gesetzt = nur diese Adressen/Netze, z. B. "192.168.178.20" (Unraid mit NPM) oder "172.18.0.0/16".
# Mehrere mit Leerzeichen oder Komma trennen. Wird vom nginx-Image aus /docker-entrypoint.d/ vor dem Start aufgerufen.
ZIEL=/etc/nginx/snippets/leo-proxy.conf
LISTE=$(echo "${LEO_PROXY:-}" | tr ',' ' ')
{
  echo "# erzeugt beim Start aus LEO_PROXY (abgleich/proxy.sh)"
  echo "set_real_ip_from 127.0.0.1;"
  if [ -z "$(echo "$LISTE" | tr -d ' ')" ]; then
    for netz in 10.0.0.0/8 172.16.0.0/12 192.168.0.0/16; do echo "set_real_ip_from $netz;"; done
  else
    for netz in $LISTE; do
      case "$netz" in
        *[!0-9a-fA-F.:/]*) echo "L.E.O.: LEO_PROXY-Eintrag \"$netz\" ignoriert (keine IP-Adresse)" >&2 ;;
        *) echo "set_real_ip_from $netz;" ;;
      esac
    done
  fi
} > "$ZIEL"
