#!/usr/bin/env bash
# Führt alle QA-1-DeepSeek-Proben deterministisch aus (aus dem Repo-Wurzelverzeichnis oder über den Pfad).
set -eu
cd "$(dirname "$0")/../../.."
for p in probe-verlauf probe-noten probe-berechnung probe-import probe-zugehoerigkeit probe-bausteine probe-zeitzone; do
  echo "=== $p (TZ=Europe/Berlin)"
  TZ=Europe/Berlin node --experimental-strip-types "docs/qa/deepseek/$p.mts"
done
echo "=== probe-zeitzone (TZ=UTC)"
TZ=UTC node --experimental-strip-types docs/qa/deepseek/probe-zeitzone.mts
