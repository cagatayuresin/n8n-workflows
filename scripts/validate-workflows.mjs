// Repodaki bütün n8n akışlarını denetler: node scripts/validate-workflows.mjs
// Yeni proje klasörleri kendiliğinden kapsanır: kökteki her klasörün ilk düzeyindeki .json dosyaları akış sayılır.
import fs from 'node:fs';
import path from 'node:path';

const KOK = path.resolve(import.meta.dirname, '..');
const ATLA = new Set(['scripts', 'node_modules']);
const AsyncFunction = Object.getPrototypeOf(async () => {}).constructor;
const SIZINTI = [
  [/"credentials"\s*:/, 'credential kimliği'],
  [/"instanceId"\s*:/, 'n8n instance kimliği'],
  [/-100\d{8,}/, 'Telegram sohbet kimliği'],
  [/\b\d{8,10}:[\w-]{35}\b/, 'Telegram bot anahtarı'],
  [/Bearer\s+[\w.-]{16,}/, 'Bearer anahtarı'],
];

export function projeler() {
  return fs.readdirSync(KOK, { withFileTypes: true })
    .filter((d) => d.isDirectory() && !d.name.startsWith('.') && !ATLA.has(d.name))
    .map((d) => ({ ad: d.name, akislar: fs.readdirSync(path.join(KOK, d.name)).filter((f) => f.endsWith('.json')) }))
    .filter((p) => p.akislar.length);
}

export function denetle(metin) {
  const h = [];
  let w;
  try { w = JSON.parse(metin); } catch (e) { return [`geçersiz JSON: ${e.message}`]; }
  if (!Array.isArray(w.nodes) || !w.nodes.length || !w.connections) return ['nodes veya connections yok'];
  for (const [desen, ne] of SIZINTI) if (desen.test(metin)) h.push(`dosyada ${ne} kalmış`);
  if (w.pinData && Object.keys(w.pinData).length) h.push('pinData boş değil');
  if (w.active) h.push('akış active: false yayınlanmalı');
  const adlar = new Set();
  const idler = new Set();
  for (const n of w.nodes) {
    if (adlar.has(n.name)) h.push(`tekrar eden düğüm adı: ${n.name}`);
    if (idler.has(n.id)) h.push(`tekrar eden düğüm id: ${n.id}`);
    adlar.add(n.name); idler.add(n.id);
  }
  const hedefler = new Set();
  for (const [kaynak, turler] of Object.entries(w.connections)) {
    if (!adlar.has(kaynak)) h.push(`bağlantı olmayan düğümden çıkıyor: ${kaynak}`);
    for (const c of Object.values(turler).flat(2)) {
      if (!c) continue;
      if (!adlar.has(c.node)) h.push(`${kaynak} olmayan düğüme bağlı: ${c.node}`);
      hedefler.add(c.node);
    }
  }
  for (const n of w.nodes) {
    const tetik = /trigger|stickyNote|webhook$/i.test(n.type);
    if (!tetik && !hedefler.has(n.name) && !w.connections[n.name]) h.push(`hiçbir yere bağlı değil: ${n.name}`);
    if (n.parameters?.jsCode) { try { new AsyncFunction(n.parameters.jsCode); } catch (e) { h.push(`${n.name}: ${e.message}`); } }
    for (const m of JSON.stringify(n.parameters || {}).matchAll(/\$\('([^']+)'\)/g)) {
      if (!adlar.has(m[1])) h.push(`${n.name} olmayan düğümü okuyor: ${m[1]}`);
    }
  }
  return h;
}

if (process.argv[1] && path.resolve(process.argv[1]) === import.meta.filename) {
  let hatali = false;
  const kokReadme = fs.readFileSync(path.join(KOK, 'README.md'), 'utf8');
  const liste = projeler();
  for (const { ad, akislar } of liste) {
    const klasor = [];
    if (!fs.existsSync(path.join(KOK, ad, 'README.md'))) klasor.push('README.md yok');
    if (!kokReadme.includes(`${ad}/`)) klasor.push('kök README.md bu projeden söz etmiyor');
    for (const f of akislar) {
      const h = [...klasor.splice(0), ...denetle(fs.readFileSync(path.join(KOK, ad, f), 'utf8'))];
      hatali ||= h.length > 0;
      console.log(`${h.length ? '✖' : '✔'} ${ad}/${f}${h.map((x) => `\n    ${x}`).join('')}`);
    }
  }
  if (!liste.length) { console.log('✖ hiç akış bulunamadı'); hatali = true; }
  process.exit(hatali ? 1 : 0);
}
