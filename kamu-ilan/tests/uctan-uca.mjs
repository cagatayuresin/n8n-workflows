// n8n konteynerinde çalışır: sahte siteleri açar, akışı içe aktarır ve art arda turlar hâlinde yürütür.
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import https from 'node:https';
import * as s from './sahte/icerik.mjs';
import { sertifika } from './sahte/sertifika.mjs';

// ---------------------------------------------------------------- sahte dünya
const SOHBET = '-1001234567890';
const KARIYER_ESKI = '00000000-0000-0000-0000-000000000001';
const KARIYER_YENI = '00000000-0000-0000-0000-000000000002';
const d = { memurlar: [], kariyer: [], sbb: [], osym: {}, memurlarBozuk: false, aiHata: null, tgHata: null };
let mesajlar = [];
let aiIstek = [];
const hatalar = [];
const sart = (kosul, ne) => { if (!kosul) hatalar.push(ne); };

const SON = s.gun(12);
const ayrinti = {
  102: { metin: 'Örnek C Kurumu sözleşmeli personel alacaktır. Kadrolar ve aranan bölümler ekteki tablodadır.', gorseller: ['102/1.jpg', '102/2.jpg'] },
  103: { metin: 'Örnek K Bakanlığı 4 sözleşmeli programcı alacaktır. Bilgisayar Mühendisliği mezunu, KPSS P3 en az 70 puan, 3 yıl deneyim.' },
  104: { metin: 'Örnek D Belediyesi 2 itfaiye eri alacaktır. Yalnız ön lisans mezunları başvurabilir, KPSS P93 puanı aranır.' },
  106: { metin: 'Örnek S Başkanlığına programcı alınacaktır. Ayrıntılı şartlar kurumun internet sitesinde yayımlanacaktır, ilan özettir.' },
  105: { metin: 'Örnek E Üniversitesi 1 mühendis alacaktır. Bilgisayar Mühendisliği lisans mezunu, KPSS P3 en az 70 puan gerekir.' },
};
const kadro = (unvan, adet, yer) => [{ unvan, adet, bolum: 'Bilgisayar Mühendisliği', puan_turu: 'P3', taban_puan: 70, yer }];
const aiYaniti = {
  // "üçüncü": n8n'in kodlama tahminini şaşırtan kelime
  'Örnek C': s.yanit({ kurum: 'Örnek C Kurumu', sinav: 'Üçüncü aşama: üçüncü sözlü', kadrolar: kadro('Çözümleyici', 2, 'İzmir') }),
  'Örnek K': s.yanit({ kurum: 'Örnek K Bakanlığı' }),
  'Örnek D': s.yanit({ uygunluk: 'hayir', kadrolar: [], kurum: 'Örnek D Belediyesi' }),
  'Örnek E': s.yanit({ kurum: 'Örnek E Üniversitesi', kadrolar: kadro('Mühendis', 1, 'Bursa') }),
  'Ayrıntılı şartlar': s.yanit({ uygunluk: 'belirsiz', kadrolar: [], kurum: 'Örnek S' }),
  'ÖRNEK S': s.yanit({ kurum: 'Örnek S Başkanlığı', kadrolar: kadro('Programcı', 3, 'Ankara') }),
};
const dolgu = Array(5).fill('Bu satir yalnizca uzunluk icin eklenmis uydurma metindir.');
const pdfler = {
  kariyer: s.pdf(['Programci kadrosu icin KPSS P3 en az 70 puan', 'KARIYER-EKI', ...dolgu]),
  sbb: s.pdf(['Ornek S Baskanligi 3 programci alacak, KPSS P3 en az 70', 'SBB-EKI', ...dolgu]),
  osym: s.pdf([...dolgu, '303015659 4531', 'ORNEK KURUM', 'BURO PERSONELI', 'ADANA MERKEZ', '9', '4597',
    '303015660 1111', 'ORNEK KURUM', 'MUHENDIS', 'ANKARA MERKEZ', '2', '4531 7332']),
};
let sbbTur = 0;

