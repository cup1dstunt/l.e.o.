# L.E.O. Prototyp: baut die Browser-App und liefert sie mit nginx aus.
# Build-Kontext ist das Repo-Wurzelverzeichnis (wegen design/tokens.css).
FROM node:22-alpine AS bau
WORKDIR /repo/app
COPY app/package.json app/package-lock.json ./
RUN npm ci
COPY design /repo/design
COPY docs/testfaelle /repo/docs/testfaelle
# Ein Test prüft, dass die Anleitung dieselbe KI-Bitte enthält wie die App (E222)
COPY docs/QUIZ_MIT_KI.md /repo/docs/QUIZ_MIT_KI.md
COPY app ./
# Versionsnummer (E135): Build-Nummer und Commit kommen aus dem GitHub-Workflow
# Weitere Briefkasten-Adressen für die CSP (E259), die des OSZ ist schon drin
ARG LEO_BRIEFKASTEN_CSP=
ENV LEO_BRIEFKASTEN_CSP=$LEO_BRIEFKASTEN_CSP
ARG LEO_BUILD=
ARG LEO_COMMIT=
# Die gemeinsame Testsuite benötigt auch die Kontorouten der Vollausgabe.
RUN npm test
# Ausgabe (E263): leer = L.E.O., „live“ = Leo Live ohne Notenbuch
ARG LEO_EDITION=
ENV LEO_BUILD=$LEO_BUILD LEO_COMMIT=$LEO_COMMIT
RUN npm run build

FROM nginx:1.27-alpine
ARG LEO_EDITION=
ENV LEO_EDITION=$LEO_EDITION
# Node nur für den kleinen Abgleich-Dienst (F4), der nginx reicht /abgleich/ an ihn durch
# Im Image verankern, damit ein falscher Laufzeitwert Live nicht zur Vollausgabe macht.
RUN apk add --no-cache nodejs && if [ "$LEO_EDITION" = live ]; then touch /etc/leo-live; fi
# Vorlage statt fester Datei: WebUntis-Server und DNS werden beim Start eingesetzt (V11)
# ISERV_SERVER: Adresse des Schul-IServ ohne https://, voreingestellt für das OSZ (E120), leer = IServ aus
ENV UNTIS_SERVER=osz-lus.webuntis.com \
    ISERV_SERVER=osz-lus.de \
    NGINX_ENTRYPOINT_LOCAL_RESOLVERS=1 \
    ABGLEICH_DATEN=/daten \
    LEO_EINLADUNG= \
    LEO_PROXY= \
    ABGLEICH_GERAET_TAGE=180
COPY app/nginx.conf.template /etc/nginx/templates/default.conf.template
COPY app/nginx-kopf.conf /etc/nginx/snippets/leo-kopf.conf
COPY --from=bau /repo/app/build /usr/share/nginx/html
COPY --from=bau /repo/app/abgleich/server.mjs /abgleich/server.mjs
COPY --from=bau --chmod=755 /repo/app/abgleich/start.sh /docker-entrypoint.d/90-abgleich.sh
# T10: Liste der vertrauten Proxy-Adressen aus LEO_PROXY, läuft vor dem Start von nginx
COPY --from=bau --chmod=755 /repo/app/abgleich/proxy.sh /docker-entrypoint.d/15-leo-proxy.sh
# Verschlüsselte Abgleich-Daten (je Konto eine Datei); auf dem Unraid z. B. /mnt/user/appdata/leo einhängen
VOLUME /daten
EXPOSE 80
# T13: prüft Startseite UND Abgleich-Dienst (der läuft als eigener Node-Prozess und kann allein ausfallen)
HEALTHCHECK CMD wget -q -O /dev/null http://127.0.0.1/ && wget -q -O /dev/null http://127.0.0.1/abgleich/status || exit 1
