// Canlı siteleri akıştaki kodla okur; sayfa ya da PDF yapısı değiştiyse haber verir.
// Çıkış kodu: 0 sağlam, 1 yapı değişmiş. Ulaşılamayan site (engel, zaman aşımı) kırılma sayılmaz.
import { calistir, oge } from './dugum.mjs';

async function getir(url) {
  for (let i = 0; ; i++) {
    try {
      const r = await fetch(url, { headers: { 'User-Agent': 'n8n', 'Accept-Language': 'tr-TR,tr;q=0.9' }, signal: AbortSignal.timeout(60e3) });
      return { kod: r.status, govde: Buffer.from(await r.arrayBuffer()) };
    } catch (e) {
      if (i === 2) return { kod: 0, govde: Buffer.alloc(0), hata: e.cause?.code || e.message };
      await new Promise((t) => setTimeout(t, 5000));
    }
  }
}

// Gazetesiz günlere denk gelmemek için on gün geriye bakılır
const kaynaklar = await calistir('Kaynak Listesi', [], { 'Tabloları Hazırla': [oge({ gun: 10 })] });
const yanitlar = [];
for (const { json } of kaynaklar) yanitlar.push(await getir(json.url));
const { ilanlar, kaynaklar: durum } = (await calistir('İlanları Ayrıştır',
  yanitlar.map((y) => oge({ statusCode: y.kod || 599 }, y.govde)), { 'Kaynak Listesi': kaynaklar }))[0].json;

const bozuk = [];
for (const d of durum) {
  const kodlar = yanitlar.filter((_, i) => kaynaklar[i].json.kaynak === d.kaynak).map((y) => y.kod);
  const kirik = !d.tamam && !kodlar.some((k) => k === 0 || k === 403 || k === 429 || k >= 500);
  const say = ilanlar.filter((i) => i.kaynak === d.kaynak).length;
  console.log(`${d.tamam ? '✔' : kirik ? '✖' : '?'} ${d.kaynak}: ${say} ilan, yanıt kodları ${kodlar.join(' ')}${d.hata ? ` (${d.hata})` : ''}`);
  if (kirik) bozuk.push(d.kaynak);
}

// Birkaç ilan PDF'i: taranmış olanların sayfaları hâlâ çözülebiliyor mu?
const ayar = [oge((await calistir('Ayarlar', [], { 'Her Sabah': [], 'Elle Çalıştır': [] }))[0].json)];
let okunan = 0, okunamayan = 0;
for (const i of ilanlar.filter((x) => x.kaynak === 'Resmî Gazete').slice(0, 8)) {
  const y = await getir(i.url);
  if (y.kod !== 200) { console.log(`? ${i.url}: yanıt kodu ${y.kod}`); continue; }
  const ilan = { dedup_key: i.anahtar, source: i.kaynak, title: i.baslik, url: i.url, yayin: i.yayin, deneme: 1 };
  const pdfMi = y.govde.subarray(0, 1024).includes('%PDF');
  const [r] = await calistir('İsteği Hazırla', [oge({ text: '' }, y.govde)], {
    Ayarlar: ayar, 'Tek Tek İşle': [oge(ilan)], 'İçeriği Ayıkla': [oge({ metin: '', hata: null, ek: { url: i.url, tur: 'pdf' } })],
  });
  const metinli = pdfMi && !r.json.okunamayan && !r.json.gorselSayisi; // metni seçilebilen PDF'i n8n'in kendi düğümü okur
  if (r.json.gorselSayisi || metinli) okunan++; else okunamayan++;
  console.log(`  ${i.baslik}: ${metinli ? 'metinli PDF' : `${r.json.gorselSayisi} sayfa görseli, ${r.json.okunamayan} okunamayan`}`);
}
if (okunamayan > okunan) bozuk.push("Resmî Gazete ilan PDF'leri");
if (bozuk.length) { console.log(`\nYapısı değişmiş görünen: ${bozuk.join(', ')}`); process.exit(1); }
