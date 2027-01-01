// Canlı siteleri akıştaki kodla okur; sayfa yapısı değiştiyse haber verir.
// Çıkış kodu: 0 sağlam, 1 yapı değişmiş. Ulaşılamayan site (engel, zaman aşımı) kırılma sayılmaz.
import { calistir, oge, yanitOge } from './dugum.mjs';

async function getir(url) {
  for (let i = 0; ; i++) {
    try {
      const r = await fetch(url, { headers: { 'User-Agent': 'n8n', 'Accept-Language': 'tr-TR,tr;q=0.9' }, signal: AbortSignal.timeout(60e3) });
      return { kod: r.status, metin: await r.text() };
    } catch (e) {
      if (i === 2) return { kod: 0, metin: '', hata: e.cause?.code || e.message };
      await new Promise((t) => setTimeout(t, 5000));
    }
  }
}

const kaynaklar = await calistir('Kaynak Listesi');
const yanitlar = [];
for (const { json } of kaynaklar) yanitlar.push(await getir(json.url));
const { ilanlar, kaynaklar: durum } = (await calistir('İlanları Ayrıştır',
  yanitlar.map((y) => yanitOge(y.metin, { statusCode: y.kod || 599 })), { 'Kaynak Listesi': kaynaklar }))[0].json;

const bozuk = [];
for (const d of durum) {
  const kodlar = yanitlar.filter((_, i) => kaynaklar[i].json.kaynak === d.kaynak).map((y) => y.kod);
  // 200 dönüp ilan vermeyen ya da adresi kaybolan sayfa kırılmadır; 403, 429, 5xx ve bağlantı hatası değildir
  const kirik = !d.tamam && kodlar.some((k) => k === 200 || k === 404 || k === 410);
  const say = ilanlar.filter((i) => i.kaynak === d.kaynak).length;
  console.log(`${d.tamam ? '✔' : kirik ? '✖' : '?'} ${d.kaynak}: ${say} ilan, yanıt kodları ${kodlar.join(' ')}${d.hata ? ` (${d.hata})` : ''}`);
  if (kirik) bozuk.push(d.kaynak);
}

const ornek = ilanlar.find((i) => i.kaynak === 'Memurlar.net');
if (ornek) {
  const y = await getir(ornek.detay);
  if (y.kod === 200) {
    const ilan = [oge({ source: ornek.kaynak, url: ornek.url, fetch_url: ornek.detay })];
    const [r] = await calistir('İçeriği Ayıkla', [yanitOge(y.metin)], { 'Tek Tek İşle': ilan, 'Kaynak Listesi': kaynaklar, 'Kaynakları Çek': kaynaklar });
    const tamam = /data-article-body/.test(y.metin) && (r.json.metin.length > 80 || r.json.ek);
    console.log(`${tamam ? '✔' : '✖'} Memurlar.net ilan sayfası: ${r.json.metin.length} karakter metin`);
    if (!tamam) bozuk.push('Memurlar.net ilan sayfası');
  } else console.log(`? Memurlar.net ilan sayfası: yanıt kodu ${y.kod}`);
}
if (bozuk.length) { console.log(`\nYapısı değişmiş görünen: ${bozuk.join(', ')}`); process.exit(1); }
