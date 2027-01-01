#!/usr/bin/env bash
# Repodaki her akışı temiz bir n8n'e komut satırından içe aktarır. Dosyalar değişmeden kalır.
set -euo pipefail
cd "$(dirname "$0")/.."
CIKTI=.test-cikti/ice-aktar
rm -rf "$CIKTI"; mkdir -p "$CIKTI"
# Arayüz id'siz dosyayı kabul eder; komut satırı ister
node --input-type=module -e '
import fs from "node:fs"; import { projeler } from "./scripts/validate-workflows.mjs";
let n = 0;
for (const p of projeler()) for (const f of p.akislar) {
  const w = JSON.parse(fs.readFileSync(`${p.ad}/${f}`, "utf8"));
  w.id ||= "test" + String(++n).padStart(12, "0");
  fs.writeFileSync(`'"$CIKTI"'/${p.ad}-${f}`, JSON.stringify(w));
}'
chmod -R a+rX .test-cikti
docker run --rm -v "$PWD/$CIKTI:/akislar:ro" --entrypoint sh "n8nio/n8n:${N8N_SURUM:-2.50.24}" -c \
  'n8n import:workflow --separate --input=/akislar && n8n list:workflow'
