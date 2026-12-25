# Schul-Briefkasten (E259): nur der Node-Dienst und die Schülerseite, keine App, keine Konten, keine Noten.
# Build-Kontext ist das Repo-Wurzelverzeichnis: docker build -f briefkasten/Dockerfile .
FROM node:22-alpine
WORKDIR /briefkasten
COPY app/abgleich/server.mjs abgleich/server.mjs
COPY app/static/m static/m
COPY app/static/e/krypto.js app/static/e/dateipruefung.js app/static/e/mathe.js static/e/
COPY app/static/avatare static/avatare
ENV NODE_ENV=production \
    LEO_NUR_BRIEFKASTEN=1 \
    ABGLEICH_HOST=0.0.0.0 \
    ABGLEICH_PORT=8129 \
    LEO_STATIC=/briefkasten/static \
    LEO_KLASSEN=/klassen/klassen.json
USER node
EXPOSE 8129
HEALTHCHECK CMD wget -q -O /dev/null http://127.0.0.1:8129/abgleich/status || exit 1
CMD ["node", "abgleich/server.mjs"]