function yanitla(istek, govde) {
  const u = new URL(istek.url, `https://${istek.headers.host}`);
  const yol = decodeURIComponent(u.pathname);
  const json = (v, kod = 200) => ({ kod, tur: 'application/json', govde: JSON.stringify(v) });
  switch (u.hostname) {
    case 'www.memurlar.net': {
      const no = yol.match(/^\/ilan\/(\d+)\//)?.[1];
      if (no) return { govde: s.memurlarDetay(ayrinti[no]) };
      return { govde: d.memurlarBozuk ? '<html><body>yeni tasarım</body></html>' : s.memurlarListe(d.memurlar) };
    }
    case 'common.memurlar.net': return { tur: 'image/jpeg', govde: s.jpeg() };
    case 'kariyerkapisi.gov.tr':
      return yol === '/RSS' ? { tur: 'application/rss+xml', govde: s.rss(d.kariyer) } : { tur: 'application/pdf', govde: pdfler.kariyer };
    case 'api.kariyerkapisi.gov.tr':
      sart(JSON.parse(govde).ilanGuid === KARIYER_YENI, 'Kariyer Kapısı API yanlış ilanı istedi');
      return json({ kurumAdi: 'ÖRNEK K BAKANLIĞI', ilanMetni: 'Örnek K Bakanlığı programcı alacak. [url=https://kariyerkapisi.gov.tr/Ups/ek tablo.pdf]EK[/url]', basTarih: `${s.gun(-1)}T09:00:00`, bitTarih: `${SON}T17:00:00`, eDevletServisURL: 'https://www.turkiye.gov.tr/ornek' });
    case 'kamuilan.sbb.gov.tr': {
      // Gerçek sitedeki gibi: kod her listede değişir ve yalnız o listeden, onun çereziyle gelince çalışır
      if (yol === '/') {
        sbbTur++;
        return { cerez: [`Oturum=tur${sbbTur}; path=/; HttpOnly`], govde: s.sbbListe(d.sbb.map((i) => ({ ...i, kod: `kod${sbbTur}` }))) };
      }
      const gecerli = u.searchParams.get('kod') === `kod${sbbTur}` && (istek.headers.cookie || '').includes(`Oturum=tur${sbbTur}`)
        && istek.headers.referer === 'https://kamuilan.sbb.gov.tr/';
      sart(gecerli, `SBB eki geçersiz kod/çerezle istendi: ${istek.url} ${istek.headers.cookie}`);
      return gecerli ? { tur: 'application/pdf', govde: pdfler.sbb } : { kod: 302, govde: '' };
    }
    case 'www.osym.gov.tr': return { govde: s.osymSayfa(d.osym) };
    case 'dokuman.osym.gov.tr': return { tur: 'application/pdf', govde: pdfler.osym };
    case 'ollama.com': {
      sart(istek.headers.authorization === 'Bearer test-anahtari', 'Ollama isteğinde anahtar yok');
      const b = JSON.parse(govde);
      const m = b.messages[1];
      aiIstek.push({ model: b.model, metin: m.content, gorsel: m.images?.length || 0 });
      if (d.aiHata && m.content.includes(d.aiHata)) return json({ error: 'sunucu meşgul' }, 503);
      const k = Object.keys(aiYaniti).find((a) => m.content.includes(a));
      sart(k, 'Yapay zekâya beklenmeyen ilan gitti: ' + m.content.slice(0, 120));
      return json({ message: { role: 'assistant', content: JSON.stringify(aiYaniti[k] || {}) } });
    }
    case 'api.telegram.org': {
      const b = JSON.parse(govde);
      if (d.tgHata && b.text.includes(d.tgHata)) return json({ ok: false, error_code: 502, description: 'Bad Gateway' }, 502);
      sart(String(b.chat_id) === SOHBET && b.parse_mode === 'HTML', 'Telegram isteği yanlış: ' + govde.slice(0, 200));
      mesajlar.push(b.text);
      return json({ ok: true, result: { message_id: mesajlar.length, chat: { id: +SOHBET }, text: b.text } });
    }
  }
  hatalar.push('beklenmeyen adres: ' + u.href);
  return { kod: 404, govde: '' };
}
const sunucu = https.createServer(sertifika(), (q, r) => {
  const p = [];
  q.on('data', (x) => p.push(x)).on('end', () => {
    let y;
    try { y = yanitla(q, Buffer.concat(p).toString()); } catch (e) { hatalar.push(`${q.headers.host}${q.url}: ${e.stack}`); y = { kod: 500, govde: '' }; }
    r.writeHead(y.kod || 200, { 'content-type': y.tur || 'text/html; charset=utf-8', ...(y.cerez ? { 'set-cookie': y.cerez } : {}) });
    r.end(y.govde);
  });
});
await new Promise((t) => sunucu.listen(443, t));

// ---------------------------------------------------------------- n8n
const n8n = (...a) => new Promise((tamam, ret) => execFile('n8n', a, { maxBuffer: 64e6, timeout: 180e3 }, (e, cikti, hata) => (e ? ret(new Error(`n8n ${a[0]}: ${e.message}\n${(cikti + hata).slice(-4000)}`)) : tamam(cikti))));
const kimlikler = {
  postgres: { id: 'testPostgres0001', name: 'pg', type: 'postgres', data: { host: 'postgres', port: 5432, database: 'postgres', user: 'postgres', password: 'test', ssl: 'disable' } },
  telegram: { id: 'testTelegram0001', name: 'tg', type: 'telegramApi', data: { accessToken: '1:test', baseUrl: 'https://api.telegram.org' } },
  httpRequest: { id: 'testBaslik000001', name: 'ollama', type: 'httpHeaderAuth', data: { name: 'Authorization', value: 'Bearer test-anahtari' } },
};
const akis = JSON.parse(fs.readFileSync(new URL('../kamu-ilan-takip-lisans.json', import.meta.url), 'utf8').replace("'TELEGRAM_SOHBET_KIMLIGI'", `'${SOHBET}'`));
akis.id = 'kamuIlanTest0001';
for (const n of akis.nodes) {
  const k = kimlikler[n.type.split('.').pop()];
  if (k && (k.type !== 'httpHeaderAuth' || n.parameters.genericAuthType === 'httpHeaderAuth')) n.credentials = { [k.type]: { id: k.id, name: k.name } };
}
fs.writeFileSync('/tmp/kimlik.json', JSON.stringify(Object.values(kimlikler)));
fs.writeFileSync('/tmp/akis.json', JSON.stringify(akis));
await n8n('import:credentials', '--input=/tmp/kimlik.json');
await n8n('import:workflow', '--input=/tmp/akis.json');

async function tur(ad, { mesaj, ai }) {
  mesajlar = []; aiIstek = [];
  const bas = Date.now();
  await n8n('execute', '--id=kamuIlanTest0001');
  console.log(`\n=== ${ad} (${((Date.now() - bas) / 1000).toFixed(0)} sn, ${aiIstek.length} yapay zekâ isteği, ${mesajlar.length} mesaj)`);
  for (const m of mesajlar) console.log(m.replace(/^/gm, '   '));
  assert.deepEqual(hatalar, [], 'sahte sunucu hata gördü');
  assert.equal(mesajlar.length, mesaj.length, 'mesaj sayısı');
  for (const p of mesaj) assert.ok(mesajlar.some((m) => p.every((x) => m.includes(x))), `beklenen mesaj yok: ${p}`);
  assert.equal(aiIstek.length, ai, 'yapay zekâ isteği sayısı');
}

// ---------------------------------------------------------------- senaryo
try {
  d.memurlar = [{ no: 100, baslik: 'Eski 3 memur alacak', son: SON }, { no: 101, baslik: 'Örnek Kurumu 2 memur alacak', son: SON }];
  d.kariyer = [{ guid: KARIYER_ESKI, baslik: 'ESKİ KURUM - SÖZLEŞMELİ PERSONEL ALIM İLANI' }, { guid: KARIYER_YENI, baslik: 'ÖRNEK K BAKANLIĞI - SÖZLEŞMELİ PERSONEL ALIM İLANI' }];
  d.sbb = [{ kurum: 'ESKİ KURUM', baslik: '2 MEMUR ALACAK', son: SON }, { kurum: 'ÖRNEK S BAŞKANLIĞI', baslik: '3 PROGRAMCI ALACAK (üçüncü ilan)', son: SON }];
  await tur('1. Eski veritabanı: eski ilanlar ve yeni kaynaktaki mevcut ilanlar sessiz, yeni ilanlar gider', {
    mesaj: [['🟢 <b>Örnek K Bakanlığı', '4 Programcı', 'KPSS P3, en az 70', 'turkiye.gov.tr/ornek'], ['🟢 <b>Örnek S Başkanlığı', '3 Programcı']], ai: 2 });
  assert.ok(aiIstek.some((i) => i.metin.includes('KARIYER-EKI')) && aiIstek.some((i) => i.metin.includes('SBB-EKI')), 'PDF metni yapay zekâya gitmedi');
  assert.ok(aiIstek.some((i) => i.metin.includes('üçüncü ilan')), 'kaynak sayfasının Türkçe harfleri bozuldu');

  d.memurlar.push({ no: 102, baslik: 'Örnek C Kurumu Sözleşmeli Personel Alacak', son: SON }, { no: 103, baslik: 'Örnek K Bakanlığı 4 Sözleşmeli Personel Alacak', son: SON },
    { no: 104, baslik: 'Örnek D Belediyesi 2 Memur ve İtfaiye Eri Alacak', son: SON }, { no: 105, baslik: 'Örnek E Üniversitesi 1 Mühendis Alacak', son: SON }, { no: 106, baslik: 'Örnek S Başkanlığı Sözleşmeli Personel Alacak', son: SON });
  d.osym = { duyurular: [{ yol: '/kpss-20991-adaylardan-tercih-alinmasi-1', baslik: 'KPSS-2099/1: Adaylardan Tercih Alınması' }], tablolar: [{ url: 'https://dokuman.osym.gov.tr/t3.pdf', baslik: 'TABLO-3. POZİSYONLAR (LİSANS MEZUNLARI İÇİN)' }] };
  d.aiHata = 'Örnek E'; d.tgHata = 'Örnek C';
  await tur('2. Ollama ve Telegram birer ilanda hata verir, aynı iki ilan (biri belirsiz) ikinci kaynaktan gelir', {
    mesaj: [['KPSS-2099/1', '2 MUHENDIS', 'ANKARA 2']], ai: 6 }); // 105 iki kez denenir
  assert.equal(aiIstek.find((i) => i.metin.includes('Örnek C')).gorsel, 2, 'kadro tablosu görselleri gitmedi');

  const ilkModel = aiIstek[0].model;
  d.aiHata = d.tgHata = null; d.memurlarBozuk = true;
  await tur('3. Hatalar düzelir: bekleyen iki ilan gider, Telegram bekleyeni yeniden incelenmez', {
    mesaj: [['Örnek C Kurumu', '2 Çözümleyici', 'Üçüncü aşama: üçüncü sözlü'], ['Örnek E Üniversitesi', '1 Mühendis']], ai: 1 });
  assert.notEqual(aiIstek[0].model, ilkModel, 'ikinci denemede yedek model kullanılmadı');

  await tur('4. Yeni ilan yok: hiçbir şey tekrar gitmez', { mesaj: [], ai: 0 });
  await tur('5. Kaynak üç turdur bozuk: tek uyarı gelir', { mesaj: [['⚠️', 'Memurlar.net', '3 turdur']], ai: 0 });
  d.memurlarBozuk = false;
  await tur('6. Kaynak düzelir: eski ilanlar yeniden gitmez', { mesaj: [], ai: 0 });
  console.log('\nUçtan uca test geçti.');
  process.exit(0);
} catch (e) {
  console.error('\nBAŞARISIZ:', e.message, '\nyapay zekâ istekleri:', aiIstek.map((i) => i.metin.slice(0, 90)));
  process.exit(1);
}
